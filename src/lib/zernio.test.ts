import { describe, expect, it } from "vitest";
import { buildScheduleBody } from "./zernio";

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
