import { describe, expect, it } from "vitest";
import {
  parseHighlightResponse,
  selectLocalHighlights,
  wordsFromScript,
  wordsInRange,
} from "./highlights";

const filler = "and then we continued the weekly meeting notes about logistics";
const hook =
  "the secret most creators miss is the hook why the algorithm stops the scroll this mistake costs views";

describe("selectLocalHighlights", () => {
  it("keeps a short source as one clip", () => {
    const words = wordsFromScript("hello there friend", 2);
    const clips = selectLocalHighlights(words, 2);
    expect(clips).toHaveLength(1);
    expect(clips[0].startTime).toBe(0);
    expect(clips[0].endTime).toBe(2);
  });

  it("prefers the window that contains the hook", () => {
    const script = `${Array.from({ length: 40 }, () => filler).join(" ")} ${hook} ${Array.from({ length: 20 }, () => filler).join(" ")}`;
    const words = wordsFromScript(script, 90);
    const clips = selectLocalHighlights(words, 90);
    expect(clips.length).toBeGreaterThan(0);
    expect(clips.length).toBeLessThanOrEqual(3);
    const best = clips[0];
    expect(best.endTime - best.startTime).toBeGreaterThanOrEqual(30);
    expect(best.endTime - best.startTime).toBeLessThanOrEqual(60);
    const slice = wordsInRange(words, best.startTime, best.endTime)
      .map((word) => word.word)
      .join(" ");
    expect(slice).toMatch(/secret/);
  });
});

describe("parseHighlightResponse", () => {
  it("reads a fenced JSON array and drops clips outside 30 to 60 seconds", () => {
    const text = `\`\`\`json
[
  {"title":"Good","summary":"A hook","startTime":10,"endTime":50},
  {"title":"Too short","summary":"Nope","startTime":1,"endTime":8}
]
\`\`\``;
    const clips = parseHighlightResponse(text, 90);
    expect(clips).toEqual([
      {
        title: "Good",
        description: "A hook",
        startTime: 10,
        endTime: 50,
      },
    ]);
  });
});
