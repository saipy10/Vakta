"use client";

import React from "react";
import { clsx } from "clsx";
import { getCharacter, type CharacterId, type CharacterMood } from "@/lib/characters";
import { KabirFace } from "./KabirSvg";
import { RituFace } from "./RituSvg";
import { VikramFace } from "./VikramSvg";
import { KavyaFace } from "./KavyaSvg";

interface CharacterAvatarProps {
  characterId: CharacterId;
  mood?: CharacterMood;
  mouthOpen?: number; // 0 to 1 real-time amplitude from TTS audio
  size?: "xs" | "sm" | "md" | "lg" | "xl" | "hero";
  className?: string;
  showHalo?: boolean;
  interactive?: boolean;
}

const SIZE_MAP = {
  xs: "h-9 w-9",
  sm: "h-16 w-16",
  md: "h-28 w-28",
  lg: "h-40 w-40 sm:h-48 sm:w-48",
  xl: "h-48 w-48 sm:h-56 sm:w-56",
  hero: "h-56 w-56 sm:h-68 sm:w-68",
};

export function CharacterAvatar({
  characterId,
  mood = "idle",
  mouthOpen = 0,
  size = "lg",
  className,
  showHalo = true,
  interactive = false,
}: CharacterAvatarProps) {
  const character = getCharacter(characterId);
  const isCompact = size === "xs" || size === "sm";

  return (
    <div
      className={clsx(
        "relative inline-flex items-center justify-center select-none shrink-0",
        SIZE_MAP[size],
        interactive && "transition-transform duration-200 hover:-translate-y-1",
        className
      )}
    >
      {/* Audio-reactive halo rings */}
      {showHalo && !isCompact && (
        <>
          <div
            className={clsx(
              "absolute inset-0 rounded-full border-[1.5px] transition-all duration-150",
              mood === "listening"
                ? "animate-ping opacity-35"
                : mood === "speaking"
                ? "opacity-45"
                : "opacity-0"
            )}
            style={{
              borderColor: character.accent,
              transform:
                mood === "speaking"
                  ? `scale(${1.04 + mouthOpen * 0.14})`
                  : "scale(1.06)",
            }}
          />
          <div
            className={clsx(
              "absolute inset-1 rounded-full transition-all duration-200",
              mood === "thinking" && "animate-pulse"
            )}
            style={{
              backgroundColor: character.backdrop,
              opacity:
                mood === "speaking" ? 0.4 + mouthOpen * 0.28 : mood === "idle" ? 0.3 : 0.45,
              transform:
                mood === "speaking" ? `scale(${1.02 + mouthOpen * 0.08})` : "scale(1.0)",
            }}
          />
        </>
      )}

      {/* Main Papercut Circular Frame */}
      <div
        className={clsx(
          "relative h-full w-full overflow-hidden rounded-full border-[#1E1B18]",
          size === "xs" ? "border-[1.5px]" : "border-[2.2px] shadow-[4px_4px_0px_#1E1B18]",
          mood === "idle" && !isCompact && "animate-[char-float_4.2s_ease-in-out_infinite]",
          mood === "happy" && !isCompact && "animate-[char-bounce_0.9s_ease-in-out_infinite]",
          mood === "listening" && !isCompact && "scale-[1.03] transition-transform duration-300"
        )}
        style={{ backgroundColor: character.backdrop }}
      >
        {character.id === "kabir" && (
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 200 200"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <g opacity="0.5">
                <circle cx="164" cy="40" r="24" fill="#E09F3E" />
                <path d="M 14 156 L 42 134 L 54 166 Z" fill="#D95D39" />
              </g>
            </svg>
            <KabirFace
              mood={mood}
              mouthOpen={mouthOpen}
              className="relative z-10 scale-[1.06] translate-y-[3%]"
            />
          </div>
        )}
        {character.id === "ritu" && (
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 200 200"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <g opacity="0.45">
                <circle cx="100" cy="100" r="82" fill="none" stroke="#3A7D5C" strokeWidth="2.5" strokeDasharray="6 6" />
                <ellipse cx="32" cy="48" rx="14" ry="7" transform="rotate(-35 32 48)" fill="#3A7D5C" />
                <ellipse cx="168" cy="54" rx="12" ry="6" transform="rotate(30 168 54)" fill="#3A7D5C" />
              </g>
            </svg>
            <RituFace
              mood={mood}
              mouthOpen={mouthOpen}
              className="relative z-10 scale-[1.04] translate-y-[2%]"
            />
          </div>
        )}
        {character.id === "vikram" && (
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 200 200"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <g opacity="0.4">
                <rect x="20" y="28" width="28" height="28" rx="4" fill="none" stroke="#3D5A80" strokeWidth="3" />
                <line x1="150" y1="24" x2="184" y2="58" stroke="#3D5A80" strokeWidth="2.5" />
                <line x1="158" y1="24" x2="184" y2="50" stroke="#3D5A80" strokeWidth="2.5" />
              </g>
            </svg>
            <VikramFace
              mood={mood}
              mouthOpen={mouthOpen}
              className="relative z-10 scale-[1.04] translate-y-[2%]"
            />
          </div>
        )}
        {character.id === "kavya" && (
          <div className="relative h-full w-full">
            <svg
              viewBox="0 0 200 200"
              className="pointer-events-none absolute inset-0 h-full w-full"
              aria-hidden="true"
            >
              <g opacity="0.65">
                <path d="M 38 38 L 41 48 L 51 51 L 41 54 L 38 64 L 35 54 L 25 51 L 35 48 Z" fill="#D95D39" />
                <circle cx="164" cy="44" r="7" fill="#3A7D5C" />
                <circle cx="152" cy="64" r="4" fill="#FAF6F0" />
              </g>
            </svg>
            <KavyaFace
              mood={mood}
              mouthOpen={mouthOpen}
              className="relative z-10 scale-[1.04] translate-y-[2%]"
            />
          </div>
        )}
      </div>

      {/* Tiny Thinking Dots Badge */}
      {mood === "thinking" && !isCompact && (
        <div className="absolute -right-1 top-1 flex items-center gap-1 rounded-full border-[1.5px] border-[#1E1B18] bg-white px-2.5 py-1.5 shadow-[2px_2px_0px_#1E1B18]">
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

      {/* Tiny Listening Mic Indicator */}
      {mood === "listening" && !isCompact && (
        <div
          className="absolute -bottom-1 right-2 flex h-7 w-7 items-center justify-center rounded-full border-[1.5px] border-[#1E1B18] shadow-[2px_2px_0px_#1E1B18]"
          style={{ backgroundColor: character.accent }}
        >
          <span className="h-2.5 w-2.5 rounded-full bg-white animate-pulse" />
        </div>
      )}
    </div>
  );
}
