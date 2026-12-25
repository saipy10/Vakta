"use client";

import React, { useEffect, useState } from "react";
import { clsx } from "clsx";
import {
  getCharacter,
  type CharacterId,
  type CharacterMood,
} from "@/lib/characters";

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

function skinTone(id: CharacterId): string {
  switch (id) {
    case "kabir":
      return "#DEAA7E";
    case "ritu":
      return "#E8B790";
    case "vikram":
      return "#D9AB86";
    case "kavya":
      return "#ECC09A";
  }
}

function skinShade(id: CharacterId): string {
  switch (id) {
    case "kabir":
      return "#CD9669";
    case "ritu":
      return "#D9A47C";
    case "vikram":
      return "#C89872";
    case "kavya":
      return "#DEB088";
  }
}

function sleeveColor(id: CharacterId): string {
  switch (id) {
    case "kabir":
      return "#D95D39";
    case "ritu":
      return "#3A7D5C";
    case "vikram":
      return "#3D5A80";
    case "kavya":
      return "#E09F3E";
  }
}

function Mouth({
  open,
  mood,
  accent,
}: {
  open: number;
  mood: CharacterMood;
  accent: string;
}) {
  const clamped = Math.max(0, Math.min(1, open));
  const isSpeaking = mood === "speaking" || clamped > 0.06;

  if (isSpeaking) {
    const h = 4 + clamped * 15;
    const w = 18 + clamped * 8;
    const rx = Math.min(w / 2, h / 2 + 2);
    return (
      <g>
        <rect
          x={130 - w / 2}
          y={104 - h * 0.25}
          width={w}
          height={h}
          rx={rx}
          fill="#2B1E19"
          stroke="#1E1B18"
          strokeWidth="2.4"
        />
        {h > 8 && (
          <path
            d={`M ${130 - w * 0.3} ${104 + h * 0.42} Q 130 ${104 + h * 0.72} ${130 + w * 0.3} ${104 + h * 0.42}`}
            fill={accent}
            opacity={0.78}
          />
        )}
        {h > 9 && (
          <rect
            x={130 - w * 0.28}
            y={104 - h * 0.25 + 1.5}
            width={w * 0.56}
            height={2.8}
            rx={1.4}
            fill="#FAF6F0"
          />
        )}
      </g>
    );
  }

  if (mood === "happy") {
    return (
      <path
        d="M 117 104 Q 130 118 143 104"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="3"
        strokeLinecap="round"
      />
    );
  }
  if (mood === "thinking") {
    return (
      <path
        d="M 122 108 Q 130 105 138 107"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="2.8"
        strokeLinecap="round"
      />
    );
  }
  if (mood === "listening") {
    return (
      <path
        d="M 121 106 Q 130 112 139 106"
        fill="none"
        stroke="#1E1B18"
        strokeWidth="2.7"
        strokeLinecap="round"
      />
    );
  }
  return (
    <path
      d="M 119 105 Q 130 113 141 105"
      fill="none"
      stroke="#1E1B18"
      strokeWidth="2.8"
      strokeLinecap="round"
    />
  );
}

