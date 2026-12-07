import { and, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { guardMutation } from "@/lib/api";
import { isS3Configured } from "@/lib/env";
import { storageFileExists } from "@/lib/storage";

export async function POST(
  request: Request,
  context: RouteContext<"/api/videos/[id]/complete">,
) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const { id } = await context.params;
  const videoId = Number(id);
  const video = await db.query.videos.findFirst({
    where: and(eq(videos.id, videoId), eq(videos.userId, guard.user.clerkId)),
  });

  if (!video) {
    return NextResponse.json({ error: "Video not found." }, { status: 404 });
  }
  if (video.status !== "pending_upload") {
    return NextResponse.json(video);
  }
  if (!isS3Configured()) {
    if (!video.storageKey || !(await storageFileExists(video.storageKey))) {
      return NextResponse.json(
        { error: "The file has not arrived yet." },
        { status: 400 },
      );
    }
  }

  const [updated] = await db
    .update(videos)
    .set({ status: "uploaded" })
    .where(eq(videos.id, video.id))
    .returning();

  return NextResponse.json(updated);
}
