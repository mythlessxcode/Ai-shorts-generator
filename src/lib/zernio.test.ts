import { describe, expect, it } from "vitest";
import { buildScheduleBody, isPublicMediaUrl } from "./zernio";

describe("buildScheduleBody", () => {
  it("matches the scheduler payload", () => {
    expect(
      buildScheduleBody({
        videoUrl: "https://cdn.example.com/short.mp4",
        caption: "The hook #shorts",
        scheduledDate: "2026-12-01T15:00:00.000Z",
        platforms: ["youtube_shorts", "tiktok"],
      }),
    ).toEqual({
      mediaUrl: "https://cdn.example.com/short.mp4",
      caption: "The hook #shorts",
      scheduledAt: "2026-12-01T15:00:00.000Z",
      platforms: ["youtube_shorts", "tiktok"],
    });
  });
});

describe("isPublicMediaUrl", () => {
  it("accepts public https URLs and rejects relative or localhost URLs", () => {
    expect(isPublicMediaUrl("https://bucket.s3.us-east-1.amazonaws.com/renders/1/2.mp4")).toBe(true);
    expect(isPublicMediaUrl("/api/media/renders/1/2.mp4")).toBe(false);
    expect(isPublicMediaUrl("http://localhost:3000/api/media/renders/1/2.mp4")).toBe(false);
  });
});
