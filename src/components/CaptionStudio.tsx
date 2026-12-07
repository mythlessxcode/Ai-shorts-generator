"use client";

import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { phraseAt } from "@/lib/captions";
import {
  captionFonts,
  type CaptionStyle,
  type WordTimestamp,
} from "@/lib/media-types";

export function CaptionStudio({
  clipId,
  videoUrl,
  renderedUrl,
  startTime,
  endTime,
  words,
  initialStyle,
}: {
  clipId: number;
  videoUrl: string;
  renderedUrl: string | null;
  startTime: number;
  endTime: number;
  words: WordTimestamp[];
  initialStyle: CaptionStyle;
}) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [style, setStyle] = useState<CaptionStyle>(initialStyle);
  const [time, setTime] = useState(startTime);
  const [pending, setPending] = useState(false);
  const [error, setError] = useState("");
  const [outputUrl, setOutputUrl] = useState(renderedUrl);
  const phrase = phraseAt(words, time);

  function patch<K extends keyof CaptionStyle>(key: K, value: CaptionStyle[K]) {
    setStyle((current) => ({ ...current, [key]: value }));
  }

  async function render() {
    setPending(true);
    setError("");
    const response = await fetch(`/api/clips/${clipId}/render`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ captionStyle: style }),
    });
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      renderedVideoUrl?: string;
    } | null;
    if (!response.ok || !payload?.renderedVideoUrl) {
      setError(payload?.error ?? "Render failed.");
      setPending(false);
      return;
    }
    setOutputUrl(`${payload.renderedVideoUrl}?t=${Date.now()}`);
    setPending(false);
  }

  return (
    <div className="mt-8 grid gap-6 lg:grid-cols-[280px_1fr]">
      <div className="relative mx-auto aspect-[9/16] w-full max-w-[280px] overflow-hidden rounded-[28px] bg-black">
        <video
          ref={videoRef}
          className="h-full w-full object-cover"
          src={videoUrl}
          muted
          playsInline
          onLoadedMetadata={(event) => {
            event.currentTarget.currentTime = startTime;
          }}
          onTimeUpdate={(event) => {
            const current = event.currentTarget.currentTime;
            if (current >= endTime) {
              event.currentTarget.pause();
              event.currentTarget.currentTime = startTime;
              setTime(startTime);
              return;
            }
            setTime(current);
          }}
          onPlay={(event) => {
            if (event.currentTarget.currentTime < startTime || event.currentTarget.currentTime >= endTime) {
              event.currentTarget.currentTime = startTime;
            }
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-4 text-center font-bold leading-tight"
          style={{
            top: `${style.position}%`,
            color: style.textColor,
            fontFamily: style.fontFamily,
            fontSize: 22,
            WebkitTextStroke: `${Math.max(1, style.strokeWidth / 3)}px black`,
          }}
        >
          {phrase.words.map((word, index) => {
            const absolute = Math.floor((phrase.activeIndex < 0 ? 0 : phrase.activeIndex) / 4) * 4 + index;
            const active = absolute === phrase.activeIndex;
            return (
              <span key={`${word.start}-${word.word}`} style={{ color: active ? style.highlightColor : style.textColor }}>
                {style.uppercase ? word.word.toUpperCase() : word.word}{" "}
              </span>
            );
          })}
        </div>
        <button
          type="button"
          className="absolute bottom-3 left-3 rounded-full bg-white/90 px-3 py-1 text-xs font-medium text-black"
          onClick={() => {
            const video = videoRef.current;
            if (!video) return;
            if (video.paused) void video.play();
            else video.pause();
          }}
        >
          Play
        </button>
      </div>
      <div className="space-y-4 rounded-3xl border border-line bg-card p-5">
        <label className="block text-sm">
          Font
          <select
            className="mt-1 w-full rounded-2xl border border-line bg-background px-3 py-2"
            value={style.fontFamily}
            onChange={(event) => patch("fontFamily", event.target.value)}
          >
            {captionFonts.map((font) => (
              <option key={font}>{font}</option>
            ))}
          </select>
        </label>
        <label className="block text-sm">
          Size {style.fontSize}
          <input
            className="mt-1 w-full"
            type="range"
            min={32}
            max={120}
            value={style.fontSize}
            onChange={(event) => patch("fontSize", Number(event.target.value))}
          />
        </label>
        <label className="block text-sm">
          Vertical position {style.position}
          <input
            className="mt-1 w-full"
            type="range"
            min={10}
            max={90}
            value={style.position}
            onChange={(event) => patch("position", Number(event.target.value))}
          />
        </label>
        <label className="block text-sm">
          Stroke {style.strokeWidth}
          <input
            className="mt-1 w-full"
            type="range"
            min={0}
            max={12}
            value={style.strokeWidth}
            onChange={(event) => patch("strokeWidth", Number(event.target.value))}
          />
        </label>
        <div className="flex gap-4 text-sm">
          <label>
            Text
            <input
              className="mt-1 block h-10 w-16 bg-transparent"
              type="color"
              value={style.textColor}
              onChange={(event) => patch("textColor", event.target.value)}
            />
          </label>
          <label>
            Highlight
            <input
              className="mt-1 block h-10 w-16 bg-transparent"
              type="color"
              value={style.highlightColor}
              onChange={(event) => patch("highlightColor", event.target.value)}
            />
          </label>
          <label className="flex items-center gap-2">
            <input
              type="checkbox"
              checked={style.uppercase}
              onChange={(event) => patch("uppercase", event.target.checked)}
            />
            Uppercase
          </label>
        </div>
        <Button type="button" onClick={render} disabled={pending}>
          {pending ? "Rendering..." : "Render short"}
        </Button>
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        {outputUrl ? (
          <video className="w-full max-w-sm rounded-3xl bg-black" controls src={outputUrl} />
        ) : null}
      </div>
    </div>
  );
}
