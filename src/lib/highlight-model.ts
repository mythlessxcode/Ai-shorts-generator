import type { WordTimestamp } from "@/db/schema";
import { isGeminiConfigured, isOpenAiConfigured } from "./env";
import { generateGeminiContent } from "./gemini";
import {
  HIGHLIGHT_PROMPT,
  parseHighlightResponse,
  selectLocalHighlights,
  type Highlight,
} from "./highlights";

export async function findHighlights(words: WordTimestamp[], duration: number) {
  const transcript = words
    .map((word) => `[${word.start.toFixed(2)}] ${word.word}`)
    .join(" ");

  try {
    if (isGeminiConfigured()) {
      const text = await askGemini(`${HIGHLIGHT_PROMPT}\n\n${transcript}`);
      const parsed = parseHighlightResponse(text, duration);
      if (parsed.length > 0) return { highlights: parsed, provider: "gemini" as const };
    } else if (isOpenAiConfigured()) {
      const text = await askOpenAi(`${HIGHLIGHT_PROMPT}\n\n${transcript}`);
      const parsed = parseHighlightResponse(text, duration);
      if (parsed.length > 0) return { highlights: parsed, provider: "openai" as const };
    }
  } catch {
    // A bad model payload falls through to the local scorer.
  }

  return {
    highlights: selectLocalHighlights(words, duration),
    provider: "local" as const,
  };
}

async function askOpenAi(prompt: string) {
  const response = await fetch("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      model: process.env.OPENAI_HIGHLIGHT_MODEL || "gpt-4o-mini",
      temperature: 0.2,
      messages: [{ role: "user", content: prompt }],
    }),
  });
  if (!response.ok) {
    throw new Error(`Highlight model failed (${response.status}).`);
  }
  const payload = (await response.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return payload.choices?.[0]?.message?.content ?? "";
}

async function askGemini(prompt: string) {
  return generateGeminiContent([{ text: prompt }], {
    temperature: 0.2,
    responseMimeType: "application/json",
  });
}

export type { Highlight };
