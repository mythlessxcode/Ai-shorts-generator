export type WordTimestamp = {
  word: string;
  start: number;
  end: number;
};

export type CaptionStyle = {
  fontFamily: string;
  fontSize: number;
  uppercase: boolean;
  strokeWidth: number;
  textColor: string;
  highlightColor: string;
  position: number;
};

export const defaultCaptionStyle: CaptionStyle = {
  fontFamily: "DejaVu Sans",
  fontSize: 64,
  uppercase: true,
  strokeWidth: 4,
  textColor: "#FFFFFF",
  highlightColor: "#D6FF4A",
  position: 72,
};

export const captionFonts = [
  "DejaVu Sans",
  "Liberation Sans",
  "Liberation Sans Narrow",
  "Open Sans",
  "DejaVu Serif",
] as const;

export const acceptedCaptionFonts = [
  ...captionFonts,
  "Arial",
  "Impact",
] as const;

export const RENDER_WIDTH = 1080;
export const RENDER_HEIGHT = 1920;
export const CAPTION_MARGIN_X = 70;
