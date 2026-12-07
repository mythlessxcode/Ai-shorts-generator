import { getTableName } from "drizzle-orm";
import { describe, expect, it } from "vitest";
import { clips, socialAccounts, users, videos } from "./schema";

describe("schema", () => {
  it("names the four core tables", () => {
    expect(getTableName(users)).toBe("users");
    expect(getTableName(videos)).toBe("videos");
    expect(getTableName(clips)).toBe("clips");
    expect(getTableName(socialAccounts)).toBe("social_accounts");
  });

  it("ties videos to the clerk id and clips to the parent video", () => {
    expect(videos.userId).toBeDefined();
    expect(clips.videoId).toBeDefined();
    expect(clips.startTime).toBeDefined();
    expect(clips.endTime).toBeDefined();
  });
});
