import type { WordTimestamp } from "@/db/schema";

export type Highlight = {
  title: string;
  description: string;
  startTime: number;
  endTime: number;
};

const KEYWORDS = [
  "secret",
  "mistake",
  "why",
  "how",
  "hook",
  "insight",
  "algorithm",
  "views",
  "money",
  "stop",
  "never",
  "always",
];

export function wordsFromScript(script: string, duration: number): WordTimestamp[] {
  const parts = script.split(/\s+/).filter(Boolean);
  if (parts.length === 0 || duration <= 0) return [];
  const step = duration / parts.length;
  return parts.map((word, index) => ({
    word,
    start: Number((index * step).toFixed(3)),
    end: Number(((index + 1) * step).toFixed(3)),
  }));
}

export function wordsInRange(words: WordTimestamp[], start: number, end: number) {
  return words.filter((word) => word.end > start && word.start < end);
}

function scoreWindow(words: WordTimestamp[], start: number, end: number) {
  const slice = wordsInRange(words, start, end);
  return slice.reduce((score, word) => {
    const text = word.word.toLowerCase().replace(/[^a-z]/g, "");
    const bonus = KEYWORDS.includes(text) ? 5 : 0;
    return score + 1 + bonus;
  }, 0);
}

export function selectLocalHighlights(
  words: WordTimestamp[],
  duration: number,
): Highlight[] {
  if (duration < 30) {
    const end = Math.max(1, Math.round(duration));
    return [
      {
        title: "Full moment",
        description: words
          .slice(0, 16)
          .map((word) => word.word)
          .join(" "),
        startTime: 0,
        endTime: end,
      },
    ];
  }

  const length = Math.min(45, Math.floor(duration));
  const candidates: Array<Highlight & { score: number }> = [];
  for (let start = 0; start + 30 <= duration; start += 5) {
    const end = Math.min(duration, start + length);
    if (end - start < 30 || end - start > 60) continue;
    candidates.push({
      title: titleFromWords(wordsInRange(words, start, end)),
      description: wordsInRange(words, start, end)
        .slice(0, 24)
        .map((word) => word.word)
        .join(" "),
      startTime: Math.round(start),
      endTime: Math.round(end),
      score: scoreWindow(words, start, end),
    });
  }

  candidates.sort((a, b) => b.score - a.score);
  const chosen: Highlight[] = [];
  for (const candidate of candidates) {
    const overlaps = chosen.some(
      (clip) =>
        candidate.startTime < clip.endTime && candidate.endTime > clip.startTime,
    );
    if (overlaps) continue;
    chosen.push({
      title: candidate.title,
      description: candidate.description,
      startTime: candidate.startTime,
      endTime: candidate.endTime,
    });
    if (chosen.length === 3) break;
  }

  return chosen.length > 0
    ? chosen
    : [
        {
          title: "Opening",
          description: words.slice(0, 16).map((word) => word.word).join(" "),
          startTime: 0,
          endTime: Math.min(45, Math.round(duration)),
        },
      ];
}

function titleFromWords(words: WordTimestamp[]) {
  const text = words
    .slice(0, 7)
    .map((word) => word.word)
    .join(" ");
  return text ? text.slice(0, 80) : "Clip";
}

export function parseHighlightResponse(text: string, duration: number): Highlight[] {
  const cleaned = text
    .trim()
    .replace(/^```(?:json)?/i, "")
    .replace(/```$/i, "")
    .trim();
  const start = cleaned.indexOf("[");
  const end = cleaned.lastIndexOf("]");
  if (start < 0 || end <= start) {
    throw new Error("Model did not return a JSON array.");
  }

  const parsed = JSON.parse(cleaned.slice(start, end + 1)) as unknown;
  if (!Array.isArray(parsed)) {
    throw new Error("Model did not return a JSON array.");
  }

  const highlights: Highlight[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const record = item as Record<string, unknown>;
    const startTime = Number(record.startTime ?? record.start);
    const endTime = Number(record.endTime ?? record.end);
    if (!Number.isFinite(startTime) || !Number.isFinite(endTime)) continue;
    if (startTime < 0 || endTime > duration + 1 || endTime <= startTime) continue;
    const span = endTime - startTime;
    if (duration >= 30 && (span < 30 || span > 60)) continue;
    highlights.push({
      title: String(record.title ?? "Clip").slice(0, 140),
      description: String(
        record.summary ?? record.description ?? record.hook ?? "",
      ).slice(0, 500),
      startTime: Math.max(0, Math.round(startTime)),
      endTime: Math.round(endTime),
    });
  }

  return highlights.slice(0, 3);
}

export const HIGHLIGHT_PROMPT = `You are a social media strategist specializing in viral short clips (TikTok, YouTube Shorts).
Analyze the following timestamped transcript and identify the top 3 most engaging, insightful, or humorous clips between 30 and 60 seconds in duration.
For each clip, return:
- title
- summary
- startTime in seconds
- endTime in seconds
Format your answer strictly as a JSON array.`;
