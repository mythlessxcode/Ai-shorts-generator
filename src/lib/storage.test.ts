import { afterEach, describe, expect, it } from "vitest";
import { s3PublicUrl } from "./storage";

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
});

describe("s3PublicUrl", () => {
  it("builds the regional S3 URL by default", () => {
    process.env.AWS_S3_BUCKET_NAME = "cutline-media";
    process.env.AWS_REGION = "us-east-1";
    delete process.env.AWS_S3_PUBLIC_URL;

    expect(s3PublicUrl("renders/5/12.mp4")).toBe(
      "https://cutline-media.s3.us-east-1.amazonaws.com/renders/5/12.mp4",
    );
  });

  it("uses AWS_S3_PUBLIC_URL when set and strips trailing slashes", () => {
    process.env.AWS_S3_BUCKET_NAME = "cutline-media";
    process.env.AWS_REGION = "us-east-1";
    process.env.AWS_S3_PUBLIC_URL = "https://cdn.example.com/";

    expect(s3PublicUrl("renders/5/12.mp4")).toBe(
      "https://cdn.example.com/renders/5/12.mp4",
    );
  });
});
