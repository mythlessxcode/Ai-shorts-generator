import { NextResponse } from "next/server";
import { guardMutation } from "@/lib/api";
import { processVideo } from "@/lib/process-video";

export async function POST(
  request: Request,
  context: RouteContext<"/api/videos/[id]/process">,
) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const { id } = await context.params;
  try {
    const result = await processVideo(Number(id), guard.user);
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Processing failed.";
    const status = /not found/i.test(message)
      ? 404
      : /already processing/i.test(message)
        ? 409
        : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
