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

export const captionFonts = ["DejaVu Sans", "Arial", "Impact"] as const;
