import { NextResponse } from "next/server";
import { z } from "zod";
import { guardMutation, parsePositiveIntId } from "@/lib/api";
import { acceptedCaptionFonts, type CaptionStyle } from "@/lib/media-types";
import { renderClip } from "@/lib/render-clip";

const styleSchema = z.object({
  fontFamily: z.enum(acceptedCaptionFonts),
  fontSize: z.number().min(32).max(120),
  uppercase: z.boolean(),
  strokeWidth: z.number().min(0).max(12),
  textColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  highlightColor: z.string().regex(/^#[0-9A-Fa-f]{6}$/),
  position: z.number().min(10).max(90),
});

export async function POST(
  request: Request,
  context: RouteContext<"/api/clips/[id]/render">,
) {
  const guard = await guardMutation(request);
  if (guard.error) return guard.error;

  const body = (await request.json().catch(() => ({}))) as {
    captionStyle?: CaptionStyle;
  };
  const parsed = body.captionStyle
    ? styleSchema.safeParse(body.captionStyle)
    : null;
  if (parsed && !parsed.success) {
    return NextResponse.json({ error: "Caption style is invalid." }, { status: 400 });
  }

  const { id } = await context.params;
  const clipId = parsePositiveIntId(id);
  if (!clipId) {
    return NextResponse.json({ error: "Invalid clip id." }, { status: 400 });
  }
  try {
    const clip = await renderClip(
      clipId,
      guard.user,
      parsed?.success ? parsed.data : undefined,
    );
    return NextResponse.json(clip);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Render failed.";
    const status = /not found/i.test(message) ? 404 : 400;
    return NextResponse.json({ error: message }, { status });
  }
}
