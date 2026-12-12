import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { parsePositiveIntId } from "@/lib/api";
import { getCurrentUser } from "@/lib/auth";
import { isS3Configured } from "@/lib/env";
import { writeStorageFile } from "@/lib/storage";
import { MAX_UPLOAD_BYTES } from "@/lib/upload-rules";

export async function PUT(request: Request) {
  if (isS3Configured()) {
    return NextResponse.json(
      { error: "Local upload is disabled while S3 is configured." },
      { status: 404 },
    );
  }

  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const videoId = parsePositiveIntId(
    new URL(request.url).searchParams.get("videoId"),
  );
  if (!videoId) {
    return NextResponse.json({ error: "Missing video." }, { status: 400 });
  }

  const video = await db.query.videos.findFirst({
    where: and(eq(videos.id, videoId), eq(videos.userId, user.clerkId)),
  });
  if (!video?.storageKey || video.status !== "pending_upload") {
    return NextResponse.json({ error: "Upload is not open." }, { status: 404 });
  }

  const declared = Number(request.headers.get("content-length") ?? 0);
  if (declared > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File must be 500 MB or smaller." }, { status: 413 });
  }
  if (!request.body) {
    return NextResponse.json({ error: "Missing file body." }, { status: 400 });
  }

  const received = await writeStorageFile(
    video.storageKey,
    request.body,
    MAX_UPLOAD_BYTES,
  );
  if (received <= 0 || received > MAX_UPLOAD_BYTES) {
    return NextResponse.json({ error: "File must be 500 MB or smaller." }, { status: 413 });
  }

  return NextResponse.json({ ok: true, bytes: received });
}
