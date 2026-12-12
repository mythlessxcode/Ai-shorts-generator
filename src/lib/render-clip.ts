import { and, eq } from "drizzle-orm";
import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { db } from "@/db";
import { clips, videos, type User } from "@/db/schema";
import { buildAss } from "./captions";
import { ffmpegBin, runCommand } from "./ffmpeg";
import { defaultCaptionStyle, type CaptionStyle } from "./media-types";
import {
  absoluteStoragePath,
  ensureLocalStorageFile,
  publishStorageFile,
} from "./storage";

const FONT_DIR = process.env.CAPTION_FONT_DIR || "/usr/share/fonts/truetype";

export function escapeFilterPath(filePath: string) {
  return filePath
    .replace(/\\/g, "\\\\")
    .replace(/:/g, "\\:")
    .replace(/,/g, "\\,")
    .replace(/'/g, "\\'");
}

export async function renderClip(
  clipId: number,
  user: User,
  style?: CaptionStyle,
) {
  const [row] = await db
    .select({ clip: clips, video: videos })
    .from(clips)
    .innerJoin(videos, eq(clips.videoId, videos.id))
    .where(and(eq(clips.id, clipId), eq(videos.userId, user.clerkId)))
    .limit(1);

  if (!row?.video.storageKey) {
    throw new Error("Clip not found.");
  }

  const captionStyle = style ?? row.clip.captionStyle ?? defaultCaptionStyle;
  const words = row.clip.transcriptJson ?? [];
  await db
    .update(clips)
    .set({ status: "rendering", error: null, captionStyle })
    .where(eq(clips.id, clipId));

  const assPath = path.join(os.tmpdir(), `cutline-${clipId}-${Date.now()}.ass`);
  await fs.writeFile(
    assPath,
    buildAss(words, captionStyle, row.clip.startTime),
    "utf8",
  );

  const outputKey = `renders/${user.id}/${clipId}.mp4`;
  const outputPath = absoluteStoragePath(outputKey);
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  const duration = Math.max(0.2, row.clip.endTime - row.clip.startTime);
  const filter = [
    "scale=1080:1920:force_original_aspect_ratio=increase",
    "crop=1080:1920",
    `ass=${escapeFilterPath(assPath)}:fontsdir=${escapeFilterPath(FONT_DIR)}`,
  ].join(",");

  try {
    const sourcePath = await ensureLocalStorageFile(row.video.storageKey);
    await runCommand(ffmpegBin(), [
      "-y",
      "-ss",
      String(row.clip.startTime),
      "-i",
      sourcePath,
      "-t",
      String(duration),
      "-vf",
      filter,
      "-c:v",
      "libx264",
      "-preset",
      "veryfast",
      "-crf",
      "23",
      "-pix_fmt",
      "yuv420p",
      "-c:a",
      "aac",
      "-b:a",
      "128k",
      outputPath,
    ]);
    const renderedVideoUrl = await publishStorageFile(
      outputKey,
      outputPath,
      "video/mp4",
    );
    await fs.rm(assPath, { force: true });
    const [updated] = await db
      .update(clips)
      .set({
        status: "rendered",
        captionStyle,
        renderedStorageKey: outputKey,
        renderedVideoUrl,
        error: null,
      })
      .where(eq(clips.id, clipId))
      .returning();

    return updated;
  } catch (error) {
    await fs.rm(assPath, { force: true });
    const message = error instanceof Error ? error.message : "Render failed.";
    await db
      .update(clips)
      .set({ status: "failed", error: message.slice(0, 500) })
      .where(eq(clips.id, clipId));
    throw new Error("Render failed.");
  }
}
