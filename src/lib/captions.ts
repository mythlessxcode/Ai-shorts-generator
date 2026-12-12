import {
  CAPTION_MARGIN_X,
  RENDER_HEIGHT,
  RENDER_WIDTH,
  type CaptionStyle,
  type WordTimestamp,
} from "./media-types";

const FONT_ALIASES: Record<string, string> = {
  Arial: "Liberation Sans",
  Impact: "Liberation Sans Narrow",
};

export function resolveAssFont(fontFamily: string) {
  const clean = fontFamily.replace(/,/g, "").trim();
  return FONT_ALIASES[clean] ?? clean;
}

export function phraseAt(words: WordTimestamp[], time: number, size = 4) {
  if (words.length === 0) {
    return { words: [] as WordTimestamp[], activeIndex: -1 };
  }
  const activeIndex = words.findIndex(
    (word) => time >= word.start && time < word.end,
  );
  const anchor = activeIndex >= 0 ? activeIndex : 0;
  const phraseStart = Math.floor(anchor / size) * size;
  return {
    words: words.slice(phraseStart, phraseStart + size),
    activeIndex,
  };
}

export function assColor(hex: string) {
  const raw = hex.replace("#", "");
  const red = raw.slice(0, 2);
  const green = raw.slice(2, 4);
  const blue = raw.slice(4, 6);
  return `&H00${blue}${green}${red}`.toUpperCase();
}

export function assTime(seconds: number) {
  const clamped = Math.max(0, seconds);
  const hours = Math.floor(clamped / 3600);
  const minutes = Math.floor((clamped % 3600) / 60);
  const whole = Math.floor(clamped % 60);
  const centiseconds = Math.min(99, Math.floor((clamped - Math.floor(clamped)) * 100));
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(whole).padStart(2, "0")}.${String(centiseconds).padStart(2, "0")}`;
}

function escapeAss(value: string) {
  return value.replace(/\\/g, "\\\\").replace(/\{/g, "\\{").replace(/\}/g, "\\}");
}

function shown(word: string, uppercase: boolean) {
  return escapeAss(uppercase ? word.toUpperCase() : word);
}

export function buildAss(
  words: WordTimestamp[],
  style: CaptionStyle,
  clipStart: number,
) {
  const marginV = Math.round(((100 - style.position) / 100) * RENDER_HEIGHT);
  const primary = assColor(style.textColor);
  const highlight = assColor(style.highlightColor);
  const font = resolveAssFont(style.fontFamily);
  const header = `[Script Info]
ScriptType: v4.00+
PlayResX: ${RENDER_WIDTH}
PlayResY: ${RENDER_HEIGHT}
WrapStyle: 0

[V4+ Styles]
Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding
Style: Caption,${font},${Math.round(style.fontSize)},${primary},${primary},&H00000000,&H64000000,-1,0,0,0,100,100,0,0,1,${Math.round(style.strokeWidth)},0,2,${CAPTION_MARGIN_X},${CAPTION_MARGIN_X},${marginV},1

[Events]
Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text
`;

  const lines = words.map((word, index) => {
    const phraseStart = Math.floor(index / 4) * 4;
    const phrase = words.slice(phraseStart, phraseStart + 4);
    const text = phrase
      .map((item, offset) => {
        const label = shown(item.word, style.uppercase);
        const color = phraseStart + offset === index ? highlight : primary;
        return `{\\c${color}&}${label}`;
      })
      .join(" ");
    const start = assTime(word.start - clipStart);
    const end = assTime(Math.max(word.end, word.start + 0.05) - clipStart);
    return `Dialogue: 0,${start},${end},Caption,,0,0,0,,${text}`;
  });

  return `${header}${lines.join("\n")}\n`;
}
