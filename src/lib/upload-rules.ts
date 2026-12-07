export const MAX_UPLOAD_BYTES = 500 * 1024 * 1024;

export const ALLOWED_VIDEO_TYPES = [
  "video/mp4",
  "video/quicktime",
  "video/webm",
] as const;

export type AllowedVideoType = (typeof ALLOWED_VIDEO_TYPES)[number];

export function validateUpload(input: {
  fileName: string;
  contentType: string;
  size: number;
}) {
  if (!ALLOWED_VIDEO_TYPES.includes(input.contentType as AllowedVideoType)) {
    return "Use an MP4, MOV, or WebM file.";
  }
  if (!Number.isFinite(input.size) || input.size <= 0) {
    return "File is empty.";
  }
  if (input.size > MAX_UPLOAD_BYTES) {
    return "File must be 500 MB or smaller.";
  }
  if (!input.fileName.trim()) {
    return "File name is required.";
  }
  return null;
}

export function safeFileName(fileName: string) {
  const base = fileName.split(/[/\\]/).pop() ?? "video.mp4";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_").replace(/^\.+/, "");
  return (cleaned || "video.mp4").slice(0, 80);
}

const STORAGE_KEY = /^(uploads|renders|audio)\/\d+\/[A-Za-z0-9._-]+$/;

export function isSafeStorageKey(key: string) {
  return STORAGE_KEY.test(key);
}
