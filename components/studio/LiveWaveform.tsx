"use client";

import React from "react";

interface LiveWaveformProps {
  rms: number;
  pitchHz: number;
  isRecording: boolean;
}

export function LiveWaveform({ rms, pitchHz, isRecording }: LiveWaveformProps) {
  const level = Math.min(100, Math.round(rms * 420));
  const bars = [0.45, 0.7, 0.9, 1.0, 0.85, 0.65, 0.5, 0.8, 0.95, 0.6, 0.75, 0.4];

  return (
    <div className="flex items-center gap-3 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3.5 py-2">
      <div className="flex items-end gap-1 h-6">
        {bars.map((mult, idx) => {
          const heightPct = isRecording
            ? Math.max(15, Math.min(100, Math.round(level * mult)))
            : 18;
          return (
            <div
              key={idx}
              className="w-1.5 rounded-full transition-all duration-75"
              style={{
                height: `${heightPct}%`,
                backgroundColor:
                  level > 65 ? "#D95D39" : level > 25 ? "#3A7D5C" : "var(--ink-muted)",
              }}
            />
          );
        })}
      </div>
      <div className="text-xs font-mono-num text-[var(--ink-body)]">
        {isRecording ? (
          <span>
            VOL {level}% · {pitchHz > 0 ? `${pitchHz} Hz` : "Pause"}
          </span>
        ) : (
          <span>Mic ready</span>
        )}
      </div>
    </div>
  );
}
