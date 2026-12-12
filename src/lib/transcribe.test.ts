import { describe, expect, it } from "vitest";
import { parseGeminiTranscript } from "./transcribe";

describe("parseGeminiTranscript", () => {
  it("parses fenced JSON, clamps timestamps, and applies chunk offset", () => {
    const raw = `\`\`\`json
[
  {"word": "  Hook ", "start": -0.1, "end": 0.4},
  {"word": "lands", "start": 0.4, "end": 1.1},
  {"word": "", "start": 1.2, "end": 1.4},
  {"word": "tail", "start": 9.8, "end": 12.0},
  {"word": "overflow", "start": 25.0, "end": 26.0}
]
\`\`\``;

    const words = parseGeminiTranscript(raw, 10, 300);
    expect(words).toEqual([
      { word: "Hook", start: 300, end: 300.4 },
      { word: "lands", start: 300.4, end: 301.1 },
      { word: "tail", start: 309.8, end: 310 },
    ]);
  });

  it("throws when Gemini returns non-array text", () => {
    expect(() => parseGeminiTranscript("no transcript here", 10)).toThrow(
      /JSON array/i,
    );
  });
});
