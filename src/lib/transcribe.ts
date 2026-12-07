import fs from "node:fs/promises";
import type { WordTimestamp } from "@/db/schema";
import { isOpenAiConfigured } from "./env";
import { wordsFromScript } from "./highlights";

const LOCAL_SCRIPT =
  "Here is the secret most creators miss. The hook has to land in the first three seconds. If you want more views you need a clear insight and a punchline. This is why the algorithm pushes clips that make people stop scrolling. The biggest mistake is starting with context instead of the payoff.";

export async function transcribeAudio(filePath: string, duration: number) {
  if (!isOpenAiConfigured()) {
    return {
      words: wordsFromScript(LOCAL_SCRIPT, duration),
      provider: "local" as const,
    };
  }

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