export function FullBodyCharacter({
  characterId,
  mood = "idle",
  mouthOpen = 0,
  size = "lg",
  className,
}: FullBodyCharacterProps) {
  const character = getCharacter(characterId);
  const [blinking, setBlinking] = useState(false);
  const [waving, setWaving] = useState(false);

  // Natural blinking loop
  useEffect(() => {
    let blinkTimeout: number | undefined;
    let loopTimeout: number | undefined;
    const schedule = () => {
      loopTimeout = window.setTimeout(() => {
        setBlinking(true);
        blinkTimeout = window.setTimeout(() => {
          setBlinking(false);
          schedule();
        }, 145);
      }, 2400 + Math.random() * 3000);
    };
    schedule();
    return () => {
      if (blinkTimeout) clearTimeout(blinkTimeout);
      if (loopTimeout) clearTimeout(loopTimeout);
    };
  }, []);

  // Brief playful wave on character tap
  const triggerWave = () => {
    if (waving) return;
    setWaving(true);
    window.setTimeout(() => setWaving(false), 1200);
  };

  const skin = skinTone(characterId);
  const shade = skinShade(characterId);
  const sleeve = sleeveColor(characterId);
  const clampedMouth = Math.max(0, Math.min(1, mouthOpen));

  // Dynamic arm rotations per mood + live voice energy
  const leftArmTransform = waving
    ? "rotate(14deg)"
    : mood === "speaking"
    ? `rotate(${16 + clampedMouth * 26}deg)`
    : mood === "happy"
    ? "rotate(138deg)"
    : mood === "listening"
    ? "rotate(14deg)"
    : mood === "coaching"
    ? "rotate(18deg)"
    : mood === "thinking"
    ? "rotate(10deg)"
    : undefined;

  const rightArmTransform = waving
    ? undefined // CSS wave animation kicks in
    : mood === "speaking"
    ? `rotate(${-24 - clampedMouth * 44}deg)`
    : mood === "happy"
    ? "rotate(-138deg)"
    : mood === "thinking"
    ? "rotate(-118deg)"
    : mood === "coaching"
    ? "rotate(-62deg)"
    : mood === "listening"
    ? "rotate(-26deg)"
    : undefined;

  const eyeShiftX = mood === "thinking" ? 3 : mood === "coaching" ? 2 : 0;
  const eyeShiftY = mood === "thinking" ? -3.5 : 0;
  const browLift =
    waving || mood === "happy"
      ? -3
      : mood === "speaking"
      ? -1.8 - clampedMouth * 2.5
      : mood === "listening"
      ? -2.5
      : 0;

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
      {/* Ambient Stage Backdrop Glow (extra crisp in Dark mode!) */}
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
            mood === "listening" && "animate-ping"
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

      {/* Full-Body Illustrated SVG Rig */}
      <svg
        viewBox="0 0 260 390"
        className="relative h-full w-full overflow-visible"
      >
        {/* Dynamic spotlight beam behind character */}
        <ellipse
          cx="130"
          cy="180"
          rx="96"
          ry="136"
          fill={character.backdrop}
          opacity="0.34"
          className="dark:opacity-20 animate-[fb-spotlight_4.5s_ease-in-out_infinite]"
        />

        {/* Floating decorative shapes tied to personality & mood */}
        <g>
          {mood === "happy" ? (
            <>
              <path
                d="M 48 92 L 52 102 L 62 106 L 52 110 L 48 120 L 44 110 L 34 106 L 44 102 Z"
                fill="#E09F3E"
                stroke="#1E1B18"
                strokeWidth="1.5"
                className="animate-[fb-orbit_1.4s_ease-in-out_infinite]"
              />
              <path
                d="M 212 80 L 215 88 L 223 91 L 215 94 L 212 102 L 209 94 L 201 91 L 209 88 Z"
                fill={character.accent}
                stroke="#1E1B18"
                strokeWidth="1.4"
                className="animate-[fb-orbit_1.6s_ease-in-out_infinite]"
                style={{ animationDelay: "220ms" }}
              />
              <circle
                cx="66"
                cy="58"
                r="6"
                fill="#3A7D5C"
                className="animate-[fb-orbit_1.2s_ease-in-out_infinite]"
                style={{ animationDelay: "120ms" }}
              />
              <circle
                cx="202"
                cy="128"
                r="5"
                fill="#E09F3E"
                className="animate-[fb-orbit_1.5s_ease-in-out_infinite]"
                style={{ animationDelay: "360ms" }}
              />
            </>
          ) : mood === "thinking" ? (
            <>
              <circle
                cx="196"
                cy="74"
                r="5"
                fill="var(--paper-card)"
                stroke="#1E1B18"
                strokeWidth="2"
                className="animate-[fb-orbit_1.8s_ease-in-out_infinite]"
              />
              <circle
                cx="210"
                cy="56"
                r="8"
                fill="var(--paper-card)"
                stroke="#1E1B18"
                strokeWidth="2"
                className="animate-[fb-orbit_1.8s_ease-in-out_infinite]"
                style={{ animationDelay: "200ms" }}
              />
              <circle
                cx="228"
                cy="34"
                r="11"
                fill={character.accent}
                stroke="#1E1B18"
                strokeWidth="2"
                className="animate-[fb-orbit_1.8s_ease-in-out_infinite]"
                style={{ animationDelay: "380ms" }}
              />
            </>
          ) : (
            <>
              {characterId === "kabir" && (
                <circle
                  cx="202"
                  cy="66"
                  r="11"
                  fill="#E09F3E"
                  opacity="0.7"
                  className="animate-[fb-orbit_3.8s_ease-in-out_infinite]"
                />
              )}
              {characterId === "ritu" && (
                <ellipse
                  cx="52"
                  cy="92"
                  rx="11"
                  ry="5.5"
                  transform="rotate(-32 52 92)"
                  fill="#3A7D5C"
                  opacity="0.7"
                  className="animate-[fb-orbit_4.2s_ease-in-out_infinite]"
                />
              )}
              {characterId === "vikram" && (
                <rect
                  x="196"
                  y="56"
                  width="16"
                  height="16"
                  rx="3"
                  fill="none"
                  stroke="#3D5A80"
                  strokeWidth="2.6"
                  opacity="0.65"
                  className="animate-[fb-orbit_4.4s_ease-in-out_infinite]"
                />
              )}
              {characterId === "kavya" && (
                <path
                  d="M 54 74 L 57 82 L 65 85 L 57 88 L 54 96 L 51 88 L 43 85 L 51 82 Z"
                  fill="#D95D39"
                  opacity="0.78"
                  className="animate-[fb-orbit_3.2s_ease-in-out_infinite]"
                />
              )}
            </>
          )}
        </g>

        {/* Ground Contact Shadow */}
        <ellipse
          cx="130"
          cy="366"
          rx="58"
          ry="11"
          fill="#1E1B18"
          opacity="0.22"
          className={clsx(
            mood === "happy"
              ? "animate-[fb-shadow-pulse_0.95s_ease-in-out_infinite]"
              : "animate-[fb-shadow-pulse_4.2s_ease-in-out_infinite]"
          )}
          style={{ transformOrigin: "130px 366px" }}
        />

        {/* Entire Animated Body Group */}
        <g
          className={clsx(
            mood === "happy" && "animate-[fb-happy-hop_0.95s_ease-in-out_infinite]",
            (mood === "idle" || mood === "coaching") &&
              "animate-[fb-sway_5.5s_ease-in-out_infinite]"
          )}
          style={{ transformOrigin: "130px 360px" }}
        >
          {/* ─── LEGS & SHOES ─── */}
          <g>
            {/* Left Leg */}
            <rect
              x="98"
              y="252"
              width="25"
              height="96"
              rx="10"
              fill={
                characterId === "kabir"
                  ? "#2B2623"
                  : characterId === "ritu"
                  ? "#EFE7DA"
                  : characterId === "vikram"
                  ? "#232A34"
                  : "#3D5A80"
              }
              stroke="#1E1B18"
              strokeWidth="2.8"
            />
            {/* Right Leg */}
            <rect
              x="137"
              y="252"
              width="25"
              height="96"
              rx="10"
              fill={
                characterId === "kabir"
                  ? "#2B2623"
                  : characterId === "ritu"
                  ? "#EFE7DA"
                  : characterId === "vikram"
                  ? "#232A34"
                  : "#3D5A80"
              }
              stroke="#1E1B18"
              strokeWidth="2.8"
            />

            {/* Shoes per character */}
            {characterId === "kabir" && (
              <>
                <path
                  d="M 92 350 C 92 341, 102 339, 122 341 L 125 356 Q 108 361 92 356 Z"
                  fill="#D95D39"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                <path d="M 92 354 L 125 354" stroke="#FAF6F0" strokeWidth="3.2" />
                <path
                  d="M 168 350 C 168 341, 158 339, 138 341 L 135 356 Q 152 361 168 356 Z"
                  fill="#D95D39"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                <path d="M 135 354 L 168 354" stroke="#FAF6F0" strokeWidth="3.2" />
              </>
            )}
            {characterId === "ritu" && (
              <>
                <ellipse cx="109" cy="351" rx="17" ry="8" fill="#6E4735" stroke="#1E1B18" strokeWidth="2.5" />
                <ellipse cx="151" cy="351" rx="17" ry="8" fill="#6E4735" stroke="#1E1B18" strokeWidth="2.5" />
              </>
            )}
            {characterId === "vikram" && (
              <>
                <path
                  d="M 91 352 C 92 342, 104 340, 123 343 L 124 356 Q 106 360 91 356 Z"
                  fill="#1E1B18"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
                <path
                  d="M 169 352 C 168 342, 156 340, 137 343 L 136 356 Q 154 360 169 356 Z"
                  fill="#1E1B18"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              </>
            )}
            {characterId === "kavya" && (
              <>
                <path
                  d="M 90 351 C 90 341, 102 338, 123 341 L 124 356 Q 106 361 90 356 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                <path d="M 90 353 L 124 353" stroke="#E09F3E" strokeWidth="3.5" />
                <path
                  d="M 170 351 C 170 341, 158 338, 137 341 L 136 356 Q 154 361 170 356 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                <path d="M 136 353 L 170 353" stroke="#E09F3E" strokeWidth="3.5" />
              </>
            )}
          </g>

          {/* ─── BREATHING UPPER BODY GROUP ─── */}
          <g
            className="animate-[fb-breathe_3.6s_ease-in-out_infinite]"
            style={{ transformOrigin: "130px 255px" }}
          >
            {/* LEFT ARM (pivots from shoulder at 86,158) */}
            <g
              className={clsx(
                !leftArmTransform &&
                  "animate-[fb-idle-arm-l_3.8s_ease-in-out_infinite]"
              )}
              style={{
                transformOrigin: "88px 158px",
                transform: leftArmTransform,
                transition: "transform 180ms cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <rect
                x="69"
                y="150"
                width="22"
                height="72"
                rx="11"
                fill={sleeve}
                stroke="#1E1B18"
                strokeWidth="2.7"
              />
              {/* Cuff */}
              <rect
                x="71"
                y="211"
                width="18"
                height="8"
                rx="3"
                fill="#FAF6F0"
                stroke="#1E1B18"
                strokeWidth="2"
              />
              {/* Hand */}
              <circle
                cx="80"
                cy="228"
                r="10.5"
                fill={skin}
                stroke="#1E1B18"
                strokeWidth="2.5"
              />
            </g>

            {/* RIGHT ARM (pivots from shoulder at 172,158) */}
            <g
              className={clsx(
                waving
                  ? "animate-[fb-wave-arm_0.55s_ease-in-out_infinite]"
                  : !rightArmTransform &&
                      "animate-[fb-idle-arm-r_3.8s_ease-in-out_infinite]"
              )}
              style={{
                transformOrigin: "172px 158px",
                transform: rightArmTransform,
                transition: waving
                  ? undefined
                  : "transform 160ms cubic-bezier(0.22,1,0.36,1)",
              }}
            >
              <rect
                x="169"
                y="150"
                width="22"
                height="72"
                rx="11"
                fill={sleeve}
                stroke="#1E1B18"
                strokeWidth="2.7"
              />
              {/* Cuff */}
              <rect
                x="171"
                y="211"
                width="18"
                height="8"
                rx="3"
                fill="#FAF6F0"
                stroke="#1E1B18"
                strokeWidth="2"
              />
              {/* Hand */}
              <circle
                cx="180"
                cy="228"
                r="10.5"
                fill={skin}
                stroke="#1E1B18"
                strokeWidth="2.5"
              />
              {/* Tiny cue card in Kabir's hand while coaching */}
              {characterId === "kabir" && mood === "coaching" && (
                <rect
                  x="174"
                  y="222"
                  width="22"
                  height="15"
                  rx="2.5"
                  transform="rotate(-14 185 229)"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2"
                />
              )}
            </g>

            {/* ─── TORSO / OUTFIT ─── */}
            {characterId === "kabir" && (
              <g>
                <path
                  d="M 84 150 C 86 138, 174 138, 176 150 L 170 258 L 90 258 Z"
                  fill="#D95D39"
                  stroke="#1E1B18"
                  strokeWidth="2.9"
                />
                {/* Inner crisp shirt */}
                <path
                  d="M 112 142 L 130 220 L 148 142 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.2"
                />
                {/* Lapels */}
                <path d="M 112 142 L 100 184 L 122 198 Z" fill="#B84323" stroke="#1E1B18" strokeWidth="2" />
                <path d="M 148 142 L 160 184 L 138 198 Z" fill="#B84323" stroke="#1E1B18" strokeWidth="2" />
                {/* Signature mustard scarf */}
                <path
                  d="M 98 144 Q 130 166 162 144 L 166 160 Q 130 182 94 160 Z"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="2.4"
                />
                <path
                  d="M 140 166 L 152 214 L 138 220 L 128 170 Z"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="2.2"
                />
                {/* Belt */}
                <rect x="90" y="248" width="80" height="10" rx="3" fill="#1E1B18" />
                <rect x="124" y="247" width="12" height="12" rx="2" fill="#E09F3E" stroke="#1E1B18" strokeWidth="1.8" />
              </g>
            )}

            {characterId === "ritu" && (
              <g>
                {/* Flowing sage cardigan / kurta */}
                <path
                  d="M 85 150 C 88 138, 172 138, 175 150 L 178 278 Q 130 288 82 278 Z"
                  fill="#3A7D5C"
                  stroke="#1E1B18"
                  strokeWidth="2.9"
                />
                {/* Inner cream tunic */}
                <path
                  d="M 114 142 Q 130 156 146 142 L 148 282 L 112 282 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="2.3"
                />
                {/* Tiny leaf brooch */}
                <ellipse
                  cx="154"
                  cy="176"
                  rx="8"
                  ry="4.2"
                  transform="rotate(-28 154 176)"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="1.9"
                />
                {/* Soft cardigan pockets */}
                <path d="M 90 228 L 106 228 L 106 244 Q 98 248 90 244 Z" fill="#275A40" stroke="#1E1B18" strokeWidth="1.8" />
                <path d="M 154 228 L 170 228 L 170 244 Q 162 248 154 244 Z" fill="#275A40" stroke="#1E1B18" strokeWidth="1.8" />
              </g>
            )}

            {characterId === "vikram" && (
              <g>
                {/* Tailored executive slate blazer */}
                <path
                  d="M 83 148 C 86 138, 174 138, 177 148 L 170 258 L 90 258 Z"
                  fill="#3D5A80"
                  stroke="#1E1B18"
                  strokeWidth="2.9"
                />
                {/* Sleek dark turtleneck */}
                <path
                  d="M 113 136 L 147 136 L 144 252 L 116 252 Z"
                  fill="#1E1B18"
                />
                {/* Sharp geometric lapels */}
                <path d="M 113 142 L 96 186 L 116 218 Z" fill="#263B57" stroke="#1E1B18" strokeWidth="2.2" />
                <path d="M 147 142 L 164 186 L 144 218 Z" fill="#263B57" stroke="#1E1B18" strokeWidth="2.2" />
                {/* Pocket square */}
                <path d="M 150 198 L 162 198 L 159 190 L 153 194 Z" fill="#FAF6F0" stroke="#1E1B18" strokeWidth="1.6" />
                {/* Belt */}
                <rect x="90" y="248" width="80" height="9" rx="2" fill="#1E1B18" />
                <rect x="125" y="247" width="10" height="11" rx="2" fill="#D8CBB8" />
              </g>
            )}

            {characterId === "kavya" && (
              <g>
                {/* Cropped mustard sweater */}
                <path
                  d="M 86 150 C 89 138, 171 138, 174 150 L 170 236 L 90 236 Z"
                  fill="#E09F3E"
                  stroke="#1E1B18"
                  strokeWidth="2.9"
                />
                {/* Cream collar trim */}
                <path d="M 112 142 Q 130 158 148 142" fill="#FAF6F0" stroke="#1E1B18" strokeWidth="2.6" />
                {/* Vibrant culottes waist band */}
                <path
                  d="M 90 232 L 170 232 L 174 260 L 86 260 Z"
                  fill="#3D5A80"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                />
                {/* Headphones around neck */}
                <path
                  d="M 102 148 Q 130 170 158 148"
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth="4.8"
                  strokeLinecap="round"
                />
                <rect x="93" y="145" width="14" height="20" rx="6" fill="#D95D39" stroke="#1E1B18" strokeWidth="2.2" />
                <rect x="153" y="145" width="14" height="20" rx="6" fill="#D95D39" stroke="#1E1B18" strokeWidth="2.2" />
                {/* Star patch on sweater */}
                <path
                  d="M 118 194 L 121 200 L 128 201 L 123 206 L 124 212 L 118 209 L 112 212 L 113 206 L 108 201 L 115 200 Z"
                  fill="#FAF6F0"
                  stroke="#1E1B18"
                  strokeWidth="1.8"
                />
              </g>
            )}

            {/* ─── NECK ─── */}
            <rect
              x="119"
              y="118"
              width="22"
              height="26"
              rx="8"
              fill={shade}
              stroke="#1E1B18"
              strokeWidth="2.6"
            />

            {/* ─── EXPRESSIVE HEAD ─── */}
            <g
              className={clsx(
                mood === "thinking" && "animate-[fb-think-head_2.6s_ease-in-out_infinite]"
              )}
              style={{
                transformOrigin: "130px 104px",
                transform:
                  mood === "speaking"
                    ? `translateY(${-clampedMouth * 3.5}px) rotate(${(clampedMouth - 0.3) * 2.2}deg)`
                    : mood === "listening"
                    ? "rotate(4deg) translateY(2px)"
                    : waving
                    ? "rotate(-4deg)"
                    : undefined,
                transition: "transform 130ms ease-out",
              }}
            >
              {/* Back Hair for Ritu & Kavya */}
              {characterId === "ritu" && (
                <>
                  <circle cx="96" cy="96" r="20" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.5" />
                  <circle cx="164" cy="96" r="20" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.5" />
                  <circle cx="130" cy="30" r="16" fill="#2A211C" stroke="#1E1B18" strokeWidth="2.5" />
                </>
              )}
              {characterId === "kavya" && (
                <>
                  <path
                    d="M 86 78 C 78 118, 94 130, 108 124 L 152 124 C 166 130, 182 118, 174 78 Z"
                    fill="#231D1A"
                    stroke="#1E1B18"
                    strokeWidth="2.5"
                  />
                  <circle cx="92" cy="96" r="6.5" fill="none" stroke="#E09F3E" strokeWidth="2.8" />
                  <circle cx="168" cy="96" r="6.5" fill="none" stroke="#E09F3E" strokeWidth="2.8" />
                </>
              )}

              {/* Ears */}
              <circle cx="93" cy="84" r="8.5" fill={shade} stroke="#1E1B18" strokeWidth="2.5" />
              <circle cx="167" cy="84" r="8.5" fill={shade} stroke="#1E1B18" strokeWidth="2.5" />

              {/* Face */}
              <rect
                x="95"
                y="42"
                width="70"
                height="80"
                rx={characterId === "vikram" ? "26" : "34"}
                fill={skin}
                stroke="#1E1B18"
                strokeWidth="2.8"
              />

              {/* Warm blush */}
              <ellipse cx="107" cy="94" rx="6" ry="3.5" fill="#D95D39" opacity="0.22" />
              <ellipse cx="153" cy="94" rx="6" ry="3.5" fill="#D95D39" opacity="0.22" />

              {/* Kabir beard tint */}
              {characterId === "kabir" && (
                <path
                  d="M 99 95 C 101 117, 116 122, 130 122 C 144 122, 159 117, 161 95 C 154 110, 142 114, 130 114 C 118 114, 106 110, 99 95 Z"
                  fill="#2B211C"
                  opacity="0.26"
                />
              )}

              {/* Top Hair */}
              {characterId === "kabir" && (
                <path
                  d="M 92 72 C 90 38, 114 28, 136 33 C 154 36, 169 49, 168 72 C 160 56, 148 52, 136 55 C 122 50, 107 53, 92 72 Z"
                  fill="#261E1A"
                  stroke="#1E1B18"
                  strokeWidth="2.6"
                  strokeLinejoin="round"
                />
              )}
              {characterId === "ritu" && (
                <path
                  d="M 93 70 C 95 42, 114 37, 130 37 C 146 37, 165 42, 167 70 C 154 55, 140 52, 130 57 C 120 52, 106 55, 93 70 Z"
                  fill="#2A211C"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              )}
              {characterId === "vikram" && (
                <path
                  d="M 93 69 C 93 38, 114 32, 140 34 C 162 36, 167 50, 167 69 C 157 52, 138 48, 116 51 C 104 53, 97 60, 93 69 Z"
                  fill="#2B2E34"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              )}
              {characterId === "kavya" && (
                <path
                  d="M 91 74 C 91 34, 118 28, 143 32 C 162 35, 170 49, 169 74 C 159 55, 144 51, 130 56 C 116 47, 102 52, 91 74 Z"
                  fill="#231D1A"
                  stroke="#1E1B18"
                  strokeWidth="2.5"
                />
              )}

              {/* Eyebrows */}
              <g
                style={{
                  transform: `translateY(${browLift}px)`,
                  transition: "transform 160ms ease",
                }}
              >
                <path
                  d={characterId === "kabir" ? "M 106 67 Q 114 62 122 66" : "M 108 68 Q 114 64 121 68"}
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth={characterId === "kabir" ? "3.8" : "2.7"}
                  strokeLinecap="round"
                />
                <path
                  d={characterId === "kabir" ? "M 138 66 Q 146 62 154 67" : "M 139 68 Q 146 64 152 68"}
                  fill="none"
                  stroke="#1E1B18"
                  strokeWidth={characterId === "kabir" ? "3.8" : "2.7"}
                  strokeLinecap="round"
                />
              </g>

              {/* Eyes */}
              {blinking ? (
                <g stroke="#1E1B18" strokeWidth="3" strokeLinecap="round" fill="none">
                  <path d="M 108 80 Q 114 84 120 80" />
                  <path d="M 140 80 Q 146 84 152 80" />
                </g>
              ) : (
                <g
                  style={{
                    transform: `translate(${eyeShiftX}px, ${eyeShiftY}px)`,
                    transition: "transform 200ms ease",
                  }}
                >
                  <ellipse cx="114" cy="79" rx="4.7" ry="5.5" fill="#1E1B18" />
                  <circle cx="112.4" cy="77" r="1.7" fill="#FAF6F0" />
                  <ellipse cx="146" cy="79" rx="4.7" ry="5.5" fill="#1E1B18" />
                  <circle cx="144.4" cy="77" r="1.7" fill="#FAF6F0" />
                </g>
              )}

              {/* Glasses for Ritu & Vikram */}
              {characterId === "ritu" && (
                <g fill="none" stroke="#1E1B18" strokeWidth="2.4">
                  <circle cx="114" cy="79" r="12" fill="rgba(255,255,255,0.16)" />
                  <circle cx="146" cy="79" r="12" fill="rgba(255,255,255,0.16)" />
                  <line x1="126" y1="79" x2="134" y2="79" />
                </g>
              )}
              {characterId === "vikram" && (
                <g fill="none" stroke="#1E1B18" strokeWidth="2.5">
                  <rect x="102" y="70" width="24" height="17" rx="4" fill="rgba(255,255,255,0.14)" />
                  <rect x="134" y="70" width="24" height="17" rx="4" fill="rgba(255,255,255,0.14)" />
                  <line x1="126" y1="78" x2="134" y2="78" />
                </g>
              )}

              {/* Ritu bindi */}
              {characterId === "ritu" && (
                <circle cx="130" cy="66" r="2" fill="#D95D39" />
              )}

              {/* Nose */}
              <path
                d="M 130 82 L 127 93 Q 130 96 133 93"
                fill="none"
                stroke="#1E1B18"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Real-time Lip-Synced Mouth */}
              <Mouth open={clampedMouth} mood={mood} accent={character.accent} />
            </g>
          </g>
        </g>
      </svg>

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
