import { describe, expect, it } from "vitest";
import {
  isSafeStorageKey,
  safeFileName,
  validateUpload,
} from "./upload-rules";

describe("validateUpload", () => {
  it("accepts a normal mp4", () => {
    expect(
      validateUpload({
        fileName: "podcast.mp4",
        contentType: "video/mp4",
        size: 1024,
      }),
    ).toBeNull();
  });

  it("rejects other types and oversized files", () => {
    expect(
      validateUpload({
        fileName: "notes.txt",
        contentType: "text/plain",
        size: 10,
      }),
    ).toMatch(/MP4/);
    expect(
      validateUpload({
        fileName: "huge.mp4",
        contentType: "video/mp4",
        size: 500 * 1024 * 1024 + 1,
      }),
    ).toMatch(/500 MB/);
  });
});

describe("storage keys", () => {
  it("strips path traversal from file names", () => {
    expect(safeFileName("../../etc/passwd")).toBe("passwd");
    expect(safeFileName("my clip (final).mov")).toBe("my_clip__final_.mov");
  });

  it("only allows keys inside uploads or renders", () => {
    expect(isSafeStorageKey("uploads/3/video.mp4")).toBe(true);
    expect(isSafeStorageKey("renders/3/clip-1.mp4")).toBe(true);
    expect(isSafeStorageKey("audio/3/1.wav")).toBe(true);
    expect(isSafeStorageKey("../uploads/3/video.mp4")).toBe(false);
    expect(isSafeStorageKey("uploads/3/../../etc/passwd")).toBe(false);
  });
});
