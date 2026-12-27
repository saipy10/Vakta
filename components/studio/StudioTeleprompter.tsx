"use client";

import React from "react";
import { clsx } from "clsx";
import { ChevronLeft, ChevronRight, AlignLeft, List, EyeOff } from "lucide-react";
import type { StudioScriptLine } from "@/lib/types";

export type TeleprompterMode = "off" | "cues" | "script";

interface StudioTeleprompterProps {
  mode: TeleprompterMode;
  onModeChange: (next: TeleprompterMode) => void;
  lines: StudioScriptLine[];
  outlinePoints: string[];
  activeIndex: number;
  onIndexChange: (next: number) => void;
  topOffsetPx?: number;
}

const BEAT_COLOR: Record<string, string> = {
  hook: "bg-[#D95D39] text-white",
  context: "bg-[#3D5A80] text-white",
  point: "bg-[#E09F3E] text-[#1E1B18]",
  example: "bg-[#3A7D5C] text-white",
  close: "bg-[#1E1B18] text-white",
};

export function StudioTeleprompter({
  mode,
  onModeChange,
  lines,
  outlinePoints,
  activeIndex,
  onIndexChange,
  topOffsetPx = 68,
}: StudioTeleprompterProps) {
  const hasLines = lines.length > 0;
  const hasCues = outlinePoints.length > 0 || hasLines;
  const safeIndex = Math.max(0, Math.min(Math.max(0, lines.length - 1), activeIndex));
  const currentLine = lines[safeIndex];

  if (mode === "off") return null;

  return (
    <div
      style={{ top: `${topOffsetPx}px` }}
      className="pointer-events-auto absolute inset-x-4 sm:inset-x-6 z-10 flex flex-col items-center"
    >
      <div className="w-full max-w-md rounded-2xl border border-white/25 bg-[#12100E]/75 px-3.5 py-2.5 text-white shadow-xl backdrop-blur-md">
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <div className="flex items-center gap-1">
            {currentLine?.beat && mode === "script" && (
              <span
                className={clsx(
                  "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider",
                  BEAT_COLOR[currentLine.beat] ?? "bg-white/20 text-white"
                )}
              >
                {currentLine.beat}
              </span>
            )}
            {mode === "script" && hasLines && (
              <span className="font-mono-num text-[10px] text-white/75">
                {safeIndex + 1}/{lines.length}
                {currentLine?.estimatedSeconds ? ` · ~${currentLine.estimatedSeconds}s` : ""}
              </span>
            )}
            {mode === "cues" && (
              <span className="text-[10px] font-bold uppercase tracking-wider text-white/80">
                3-Word Cues
              </span>
            )}
          </div>

          <div className="flex items-center gap-1">
            <button
              type="button"
              title="3-Word Cues"
              onClick={() => onModeChange("cues")}
              className={clsx(
                "rounded-md p-1 transition-colors cursor-pointer",
                mode === "cues" ? "bg-white/25 text-white" : "text-white/60 hover:text-white"
              )}
            >
              <List className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Beat Script"
              onClick={() => onModeChange("script")}
              className={clsx(
                "rounded-md p-1 transition-colors cursor-pointer",
                mode === "script" ? "bg-white/25 text-white" : "text-white/60 hover:text-white"
              )}
            >
              <AlignLeft className="h-3 w-3" />
            </button>
            <button
              type="button"
              title="Hide Teleprompter"
              onClick={() => onModeChange("off")}
              className="rounded-md p-1 text-white/60 hover:text-white cursor-pointer"
            >
              <EyeOff className="h-3 w-3" />
            </button>
          </div>
        </div>

        {mode === "cues" ? (
          hasCues ? (
            <div className="flex flex-wrap gap-1.5">
              {(outlinePoints.length > 0
                ? outlinePoints
                : lines.map((l) => l.cue || l.text.split(/\s+/).slice(0, 3).join(" "))
              ).map((cue, idx) => (
                <span
                  key={`${cue}-${idx}`}
                  className="inline-flex items-center gap-1 rounded-full border border-white/25 bg-white/10 px-2.5 py-0.5 text-[11px] font-semibold text-white"
                >
                  <span className="font-mono-num text-[#E09F3E]">{idx + 1}.</span>
                  <span>{cue}</span>
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-white/70">
              Run Cowork Prep or select a topic to load live cue bullets.
            </p>
          )
        ) : hasLines && currentLine ? (
          <div className="space-y-2">
            <p className="text-xs sm:text-sm font-medium leading-snug text-white">
              {currentLine.text}
            </p>
            <div className="flex items-center justify-between gap-2">
              <button
                type="button"
                disabled={safeIndex <= 0}
                onClick={() => onIndexChange(Math.max(0, safeIndex - 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-35 cursor-pointer"
              >
                <ChevronLeft className="h-3 w-3" />
                Prev
              </button>
              <div className="flex items-center gap-1">
                {lines.map((l, i) => (
                  <button
                    key={l.id}
                    type="button"
                    aria-label={`Beat ${i + 1}`}
                    onClick={() => onIndexChange(i)}
                    className={clsx(
                      "h-1.5 rounded-full transition-all cursor-pointer",
                      i === safeIndex ? "w-4 bg-[#D95D39]" : "w-1.5 bg-white/35"
                    )}
                  />
                ))}
              </div>
              <button
                type="button"
                disabled={safeIndex >= lines.length - 1}
                onClick={() => onIndexChange(Math.min(lines.length - 1, safeIndex + 1))}
                className="inline-flex items-center gap-1 rounded-lg border border-white/20 bg-white/10 px-2 py-1 text-[10px] font-bold text-white disabled:opacity-35 cursor-pointer"
              >
                Next
                <ChevronRight className="h-3 w-3" />
              </button>
            </div>
          </div>
        ) : (
          <p className="text-[11px] text-white/70">
            No script loaded yet. Open the Cowork tab to plan &amp; draft lines.
          </p>
        )}
      </div>
    </div>
  );
}
