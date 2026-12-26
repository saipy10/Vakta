"use client";

import React, { useEffect, useRef, useState } from "react";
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
  const [reacting, setReacting] = useState(false);
  const reactionTimeout = useRef(0);

  useEffect(() => () => window.clearTimeout(reactionTimeout.current), []);

  const triggerReaction = () => {
    if (reacting) return;
    setReacting(true);
    reactionTimeout.current = window.setTimeout(() => setReacting(false), 1200);
  };

  const clampedMouth = Math.max(0, Math.min(1, mouthOpen));

  return (
    <div
      onClick={triggerReaction}
      role="button"
      tabIndex={0}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          triggerReaction();
        }
      }}
      aria-label={`See ${character.name}'s reaction`}
      title={`See ${character.name}'s reaction`}
      className={clsx(
        "relative flex items-end justify-center select-none cursor-pointer group shrink-0 motion-safe:animate-[fb-enter_520ms_cubic-bezier(0.22,1,0.36,1)]",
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

      {/* Audio-reactive floor ring when listening or speaking */}
      {(mood === "listening" || mood === "speaking") && (
        <div
          className={clsx(
            "pointer-events-none absolute bottom-3 h-7 w-4/5 rounded-full border-2 transition-all duration-150",
            mood === "listening" && "motion-safe:animate-ping"
          )}
          style={{
            borderColor: character.accent,
            opacity: mood === "listening" ? 0.4 : 0.35 + clampedMouth * 0.45,
            transform:
              mood === "speaking"
                ? `scale(${0.96 + clampedMouth * 0.18})`
                : "scale(1)",
          }}
        />
      )}

      {characterId === "kabir" && (
        <KabirFullBody mood={mood} mouthOpen={clampedMouth} excited={reacting} />
      )}
      {characterId === "ritu" && (
        <RituFullBody mood={mood} mouthOpen={clampedMouth} excited={reacting} />
      )}
      {characterId === "vikram" && (
        <VikramFullBody mood={mood} mouthOpen={clampedMouth} excited={reacting} />
      )}
      {characterId === "kavya" && (
        <KavyaFullBody mood={mood} mouthOpen={clampedMouth} excited={reacting} />
      )}

      {/* Tiny Floating Mood Badge */}
      {mood === "thinking" && (
        <div className="absolute right-3 top-4 flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-2.5 py-1.5 shadow-[2px_2px_0px_var(--shadow-hard)]">
          <span
            className="h-1.5 w-1.5 rounded-full motion-safe:animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "0ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full motion-safe:animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "120ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full motion-safe:animate-bounce"
            style={{ backgroundColor: character.accent, animationDelay: "240ms" }}
          />
        </div>
      )}

      {mood === "listening" && (
        <div
          className="absolute right-4 top-8 flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#1E1B18] shadow-[2px_2px_0px_#1E1B18]"
          style={{ backgroundColor: character.accent }}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-white motion-safe:animate-pulse" />
        </div>
      )}
    </div>
  );
}
