import { PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import fs from "node:fs/promises";
import path from "node:path";
import { isS3Configured } from "./env";
import { isSafeStorageKey, safeFileName } from "./upload-rules";

export function storageRoot() {
  return path.join(process.cwd(), "storage");
}

export function absoluteStoragePath(key: string) {
  if (!isSafeStorageKey(key)) {
    throw new Error(`Invalid storage key: ${key}`);
  }
  const absolute = path.resolve(storageRoot(), key);
  const root = path.resolve(storageRoot());
  if (!absolute.startsWith(`${root}${path.sep}`)) {
    throw new Error(`Storage key escaped the storage directory: ${key}`);
  }
  return absolute;
}

export function mediaPath(key: string) {
  return `/api/media/${key.split("/").map(encodeURIComponent).join("/")}`;
}

export function buildStorageKey(userId: number, fileName: string, prefix = "uploads") {
  return `${prefix}/${userId}/${crypto.randomUUID()}-${safeFileName(fileName)}`;
}

export async function createUploadTarget(input: {
  key: string;
  contentType: string;
}) {
  if (isS3Configured()) {
    const client = new S3Client({ region: process.env.AWS_REGION });
    const command = new PutObjectCommand({
      Bucket: process.env.AWS_S3_BUCKET_NAME,
      Key: input.key,
      ContentType: input.contentType,
    });
    const uploadUrl = await getSignedUrl(client, command, { expiresIn: 900 });
    const publicUrl = `https://${process.env.AWS_S3_BUCKET_NAME}.s3.${process.env.AWS_REGION}.amazonaws.com/${input.key}`;
    return {
      mode: "s3" as const,
      uploadUrl,
      publicUrl,
      headers: { "Content-Type": input.contentType },
    };
  }

  return {
    mode: "local" as const,
    uploadUrl: "",
    publicUrl: mediaPath(input.key),
    headers: { "Content-Type": input.contentType },
  };
}

export async function writeStorageFile(
  key: string,
  body: ReadableStream<Uint8Array>,
  maxBytes = Number.POSITIVE_INFINITY,
) {
  const filePath = absoluteStoragePath(key);
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  const handle = await fs.open(filePath, "w");
  const reader = body.getReader();
  let received = 0;

  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      received += value.byteLength;
      if (received > maxBytes) {
        await reader.cancel();
        break;
      }
      await handle.write(value);
    }
  } catch (error) {
    await handle.close();
    await fs.rm(filePath, { force: true });
    throw error;
  }

  if (received > maxBytes) {
    await handle.close();
    await fs.rm(filePath, { force: true });
    return received;
  }

  await handle.close();
  return received;
}

export async function storageFileExists(key: string) {
  try {
    await fs.stat(absoluteStoragePath(key));
    return true;
  } catch {
    return false;
  }
}

export function contentTypeForKey(key: string) {
  if (key.endsWith(".mov")) return "video/quicktime";
  if (key.endsWith(".webm")) return "video/webm";
  if (key.endsWith(".wav")) return "audio/wav";
  if (key.endsWith(".mp3")) return "audio/mpeg";
  return "video/mp4";
}
