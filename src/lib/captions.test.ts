import { describe, expect, it } from "vitest";
import { defaultCaptionStyle } from "./media-types";
import { assColor, buildAss, phraseAt, resolveAssFont } from "./captions";

const words = [
  { word: "the", start: 0, end: 0.4 },
  { word: "secret", start: 0.4, end: 0.8 },
  { word: "hook", start: 0.8, end: 1.2 },
  { word: "lands", start: 1.2, end: 1.6 },
  { word: "now", start: 1.6, end: 2 },
];

describe("captions", () => {
  it("highlights the spoken word inside a four-word phrase", () => {
    const phrase = phraseAt(words, 0.5);
    expect(phrase.activeIndex).toBe(1);
    expect(phrase.words.map((word) => word.word)).toEqual([
      "the",
      "secret",
      "hook",
      "lands",
    ]);
  });

  it("builds karaoke lines in ASS colour order", () => {
    const ass = buildAss(words, defaultCaptionStyle, 0);
    expect(assColor("#D6FF4A")).toBe("&H004AFFD6");
    expect(ass).toContain("PlayResX: 1080");
    expect(ass).toContain("PlayResY: 1920");
    expect(ass.match(/Dialogue:/g)).toHaveLength(5);
    expect(ass).toContain("{\\c&H004AFFD6&}SECRET");
    expect(ass).toContain("{\\c&H00FFFFFF&}THE");
  });

  it("maps legacy Windows fonts to installed Linux equivalents", () => {
    expect(resolveAssFont("Arial")).toBe("Liberation Sans");
    expect(resolveAssFont("Impact")).toBe("Liberation Sans Narrow");
    expect(resolveAssFont("Open Sans")).toBe("Open Sans");
  });
});
