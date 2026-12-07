import { isZernioConfigured } from "./env";
import type { SocialPlatform } from "./platforms";

export type SchedulePostParams = {
  videoUrl: string;
  caption: string;
  scheduledDate: string;
  platforms: SocialPlatform[];
};

export function buildScheduleBody(params: SchedulePostParams) {
  return {
    mediaUrl: params.videoUrl,
    caption: params.caption,
    scheduledAt: params.scheduledDate,
    platforms: params.platforms,
  };
}

export async function schedulePost(params: SchedulePostParams) {
  const body = buildScheduleBody(params);
  if (!isZernioConfigured()) {
    return {
      id: `local_${crypto.randomUUID()}`,
      status: "scheduled_locally",
      ...body,
    };
  }

  if (params.videoUrl.startsWith("/")) {
    throw new Error(
      "Zernio needs a public media URL. Put the render in S3 before scheduling.",
    );
  }

  const response = await fetch("https://api.zernio.com/v1/posts/schedule", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.ZERNIO_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify(body),
  });

  if (!response.ok) {
    throw new Error(`Zernio failed (${response.status}).`);
  }

  const payload = (await response.json()) as { id?: string; status?: string };
  if (!payload.id) {
    throw new Error("Zernio did not return a post id.");
  }
  return payload;
}
