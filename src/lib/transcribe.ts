import fs from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import type { WordTimestamp } from "@/db/schema";
import { isGeminiConfigured, isOpenAiConfigured } from "./env";
import { ffmpegBin, runCommand } from "./ffmpeg";
import { generateGeminiContent } from "./gemini";
import { wordsFromScript } from "./highlights";

const LOCAL_SCRIPT =
  "Here is the secret most creators miss. The hook has to land in the first three seconds. If you want more views you need a clear insight and a punchline. This is why the algorithm pushes clips that make people stop scrolling. The biggest mistake is starting with context instead of the payoff.";

const MAX_INLINE_AUDIO_BYTES = 12 * 1024 * 1024;
const CHUNK_SECONDS = 300;

const TRANSCRIBE_PROMPT =
  "Transcribe every spoken word in this audio with accurate start and end timestamps in seconds relative to the start of this audio clip. Return ONLY a JSON array of objects with keys word, start, and end.";

const TRANSCRIBE_SCHEMA = {
  type: "ARRAY",
  items: {
    type: "OBJECT",
    properties: {
      word: { type: "STRING" },
      start: { type: "NUMBER" },
      end: { type: "NUMBER" },
    },
    required: ["word", "start", "end"],
  },
};

/**
 * Parses a Gemini transcript JSON response into clamped, offset-adjusted WordTimestamps.
 */
export function parseGeminiTranscript(
  text: string,
  maxDuration: number,
  offset = 0,
): WordTimestamp[] {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const startIdx = cleaned.indexOf("[");
  const endIdx = cleaned.lastIndexOf("]");
  if (startIdx < 0 || endIdx <= startIdx) {
    throw new Error("Gemini did not return a transcript JSON array.");
  }

  const parsed = JSON.parse(cleaned.slice(startIdx, endIdx + 1)) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Gemini did not return a transcript JSON array.");
  }

  const words: WordTimestamp[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const word = String(record.word ?? record.text ?? "").trim();
    const rawStart = Number(record.start);
    const rawEnd = Number(record.end);
    if (!word || !Number.isFinite(rawStart) || !Number.isFinite(rawEnd)) continue;
    if (rawStart < -0.5 || rawStart > maxDuration + 1) continue;

    const start = Math.max(0, Math.min(rawStart, maxDuration));
    const end = Math.max(start, Math.min(rawEnd, maxDuration));
    words.push({
      word,
      start: Number((start + offset).toFixed(3)),
      end: Number((end + offset).toFixed(3)),
    });
  }

  return words;
}

async function transcribeWavBufferWithGemini(
  buffer: Buffer,
  chunkDuration: number,
  offset: number,
) {
  const text = await generateGeminiContent(
    [
      {
        inline_data: {
          mime_type: "audio/wav",
          data: buffer.toString("base64"),
        },
      },
      { text: TRANSCRIBE_PROMPT },
    ],
    {
      temperature: 0.1,
      responseMimeType: "application/json",
      responseSchema: TRANSCRIBE_SCHEMA,
    },
  );
  return parseGeminiTranscript(text, chunkDuration, offset);
}

async function transcribeWithGemini(filePath: string, duration: number) {
  const stat = await fs.stat(filePath);
  if (duration <= CHUNK_SECONDS && stat.size <= MAX_INLINE_AUDIO_BYTES) {
    const buffer = await fs.readFile(filePath);
    const words = await transcribeWavBufferWithGemini(buffer, duration, 0);
    if (words.length === 0) {
      throw new Error("Gemini returned no word timestamps.");
    }
    return { words, provider: "gemini" as const };
  }

  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), "cutline-asr-"));
  const allWords: WordTimestamp[] = [];

  try {
    for (let offset = 0, index = 0; offset < duration; offset += CHUNK_SECONDS, index++) {
      const span = Math.min(CHUNK_SECONDS, duration - offset);
      if (span <= 0.1) break;
      const chunkPath = path.join(tempDir, `chunk-${index}.wav`);
      await runCommand(ffmpegBin(), [
        "-y",
        "-ss",
        String(offset),
        "-t",
        String(span),
        "-i",
        filePath,
        "-c",
        "copy",
        chunkPath,
      ]);
      const chunkBuffer = await fs.readFile(chunkPath);
      const chunkWords = await transcribeWavBufferWithGemini(
        chunkBuffer,
        span,
        offset,
      );
      allWords.push(...chunkWords);
    }
  } finally {
    await fs.rm(tempDir, { recursive: true, force: true });
  }

  if (allWords.length === 0) {
    throw new Error("Gemini returned no word timestamps.");
  }

  return { words: allWords, provider: "gemini" as const };
}

async function transcribeWithOpenAi(filePath: string) {
  const file = await fs.readFile(filePath);
  const body = new FormData();
  body.set("model", "whisper-1");
  body.set("response_format", "verbose_json");
  body.set("timestamp_granularities[]", "word");
  body.set(
    "file",
    new File([file], "audio.wav", { type: "audio/wav" }),
  );

  const response = await fetch("https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.OPENAI_API_KEY}` },
    body,
  });
  if (!response.ok) {
    throw new Error(`Whisper failed (${response.status}).`);
  }

  const payload = (await response.json()) as {
    words?: Array<{ word: string; start: number; end: number }>;
  };
  const words: WordTimestamp[] = (payload.words ?? [])
    .filter((word) => word.word && Number.isFinite(word.start) && Number.isFinite(word.end))
    .map((word) => ({
      word: word.word.trim(),
      start: word.start,
      end: word.end,
    }));

  if (words.length === 0) {
    throw new Error("Whisper returned no word timestamps.");
  }

  return { words, provider: "openai" as const };
}

export async function transcribeAudio(filePath: string, duration: number) {
  if (isOpenAiConfigured()) {
    return transcribeWithOpenAi(filePath);
  }
  if (isGeminiConfigured()) {
    return transcribeWithGemini(filePath, duration);
  }
  return {
    words: wordsFromScript(LOCAL_SCRIPT, duration),
    provider: "local" as const,
  };
}
