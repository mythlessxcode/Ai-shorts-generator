import { createReadStream } from "node:fs";
import { stat } from "node:fs/promises";
import { Readable } from "node:stream";
import { and, eq, or } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { clips, videos } from "@/db/schema";
import { getCurrentUser } from "@/lib/auth";
import { isS3Configured } from "@/lib/env";
import {
  absoluteStoragePath,
  contentTypeForKey,
  createSignedReadUrl,
  mediaPath,
} from "@/lib/storage";
import { isSafeStorageKey } from "@/lib/upload-rules";

export async function GET(
  request: Request,
  context: RouteContext<"/api/media/[...key]">,
) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { key: parts } = await context.params;
  const key = parts.map(decodeURIComponent).join("/");
  if (!isSafeStorageKey(key)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const ownedVideo = await db.query.videos.findFirst({
    where: and(
      eq(videos.userId, user.clerkId),
      or(eq(videos.storageKey, key), eq(videos.audioUrl, mediaPath(key))),
    ),
  });
  const ownedRender = ownedVideo
    ? null
    : await db
        .select({ id: clips.id })
        .from(clips)
        .innerJoin(videos, eq(clips.videoId, videos.id))
        .where(
          and(eq(videos.userId, user.clerkId), eq(clips.renderedStorageKey, key)),
        )
        .limit(1);

  if (!ownedVideo && (!ownedRender || ownedRender.length === 0)) {
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const filePath = absoluteStoragePath(key);
  const fileStat = await stat(filePath).catch(() => null);
  if (!fileStat) {
    if (isS3Configured()) {
      return NextResponse.redirect(await createSignedReadUrl(key));
    }
    return NextResponse.json({ error: "Not found." }, { status: 404 });
  }

  const contentType = contentTypeForKey(key);
  const range = request.headers.get("range");
  if (range) {
    const match = /bytes=(\d+)-(\d+)?/.exec(range);
    if (!match) {
      return NextResponse.json({ error: "Bad range." }, { status: 416 });
    }
    const start = Number(match[1]);
    const end = match[2] ? Number(match[2]) : fileStat.size - 1;
    if (start > end || end >= fileStat.size) {
      return new NextResponse(null, {
        status: 416,
        headers: { "Content-Range": `bytes */${fileStat.size}` },
      });
    }
    const stream = createReadStream(filePath, { start, end });
    return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
      status: 206,
      headers: {
        "Content-Type": contentType,
        "Accept-Ranges": "bytes",
        "Content-Range": `bytes ${start}-${end}/${fileStat.size}`,
        "Content-Length": String(end - start + 1),
      },
    });
  }

  const stream = createReadStream(filePath);
  return new NextResponse(Readable.toWeb(stream) as ReadableStream, {
    headers: {
      "Content-Type": contentType,
      "Accept-Ranges": "bytes",
      "Content-Length": String(fileStat.size),
    },
  });
}
