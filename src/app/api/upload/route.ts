import { NextResponse } from "next/server";
import { z } from "zod";
import { db } from "@/db";
import { videos } from "@/db/schema";
import { guardMutation } from "@/lib/api";
import { buildStorageKey, createUploadTarget } from "@/lib/storage";
import { validateUpload } from "@/lib/upload-rules";

const bodySchema = z.object({
  fileName: z.string().min(1).max(200),
  contentType: z.string().min(1),
  size: z.number().positive(),
  title: z.string().trim().max(140).optional(),
});

export async function POST(request: Request) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid upload request." }, { status: 400 });
  }

  const problem = validateUpload(parsed.data);
  if (problem) {
    return NextResponse.json({ error: problem }, { status: 400 });
  }

  const key = buildStorageKey(guard.user.id, parsed.data.fileName);
  const target = await createUploadTarget({
    key,
    contentType: parsed.data.contentType,
  });

  const [video] = await db
    .insert(videos)
    .values({
      userId: guard.user.clerkId,
      title: parsed.data.title?.trim() || parsed.data.fileName,
      originalVideoUrl: target.publicUrl,
      storageKey: key,
      status: "pending_upload",
    })
    .returning();

  return NextResponse.json({
    videoId: video.id,
    mode: target.mode,
    uploadUrl:
      target.mode === "local"
        ? `/api/upload/local?videoId=${video.id}`
        : target.uploadUrl,
    headers: target.headers,
    publicUrl: target.publicUrl,
  });
}
