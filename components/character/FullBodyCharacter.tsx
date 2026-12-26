"use client";

import React, { useState } from "react";
import { clsx } from "clsx";
import {
  getCharacter,
  type CharacterId,
  type CharacterMood,
} from "@/lib/characters";
import { KabirFullBody } from "./KabirSvg";
import { RituFullBody } from "./RituSvg";
import { VikramFullBody } from "./VikramSvg";
import { KavyaFullBody } from "./KavyaSvg";

interface FullBodyCharacterProps {
  characterId: CharacterId;
  mood?: CharacterMood;
  mouthOpen?: number; // 0 to 1 real-time TTS amplitude
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_CLASSES = {
  sm: "h-56 w-40 sm:h-64 sm:w-44",
  md: "h-64 w-48 sm:h-80 sm:w-56",
  lg: "h-72 w-52 sm:h-[380px] sm:w-[270px] lg:h-[420px] lg:w-[295px]",
};

export function FullBodyCharacter({
  characterId,
  mood = "idle",
  mouthOpen = 0,
  size = "lg",
  className,
}: FullBodyCharacterProps) {
  const character = getCharacter(characterId);
  const [waving, setWaving] = useState(false);

  // Brief playful reaction on character tap
  const triggerWave = () => {
    if (waving) return;
    setWaving(true);
    window.setTimeout(() => setWaving(false), 1200);
  };

  const clampedMouth = Math.max(0, Math.min(1, mouthOpen));

  return (
    <div
      onClick={triggerWave}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerWave();
        }
      }}
      aria-label={`${character.name}, tap to wave`}
      title={`Tap ${character.name} to wave`}
      className={clsx(
        "relative flex items-end justify-center select-none cursor-pointer group shrink-0 animate-[fb-enter_520ms_cubic-bezier(0.22,1,0.36,1)]",
        SIZE_CLASSES[size],
        className
      )}
    >
      {/* Ambient Stage Backdrop Glow */}
      <div
        className="pointer-events-none absolute inset-x-4 bottom-6 top-6 rounded-full blur-2xl transition-all duration-300 opacity-35 dark:opacity-50"
        style={{
          background: `radial-gradient(circle at 50% 45%, ${character.accent} 0%, transparent 72%)`,
          transform:
            mood === "speaking"
              ? `scale(${1.02 + clampedMouth * 0.16})`
              : mood === "listening"
              ? "scale(1.08)"
              : "scale(1)",
        }}
      />

      {/* Subtle circular ripples behind upper body when speaking */}
      {mood === "speaking" && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-[12%] h-[60%] flex items-center justify-center"
          style={{
            opacity: 0.72 + clampedMouth * 0.28,
            transform: `scale(${1 + clampedMouth * 0.04})`,
            transition: "transform 140ms ease-out, opacity 140ms ease-out",
          }}
        >
          {["0ms", "-800ms", "-1600ms"].map((delay) => (
            <span
              key={delay}
              className="fb-circle-ripple absolute w-[74%] aspect-square rounded-full border"
              style={{
                borderColor: character.accent,
                animationDelay: delay,
              }}
            />
          ))}
        </div>
      )}

      {/* Audio-reactive floor ring when listening */}
      {mood === "listening" && (
        <div
          className="pointer-events-none absolute bottom-3 h-7 w-4/5 rounded-full border-2 animate-ping transition-all duration-150"
          style={{
            borderColor: character.accent,
            opacity: 0.4,
          }}
        />
      )}

      {/* Full-Body Illustrated SVG Rig */}
      {characterId === "kabir" && (
        <KabirFullBody mood={mood} mouthOpen={clampedMouth} excited={waving} />
      )}
      {characterId === "ritu" && (
        <RituFullBody mood={mood} mouthOpen={clampedMouth} excited={waving} />
      )}
      {characterId === "vikram" && (
        <VikramFullBody mood={mood} mouthOpen={clampedMouth} excited={waving} />
      )}
      {characterId === "kavya" && (
        <KavyaFullBody mood={mood} mouthOpen={clampedMouth} excited={waving} />
      )}

      {/* Tiny Floating Mood Badge */}
      {mood === "thinking" && (
        <div className="absolute right-3 top-4 flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-2.5 py-1.5 shadow-[2px_2px_0px_var(--shadow-hard)]">
          <span
            className="h-1.5 w-1.5 rounded-full animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "0ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "120ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "240ms" }}
          />
        </div>
      )}

      {mood === "listening" && (
        <div
          className="absolute right-4 top-8 flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#1E1B18] shadow-[2px_2px_0px_#1E1B18]"
          style={{ backgroundColor: character.accent }}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
        </div>
      )}
    </div>
  );
}
