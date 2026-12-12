import {
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { createReadStream, createWriteStream } from "node:fs";
import fs from "node:fs/promises";
import path from "node:path";
import type { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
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

function s3Client() {
  return new S3Client({ region: process.env.AWS_REGION });
}

function s3Bucket() {
  const bucket = process.env.AWS_S3_BUCKET_NAME;
  if (!bucket) {
    throw new Error("AWS_S3_BUCKET_NAME is not set.");
  }
  return bucket;
}

export function s3PublicUrl(key: string) {
  const encodedKey = key.split("/").map(encodeURIComponent).join("/");
  const customBase = process.env.AWS_S3_PUBLIC_URL?.replace(/\/+$/, "");
  if (customBase) {
    return `${customBase}/${encodedKey}`;
  }
  return `https://${s3Bucket()}.s3.${process.env.AWS_REGION}.amazonaws.com/${encodedKey}`;
}

export async function createUploadTarget(input: {
  key: string;
  contentType: string;
}) {
  if (isS3Configured()) {
    const command = new PutObjectCommand({
      Bucket: s3Bucket(),
      Key: input.key,
      ContentType: input.contentType,
    });
    const uploadUrl = await getSignedUrl(s3Client(), command, { expiresIn: 900 });
    return {
      mode: "s3" as const,
      uploadUrl,
      publicUrl: s3PublicUrl(input.key),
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

/**
 * Ensures a storage key exists on local disk, downloading from S3 if needed.
 */
export async function ensureLocalStorageFile(key: string) {
  const localPath = absoluteStoragePath(key);
  const existing = await fs.stat(localPath).catch(() => null);
  if (existing) {
    return localPath;
  }

  if (!isS3Configured()) {
    throw new Error(`Media file is missing from local storage: ${key}`);
  }

  const response = await s3Client().send(
    new GetObjectCommand({
      Bucket: s3Bucket(),
      Key: key,
    }),
  );
  if (!response.Body) {
    throw new Error(`S3 returned an empty body for ${key}`);
  }

  await fs.mkdir(path.dirname(localPath), { recursive: true });
  const tempPath = `${localPath}.tmp-${crypto.randomUUID()}`;
  try {
    await pipeline(
      response.Body as Readable,
      createWriteStream(tempPath),
    );
    await fs.rename(tempPath, localPath);
  } catch (error) {
    await fs.rm(tempPath, { force: true });
    throw error;
  }

  return localPath;
}

/**
 * Uploads a locally generated file to S3 when configured and returns its URL.
 */
export async function publishStorageFile(
  key: string,
  localPath: string,
  contentType = contentTypeForKey(key),
) {
  if (!isS3Configured()) {
    return mediaPath(key);
  }

  const stat = await fs.stat(localPath);
  await s3Client().send(
    new PutObjectCommand({
      Bucket: s3Bucket(),
      Key: key,
      Body: createReadStream(localPath),
      ContentLength: stat.size,
      ContentType: contentType,
    }),
  );

  return s3PublicUrl(key);
}

export async function createSignedReadUrl(key: string, expiresIn = 3600) {
  const command = new GetObjectCommand({
    Bucket: s3Bucket(),
    Key: key,
  });
  return getSignedUrl(s3Client(), command, { expiresIn });
}

export async function storageFileExists(key: string) {
  try {
    await fs.stat(absoluteStoragePath(key));
    return true;
  } catch {
    if (!isS3Configured()) {
      return false;
    }
  }

  try {
    await s3Client().send(
      new HeadObjectCommand({
        Bucket: s3Bucket(),
        Key: key,
      }),
    );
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
