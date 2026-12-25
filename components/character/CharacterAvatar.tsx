"use client";

import React, { useEffect, useState } from "react";
import { clsx } from "clsx";
import { getCharacter, type CharacterId, type CharacterMood } from "@/lib/characters";

interface CharacterAvatarProps {
  characterId: CharacterId;
  mood?: CharacterMood;
  mouthOpen?: number; // 0 to 1 real-time amplitude from TTS audio
  size?: "xs" | "sm" | "md" | "lg" | "xl";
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
};

function Mouth({
  open,
  mood,
  accent,
  hasBeard,
}: {
  open: number;
  mood: CharacterMood;
  accent: string;
  hasBeard?: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, open));
  const isSpeaking = mood === "speaking" || clamped > 0.06;

  if (isSpeaking) {
    const h = 4 + clamped * 16;
    const w = 22 + clamped * 8;
    const rx = Math.min(w / 2, h / 2 + 2);
    return (
      <g>
        <rect
          x={100 - w / 2}
          y={122 - h * 0.25}
          width={w}
          height={h}
          rx={rx}
          fill="#2B1E19"
          stroke="#1E1B18"
          strokeWidth="2.5"
        />
        {h > 9 && (
          <path
            d={`M ${100 - w * 0.3} ${122 + h * 0.4} Q 100 ${122 + h * 0.72} ${100 + w * 0.3} ${122 + h * 0.4}`}
            fill={accent}
            opacity={0.75}
          />
        )}
        {h > 10 && (
          <rect
            x={100 - w * 0.28}
            y={122 - h * 0.25 + 1.5}
            width={w * 0.56}
            height={3.2}
            rx={1.5}
            fill="#FAF6F0"
          />
        )}
      </g>
    );
  }

  if (mood === "happy") {
    return (
      <path
        d="M 85 122 Q 100 137 115 122"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="3.2"
        strokeLinecap="round"
      />
    );
  }

  if (mood === "thinking") {
    return (
      <path
        d="M 91 126 Q 100 123 109 125"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="3"
        strokeLinecap="round"
      />
    );
  }

  if (mood === "listening") {
    return (
      <path
        d="M 90 124 Q 100 130 110 124"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    );
  }

  if (mood === "coaching") {
    return (
      <path
        d="M 87 123 Q 100 133 113 122"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="3.1"
        strokeLinecap="round"
      />
    );
  }

  // Idle warm subtle smile
  return (
    <path
      d={hasBeard ? "M 89 123 Q 100 130 111 123" : "M 88 123 Q 100 131 112 123"}
      fill="none"
      stroke="#1E1B18"
      strokeWidth="3"
      strokeLinecap="round"
    />
  );
}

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
  const [blinking, setBlinking] = useState(false);

  // Natural blinking rhythm
  useEffect(() => {
    let blinkTimeout: number | undefined;
    let loopTimeout: number | undefined;

    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 3200;
      loopTimeout = window.setTimeout(() => {
        setBlinking(true);
        blinkTimeout = window.setTimeout(() => {
          setBlinking(false);
          scheduleBlink();
        }, 140);
      }, delay);
    };

    scheduleBlink();
    return () => {
      if (blinkTimeout) clearTimeout(blinkTimeout);
      if (loopTimeout) clearTimeout(loopTimeout);
    };
  }, []);

  const eyeShiftX = mood === "thinking" ? 3 : 0;
  const eyeShiftY = mood === "thinking" ? -3.5 : mood === "listening" ? 0.5 : 0;
  const browLift =
    mood === "happy" || mood === "speaking"
      ? -2.5
      : mood === "listening"
      ? -3
      : mood === "thinking"
      ? -1.5
      : 0;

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
        <svg
          viewBox="0 0 200 200"
          className="h-full w-full"
          role="img"
          aria-label={`${character.name} - ${character.role}`}
        >
          {/* Decorative geometric papercut accents inside frame */}
          {character.id === "kabir" && (
            <g opacity="0.55">
              <circle cx="164" cy="40" r="22" fill="#E09F3E" />
              <path d="M 16 150 L 42 132 L 52 162 Z" fill="#D95D39" />
            </g>
          )}
          {character.id === "ritu" && (
            <g opacity="0.5">
              <circle cx="100" cy="100" r="76" fill="none" stroke="#3A7D5C" strokeWidth="2.5" strokeDasharray="6 6" />
              <ellipse cx="36" cy="48" rx="14" ry="7" transform="rotate(-35 36 48)" fill="#3A7D5C" />
              <ellipse cx="166" cy="54" rx="12" ry="6" transform="rotate(30 166 54)" fill="#3A7D5C" />
            </g>
          )}
          {character.id === "vikram" && (
            <g opacity="0.4">
              <rect x="20" y="28" width="28" height="28" rx="4" fill="none" stroke="#3D5A80" strokeWidth="3" />
              <line x1="150" y1="24" x2="184" y2="58" stroke="#3D5A80" strokeWidth="2.5" />
              <line x1="158" y1="24" x2="184" y2="50" stroke="#3D5A80" strokeWidth="2.5" />
            </g>
          )}
          {character.id === "kavya" && (
            <g opacity="0.7">
              <path d="M 38 38 L 41 48 L 51 51 L 41 54 L 38 64 L 35 54 L 25 51 L 35 48 Z" fill="#D95D39" />
              <circle cx="164" cy="44" r="7" fill="#3A7D5C" />
              <circle cx="152" cy="64" r="4" fill="#FAF6F0" />
            </g>
          )}

          {/* Shoulders / Outfit per character */}
          <g className={mood === "speaking" ? "transition-transform duration-100" : ""}>
            {character.id === "kabir" && (
              <g>
                {/* Terracotta stage blazer + warm scarf */}
                <path
                  d="M 28 205 C 32 152, 62 142, 100 142 C 138 142, 168 152, 172 205 Z"
                  fill="#D95D39"
                  stroke="#1E1B18"
                  strokeWidth="3"
                />
                <path
                  d="M 78 144 L 100 176 L 122 144 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
                {/* Mustard scarf drape */}
                <path
                  d="M 62 146 Q 100 168 138 146 L 146 164 Q 100 188 54 164 Z"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              </g>
            )}
            {character.id === "ritu" && (
              <g>
                {/* Calm sage cardigan */}
                <path
                  d="M 28 205 C 34 152, 64 143, 100 143 C 136 143, 166 152, 172 205 Z"
                  fill="#3A7D5C"
                  stroke="#1E1B18"
                  strokeWidth="3"
                />
                <path
                  d="M 80 144 Q 100 170 120 144 L 116 205 L 84 205 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
                {/* Tiny leaf brooch */}
                <ellipse cx="132" cy="170" rx="7" ry="4" transform="rotate(-30 132 170)" fill="#E09F3E" stroke="#1E1B18" strokeWidth="1.8" />
              </g>
            )}
            {character.id === "vikram" && (
              <g>
                {/* Sharp slate executive blazer + turtleneck */}
                <path
                  d="M 26 205 C 32 152, 62 142, 100 142 C 138 142, 168 152, 174 205 Z"
                  fill="#3D5A80"
                  stroke="#1E1B18"
                  strokeWidth="3"
                />
                <rect x="82" y="138" width="36" height="67" rx="8" fill="#1E1B18" />
                <path d="M 66 148 L 82 192 L 60 184 Z" fill="#263B57" stroke="#1E1B18" strokeWidth="2.2" />
                <path d="M 134 148 L 118 192 L 140 184 Z" fill="#263B57" stroke="#1E1B18" strokeWidth="2.2" />
              </g>
            )}
            {character.id === "kavya" && (
              <g>
                {/* Vibrant mustard sweater */}
                <path
                  d="M 30 205 C 36 154, 66 144, 100 144 C 134 144, 164 154, 170 205 Z"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="3"
                />
                {/* Cream collar */}
                <path
                  d="M 76 144 Q 100 162 124 144"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.8"
                />
                {/* Headphones resting around neck */}
                <path
                  d="M 68 154 Q 100 176 132 154"
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth="5.5"
                  strokeLinecap="round"
                />
                <rect x="59" y="150" width="16" height="22" rx="7" fill="#D95D39" stroke="#1E1B18" strokeWidth="2.5" />
                <rect x="125" y="150" width="16" height="22" rx="7" fill="#D95D39" stroke="#1E1B18" strokeWidth="2.5" />
              </g>
            )}
          </g>

          {/* Neck */}
          <rect
            x="87"
            y="128"
            width="26"
            height="24"
            rx="10"
            fill={
              character.id === "kabir"
                ? "#D69E72"
                : character.id === "ritu"
                ? "#E0AC83"
                : character.id === "vikram"
                ? "#CFA07B"
                : "#E5B38B"
            }
            stroke="#1E1B18"
            strokeWidth="2.6"
          />

          {/* Head Group (slight bob when speaking/thinking) */}
          <g
            style={{
              transformOrigin: "100px 104px",
              transform:
                mood === "speaking"
                  ? `translateY(${-mouthOpen * 2.5}px) rotate(${(mouthOpen - 0.3) * 1.4}deg)`
                  : mood === "thinking"
                  ? "rotate(-3.5deg)"
                  : mood === "listening"
                  ? "rotate(3deg)"
                  : undefined,
              transition: "transform 120ms ease-out",
            }}
          >
            {/* Back Hair for Ritu & Kavya */}
            {character.id === "ritu" && (
              <g>
                <circle cx="62" cy="112" r="24" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.6" />
                <circle cx="138" cy="112" r="24" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.6" />
                {/* Bun accent */}
                <circle cx="100" cy="40" r="19" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.6" />
              </g>
            )}
            {character.id === "kavya" && (
              <g>
                <path
                  d="M 52 92 C 44 134, 62 146, 76 140 L 124 140 C 138 146, 156 134, 148 92 Z"
                  fill="#231D1A"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                {/* Playful hoop earrings */}
                <circle cx="57" cy="112" r="7" fill="none" stroke="#E09F3E" strokeWidth="3" />
                <circle cx="143" cy="112" r="7" fill="none" stroke="#E09F3E" strokeWidth="3" />
              </g>
            )}

            {/* Ears */}
            <circle
              cx="58"
              cy="99"
              r="9.5"
              fill={
                character.id === "kabir"
                  ? "#D69E72"
                  : character.id === "ritu"
                  ? "#E0AC83"
                  : character.id === "vikram"
                  ? "#CFA07B"
                  : "#E5B38B"
              }
              stroke="#1E1B18"
              strokeWidth="2.6"
            />
            <circle
              cx="142"
              cy="99"
              r="9.5"
              fill={
                character.id === "kabir"
                  ? "#D69E72"
                  : character.id === "ritu"
                  ? "#E0AC83"
                  : character.id === "vikram"
                  ? "#CFA07B"
                  : "#E5B38B"
              }
              stroke="#1E1B18"
              strokeWidth="2.6"
            />

            {/* Face Shape */}
            <rect
              x="60"
              y="52"
              width="80"
              height="90"
              rx={character.id === "vikram" ? "30" : "38"}
              fill={
                character.id === "kabir"
                  ? "#DEAA7E"
                  : character.id === "ritu"
                  ? "#E8B790"
                  : character.id === "vikram"
                  ? "#D9AB86"
                  : "#ECC09A"
              }
              stroke="#1E1B18"
              strokeWidth="3"
            />

            {/* Subtle warm blush cheeks */}
            <ellipse cx="74" cy="111" rx="7" ry="4" fill="#D95D39" opacity="0.22" />
            <ellipse cx="126" cy="111" rx="7" ry="4" fill="#D95D39" opacity="0.22" />

            {/* Subtle Kabir beard shadow */}
            {character.id === "kabir" && (
              <path
                d="M 65 112 C 67 137, 84 143, 100 143 C 116 143, 133 137, 135 112 C 127 128, 114 134, 100 134 C 86 134, 73 128, 65 112 Z"
                fill="#2B211C"
                opacity="0.26"
              />
            )}

            {/* Hair Top per character */}
            {character.id === "kabir" && (
              <path
                d="M 57 86 C 55 48, 80 38, 106 42 C 126 44, 144 58, 143 86 C 134 68, 120 62, 106 66 C 92 60, 74 63, 57 86 Z"
                fill="#261E1A"
                stroke="#1E1B18"
                strokeWidth="2.8"
                strokeLinejoin="round"
              />
            )}
            {character.id === "ritu" && (
              <path
                d="M 58 84 C 60 52, 82 46, 100 46 C 120 46, 140 52, 142 84 C 126 66, 112 63, 100 68 C 88 63, 72 66, 58 84 Z"
                fill="#2A211C"
                stroke="#1E1B18"
                strokeWidth="2.6"
              />
            )}
            {character.id === "vikram" && (
              <path
                d="M 58 82 C 58 48, 82 40, 112 42 C 136 44, 142 60, 142 82 C 130 62, 108 58, 84 61 C 71 63, 63 71, 58 82 Z"
                fill="#2B2E34"
                stroke="#1E1B18"
                strokeWidth="2.6"
              />
            )}
            {character.id === "kavya" && (
              <path
                d="M 56 88 C 56 44, 86 36, 114 40 C 136 44, 145 60, 144 88 C 133 66, 116 61, 100 67 C 84 57, 68 62, 56 88 Z"
                fill="#231D1A"
                stroke="#1E1B18"
                strokeWidth="2.6"
              />
            )}

            {/* Eyebrows */}
            <g
              style={{
                transform: `translateY(${browLift}px)`,
                transition: "transform 180ms ease",
              }}
            >
              <path
                d={
                  character.id === "kabir"
                    ? "M 72 80 Q 82 74 91 79"
                    : mood === "thinking"
                    ? "M 73 82 Q 82 76 90 80"
                    : "M 74 82 Q 82 78 90 82"
                }
                fill="none"
                stroke="#1E1B18"
                strokeWidth={character.id === "kabir" ? "4.2" : "3"}
                strokeLinecap="round"
              />
              <path
                d={
                  character.id === "kabir"
                    ? "M 109 79 Q 118 74 128 80"
                    : mood === "thinking"
                    ? "M 110 80 Q 118 73 127 78"
                    : "M 110 82 Q 118 78 126 82"
                }
                fill="none"
                stroke="#1E1B18"
                strokeWidth={character.id === "kabir" ? "4.2" : "3"}
                strokeLinecap="round"
              />
            </g>

            {/* Eyes */}
            {blinking ? (
              <g stroke="#1E1B18" strokeWidth="3.2" strokeLinecap="round" fill="none">
                <path d="M 75 95 Q 82 99 89 95" />
                <path d="M 111 95 Q 118 99 125 95" />
              </g>
            ) : (
              <g
                style={{
                  transform: `translate(${eyeShiftX}px, ${eyeShiftY}px)`,
                  transition: "transform 220ms ease",
                }}
              >
                <ellipse cx="82" cy="94" rx="5.2" ry="6" fill="#1E1B18" />
                <circle cx="80.2" cy="91.8" r="1.9" fill="#FAF6F0" />
                <ellipse cx="118" cy="94" rx="5.2" ry="6" fill="#1E1B18" />
                <circle cx="116.2" cy="91.8" r="1.9" fill="#FAF6F0" />
              </g>
            )}

            {/* Glasses for Ritu (round) & Vikram (sleek rect) */}
            {character.id === "ritu" && (
              <g fill="none" stroke="#1E1B18" strokeWidth="2.6">
                <circle cx="82" cy="94" r="13.5" fill="rgba(255,255,255,0.16)" />
                <circle cx="118" cy="94" r="13.5" fill="rgba(255,255,255,0.16)" />
                <line x1="95.5" y1="94" x2="104.5" y2="94" />
                <line x1="60" y1="92" x2="68.5" y2="93" />
                <line x1="131.5" y1="93" x2="140" y2="92" />
              </g>
            )}
            {character.id === "vikram" && (
              <g fill="none" stroke="#1E1B18" strokeWidth="2.8">
                <rect x="68" y="84" width="27" height="19" rx="5" fill="rgba(255,255,255,0.14)" />
                <rect x="105" y="84" width="27" height="19" rx="5" fill="rgba(255,255,255,0.14)" />
                <line x1="95" y1="92" x2="105" y2="92" />
              </g>
            )}

            {/* Tiny bindi for Ritu */}
            {character.id === "ritu" && (
              <circle cx="100" cy="79" r="2.2" fill="#D95D39" />
            )}

            {/* Nose */}
            <path
              d="M 100 96 L 97 109 Q 100 112 103 109"
              fill="none"
              stroke="#1E1B18"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Real-time Lip-Synced Mouth */}
            <Mouth
              open={mouthOpen}
              mood={mood}
              accent={character.accent}
              hasBeard={character.id === "kabir"}
            />
          </g>
        </svg>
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
