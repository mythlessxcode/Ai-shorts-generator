import { and, eq, gte, sql } from "drizzle-orm";
import fs from "node:fs/promises";
import path from "node:path";
import { db } from "@/db";
import { clips, users, videos, type User } from "@/db/schema";
import { defaultCaptionStyle } from "./media-types";
import { extractWav, probeDuration } from "./ffmpeg";
import { findHighlights } from "./highlight-model";
import { wordsInRange } from "./highlights";
import {
  absoluteStoragePath,
  ensureLocalStorageFile,
  publishStorageFile,
} from "./storage";
import { transcribeAudio } from "./transcribe";

export async function processVideo(videoId: number, user: User) {
  const video = await db.query.videos.findFirst({
    where: and(eq(videos.id, videoId), eq(videos.userId, user.clerkId)),
  });
  if (!video?.storageKey) {
    throw new Error("Video not found.");
  }
  if (video.status === "processing") {
    throw new Error("This video is already processing.");
  }
  if (video.status === "completed") {
    const existing = await db
      .select()
      .from(clips)
      .where(eq(clips.videoId, video.id));
    return { video, clips: existing, provider: "cached" as const };
  }
  if (video.status !== "uploaded" && video.status !== "failed") {
    throw new Error("Upload the video before processing it.");
  }

  const [charged] = await db
    .update(users)
    .set({ credits: sql`${users.credits} - 1` })
    .where(and(eq(users.clerkId, user.clerkId), gte(users.credits, 1)))
    .returning();
  if (!charged) {
    throw new Error("Not enough credits.");
  }

  await db
    .update(videos)
    .set({ status: "processing", error: null })
    .where(eq(videos.id, video.id));

  try {
    const source = await ensureLocalStorageFile(video.storageKey);
    const duration = await probeDuration(source);
    const audioKey = `audio/${user.id}/${video.id}.wav`;
    const audioPath = absoluteStoragePath(audioKey);
    await fs.mkdir(path.dirname(audioPath), { recursive: true });
    await extractWav(source, audioPath);
    const audioUrl = await publishStorageFile(audioKey, audioPath, "audio/wav");

    const transcript = await transcribeAudio(audioPath, duration);
    const found = await findHighlights(transcript.words, duration);
    await db.delete(clips).where(eq(clips.videoId, video.id));

    const created = [];
    for (const highlight of found.highlights) {
      const [clip] = await db
        .insert(clips)
        .values({
          videoId: video.id,
          title: highlight.title,
          description: highlight.description,
          startTime: highlight.startTime,
          endTime: highlight.endTime,
          transcriptJson: wordsInRange(
            transcript.words,
            highlight.startTime,
            highlight.endTime,
          ),
          captionStyle: defaultCaptionStyle,
          status: "pending",
        })
        .returning();
      created.push(clip);
    }

    const [updated] = await db
      .update(videos)
      .set({
        status: "completed",
        duration: Math.round(duration),
        audioUrl,
        error: null,
      })
      .where(eq(videos.id, video.id))
      .returning();

    return { video: updated, clips: created, provider: found.provider };
  } catch (error) {
    await db
      .update(users)
      .set({ credits: sql`${users.credits} + 1` })
      .where(eq(users.clerkId, user.clerkId));
    const message = error instanceof Error ? error.message : "Processing failed.";
    await db
      .update(videos)
      .set({ status: "failed", error: message })
      .where(eq(videos.id, video.id));
    throw error;
  }
}
