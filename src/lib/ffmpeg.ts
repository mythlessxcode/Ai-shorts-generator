import { spawn } from "node:child_process";

export function ffmpegBin() {
  return process.env.FFMPEG_PATH || "ffmpeg";
}

export function ffprobeBin() {
  return process.env.FFPROBE_PATH || "ffprobe";
}

export function runCommand(command: string, args: string[]) {
  return new Promise<string>((resolve, reject) => {
    const child = spawn(command, args, { stdio: ["ignore", "pipe", "pipe"] });
    let stdout = "";
    let stderr = "";
    child.stdout.on("data", (chunk: Buffer) => {
      stdout += chunk.toString();
    });
    child.stderr.on("data", (chunk: Buffer) => {
      stderr += chunk.toString();
    });
    child.on("error", reject);
    child.on("close", (code) => {
      if (code === 0) resolve(stdout.trim());
      else reject(new Error(stderr.trim() || `${command} exited ${code}`));
    });
  });
}

export async function probeDuration(filePath: string) {
  const output = await runCommand(ffprobeBin(), [
    "-v",
    "error",
    "-show_entries",
    "format=duration",
    "-of",
    "default=noprint_wrappers=1:nokey=1",
    filePath,
  ]);
  const duration = Number(output);
  if (!Number.isFinite(duration) || duration <= 0) {
    throw new Error("Could not read the video duration.");
  }
  return duration;
}

export async function extractWav(inputPath: string, outputPath: string) {
  await runCommand(ffmpegBin(), [
    "-y",
    "-i",
    inputPath,
    "-vn",
    "-ac",
    "1",
    "-ar",
    "16000",
    outputPath,
  ]);
}
