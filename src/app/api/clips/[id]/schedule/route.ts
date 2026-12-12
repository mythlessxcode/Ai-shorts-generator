import { and, eq, inArray } from "drizzle-orm";
import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { clips, socialAccounts, videos } from "@/db/schema";
import { guardMutation, parsePositiveIntId } from "@/lib/api";
import { isS3Configured } from "@/lib/env";
import { socialPlatforms } from "@/lib/platforms";
import { absoluteStoragePath, publishStorageFile } from "@/lib/storage";
import { schedulePost } from "@/lib/zernio";

const bodySchema = z.object({
  caption: z.string().trim().min(1).max(2200),
  hashtags: z.string().trim().max(300).optional(),
  scheduledAt: z.string().min(1),
  platforms: z.array(z.enum(socialPlatforms)).min(1),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/clips/[id]/schedule">,
) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Check the caption, time, and platforms." }, { status: 400 });
  }

  const when = new Date(parsed.data.scheduledAt);
  if (Number.isNaN(when.getTime()) || when.getTime() < Date.now() + 60_000) {
    return NextResponse.json(
      { error: "Pick a time at least a minute from now." },
      { status: 400 },
    );
  }

  const { id } = await context.params;
  const clipId = parsePositiveIntId(id);
  if (!clipId) {
    return NextResponse.json({ error: "Invalid clip id." }, { status: 400 });
  }
  const [row] = await db
    .select({ clip: clips, video: videos })
    .from(clips)
    .innerJoin(videos, eq(clips.videoId, videos.id))
    .where(and(eq(clips.id, clipId), eq(videos.userId, guard.user.clerkId)))
    .limit(1);

  if (!row) {
    return NextResponse.json({ error: "Clip not found." }, { status: 404 });
  }
  if (!row.clip.renderedVideoUrl || row.clip.status === "failed") {
    return NextResponse.json(
      { error: "Render the short before scheduling it." },
      { status: 400 },
    );
  }

  const connected = await db
    .select({ platform: socialAccounts.platform })
    .from(socialAccounts)
    .where(
      and(
        eq(socialAccounts.userId, guard.user.clerkId),
        inArray(socialAccounts.platform, parsed.data.platforms),
      ),
    );
  const connectedSet = new Set(connected.map((account) => account.platform));
  const missing = parsed.data.platforms.filter((platform) => !connectedSet.has(platform));
  if (missing.length > 0) {
    return NextResponse.json(
      { error: `Connect ${missing.join(", ")} before scheduling.` },
      { status: 400 },
    );
  }

  const caption = [parsed.data.caption, parsed.data.hashtags]
    .filter(Boolean)
    .join("\n");

  let videoUrl = row.clip.renderedVideoUrl;
  if (
    isS3Configured() &&
    videoUrl.startsWith("/") &&
    row.clip.renderedStorageKey
  ) {
    try {
      const localPath = absoluteStoragePath(row.clip.renderedStorageKey);
      videoUrl = await publishStorageFile(
        row.clip.renderedStorageKey,
        localPath,
        "video/mp4",
      );
    } catch {
      return NextResponse.json(
        { error: "Re-render the short to publish it to S3 before scheduling." },
        { status: 400 },
      );
    }
  }

  try {
    const post = await schedulePost({
      videoUrl,
      caption,
      scheduledDate: when.toISOString(),
      platforms: parsed.data.platforms,
    });
    const [updated] = await db
      .update(clips)
      .set({
        status: "scheduled",
        renderedVideoUrl: videoUrl,
        scheduledAt: when,
        socialPostId: String(post.id),
        platforms: parsed.data.platforms,
        hashtags: parsed.data.hashtags ?? null,
        description: parsed.data.caption,
      })
      .where(eq(clips.id, row.clip.id))
      .returning();
    return NextResponse.json({ clip: updated, post });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Scheduling failed.";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
