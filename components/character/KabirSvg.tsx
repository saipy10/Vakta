"use client";

import React, { useEffect, useId, useState } from "react";
import { clsx } from "clsx";
import type { CharacterMood } from "@/lib/characters";
import {
  KABIR_BASE_PATHS,
  KABIR_BROW_L_PATHS,
  KABIR_BROW_R_PATHS,
  KABIR_EYE_L_PATHS,
  KABIR_EYE_R_PATHS,
  KABIR_MOUTH_IDLE_PATHS,
} from "./kabirSvgData";

/**
 * Kabir vector character powered by public/characters/kabir/Kabir.svg
 * (viewBox 0 0 359 979, original 3x path space scaled by 0.333333),
 * articulated into legs, torso, head, brows, eyes, and lip-synced mouth layers.
 */

const SCALE = "scale(0.333333)";

function useSafeSvgId(prefix: string) {
  const raw = useId();
  return `${prefix}-${raw.replace(/[^a-zA-Z0-9_-]/g, "")}`;
}

function KabirMouth({
  open,
  mood,
  visemePhase,
  excited,
}: {
  open: number;
  mood: CharacterMood;
  visemePhase: number;
  excited: boolean;
}) {
  const clamped = Math.max(0, Math.min(1, open));
  const isSpeaking = mood === "speaking" || clamped > 0.05;

  if (isSpeaking) {
    // Organic vowel shaping ("ah", "oh", "ee") modulated while talking
    const syllablePulse = 0.5 + 0.5 * Math.sin(visemePhase);
    const widthPulse = Math.sin(visemePhase * 0.67);
    const effectiveOpen = Math.max(0.16 + syllablePulse * 0.14, clamped);

    const w = 26 + widthPulse * 7 + effectiveOpen * 9; // 19..42
    const h = 5.5 + effectiveOpen * 18.5; // 5.5..24
    const cx = 192;
    const cy = 146 + effectiveOpen * 2.5;
    const rx = w / 2;
    const ry = h / 2;

    // Slight smile curve when talking warmly
    const cornerLift = 2.4 + (1 - effectiveOpen) * 2.2;
    const topY = cy - ry * 0.72;
    const botY = cy + ry * 0.95;

    const mouthPath = [
      `M ${cx - rx} ${cy - cornerLift * 0.55}`,
      `Q ${cx} ${topY - 1.2} ${cx + rx} ${cy - cornerLift * 0.55}`,
      `Q ${cx + rx * 0.78} ${botY} ${cx} ${botY + 0.8}`,
      `Q ${cx - rx * 0.78} ${botY} ${cx - rx} ${cy - cornerLift * 0.55}`,
      "Z",
    ].join(" ");

    const innerTeethW = w * 0.68;
    const innerTeethH = Math.min(5.2, Math.max(2.6, h * 0.28));
    const showTeeth = h > 8.2;
    const showTongue = h > 11.2;

    return (
      <g>
        {/* Outer soft upper lip contour */}
        <path
          d={`M ${cx - rx - 1.5} ${cy - cornerLift * 0.6} Q ${cx} ${topY - 3.6} ${cx + rx + 1.5} ${cy - cornerLift * 0.6}`}
          fill="none"
          stroke="#9E5634"
          strokeWidth="1.6"
          strokeLinecap="round"
          opacity="0.65"
        />
        {/* Mouth cavity */}
        <path
          d={mouthPath}
          fill="#2B140E"
          stroke="#4C291B"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        {/* Upper teeth */}
        {showTeeth && (
          <path
            d={`M ${cx - innerTeethW / 2} ${topY + 1.4} Q ${cx} ${topY + 0.5} ${cx + innerTeethW / 2} ${topY + 1.4} L ${cx + innerTeethW * 0.44} ${topY + 1.4 + innerTeethH} Q ${cx} ${topY + 2 + innerTeethH} ${cx - innerTeethW * 0.44} ${topY + 1.4 + innerTeethH} Z`}
            fill="#FAF3E8"
          />
        )}
        {/* Warm tongue */}
        {showTongue && (
          <ellipse
            cx={cx}
            cy={botY - ry * 0.28}
            rx={w * 0.27}
            ry={Math.min(5.2, h * 0.28)}
            fill="#D46652"
          />
        )}
        {/* Lower lip subtle warm highlight / jaw line */}
        <path
          d={`M ${cx - rx * 0.42} ${botY + 3.4} Q ${cx} ${botY + 5.1} ${cx + rx * 0.42} ${botY + 3.4}`}
          fill="none"
          stroke="#B56D41"
          strokeWidth="1.8"
          strokeLinecap="round"
          opacity="0.7"
        />
      </g>
    );
  }

  if (mood === "happy" || excited) {
    return (
      <g>
        <path
          d="M 171 141.5 Q 192 146 213 141 Q 209 158 192 159.5 Q 175 158 171 141.5 Z"
          fill="#2B140E"
          stroke="#4C291B"
          strokeWidth="2.1"
          strokeLinejoin="round"
        />
        <path
          d="M 176 143 Q 192 146 208 142.8 L 206 148 Q 192 150 178 148 Z"
          fill="#FAF3E8"
        />
        <ellipse cx="192" cy="155" rx="9.5" ry="4" fill="#D46652" />
      </g>
    );
  }

  if (mood === "thinking") {
    return (
      <path
        d="M 179 148.5 Q 191 144.5 204 146.5"
        fill="none"
        stroke="#4C291B"
        strokeWidth="3.6"
        strokeLinecap="round"
      />
    );
  }

  if (mood === "listening") {
    return (
      <path
        d="M 175 144.5 Q 192 153 209 143.5"
        fill="none"
        stroke="#4C291B"
        strokeWidth="3.5"
        strokeLinecap="round"
      />
    );
  }

  // Exact idle mouth paths from Kabir.svg
  return (
    <g
      transform={SCALE}
      dangerouslySetInnerHTML={{ __html: KABIR_MOUTH_IDLE_PATHS }}
    />
  );
}

function useKabirLife(mood: CharacterMood, mouthOpen: number) {
  const [blinking, setBlinking] = useState(false);
  const [visemePhase, setVisemePhase] = useState(0);
  const isSpeaking = mood === "speaking" || mouthOpen > 0.05;

  // Natural blinking loop (with occasional double blink)
  useEffect(() => {
    let alive = true;
    let timer: number | undefined;
    const schedule = () => {
      const wait = 2200 + Math.random() * 2900;
      timer = window.setTimeout(() => {
        if (!alive) return;
        setBlinking(true);
        window.setTimeout(() => {
          if (!alive) return;
          setBlinking(false);
          if (Math.random() < 0.22) {
            window.setTimeout(() => {
              if (!alive) return;
              setBlinking(true);
              window.setTimeout(() => {
                if (alive) setBlinking(false);
              }, 110);
            }, 130);
          }
          schedule();
        }, 125);
      }, wait);
    };
    schedule();
    return () => {
      alive = false;
      if (timer) window.clearTimeout(timer);
    };
  }, []);

  // Subtle syllable modulation while speaking
  useEffect(() => {
    if (!isSpeaking) return;
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setVisemePhase((now - start) * 0.017);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isSpeaking]);

  return { blinking, visemePhase, isSpeaking };
}

function KabirFaceFeatures({
  mood,
  mouthOpen,
  excited = false,
}: {
  mood: CharacterMood;
  mouthOpen: number;
  excited?: boolean;
}) {
  const { blinking, visemePhase, isSpeaking } = useKabirLife(mood, mouthOpen);
  const clamped = Math.max(0, Math.min(1, mouthOpen));

  const eyeShiftX = mood === "thinking" ? 2.8 : mood === "coaching" ? 1.5 : 0;
  const eyeShiftY = mood === "thinking" ? -2.8 : mood === "listening" ? 0.8 : 0;
  const browLiftL =
    excited || mood === "happy"
      ? -4
      : isSpeaking
      ? -2.2 - clamped * 3.8
      : mood === "listening"
      ? -3
      : mood === "thinking"
      ? 1.2
      : 0;
  const browLiftR =
    excited || mood === "happy"
      ? -4
      : isSpeaking
      ? -2 - clamped * 4.2
      : mood === "listening"
      ? -3
      : mood === "thinking"
      ? -3.5
      : 0;

  return (
    <>
      {/* Animated Eyebrows (exact paths from Kabir.svg) */}
      <g
        style={{
          transform: `translateY(${browLiftL}px)`,
          transition: "transform 130ms ease-out",
        }}
      >
        <g
          transform={SCALE}
          dangerouslySetInnerHTML={{ __html: KABIR_BROW_L_PATHS }}
        />
      </g>
      <g
        style={{
          transform: `translateY(${browLiftR}px)`,
          transition: "transform 130ms ease-out",
        }}
      >
        <g
          transform={SCALE}
          dangerouslySetInnerHTML={{ __html: KABIR_BROW_R_PATHS }}
        />
      </g>

      {/* Animated Eyes (exact paths from Kabir.svg + blink, happy crescents, gaze shift & catchlights) */}
      {excited || mood === "happy" ? (
        <g
          fill="none"
          stroke="#1D140F"
          strokeWidth="3.8"
          strokeLinecap="round"
        >
          <path d="M 161 108 Q 169.5 98 178 108" />
          <path d="M 207 108.5 Q 215.5 98.5 224 108.5" />
        </g>
      ) : blinking ? (
        <g
          fill="none"
          stroke="#1D140F"
          strokeWidth="3.5"
          strokeLinecap="round"
        >
          <path d="M 161.5 106 Q 169.5 110.5 177.5 106" />
          <path d="M 207.5 106.5 Q 215.5 111 223.5 106.5" />
        </g>
      ) : (
        <g
          style={{
            transform: `translate(${eyeShiftX}px, ${eyeShiftY}px)`,
            transition: "transform 190ms ease-out",
          }}
        >
          <g
            transform={SCALE}
            dangerouslySetInnerHTML={{ __html: KABIR_EYE_L_PATHS }}
          />
          <circle cx="168" cy="101.8" r="2" fill="#FAF3E8" opacity="0.82" />
          <g
            transform={SCALE}
            dangerouslySetInnerHTML={{ __html: KABIR_EYE_R_PATHS }}
          />
          <circle cx="214.2" cy="102.6" r="2" fill="#FAF3E8" opacity="0.82" />
        </g>
      )}

      {/* Dynamic Lip-Synced Mouth */}
      <KabirMouth
        open={clamped}
        mood={mood}
        visemePhase={visemePhase}
        excited={excited}
      />
    </>
  );
}

function getHeadClass(mood: CharacterMood, excited: boolean) {
  return excited
    ? "kabir-head-tap"
    : mood === "speaking"
    ? "kabir-head-speak"
    : mood === "listening"
    ? "kabir-head-listen"
    : mood === "thinking"
    ? "kabir-head-think"
    : mood === "happy"
    ? "kabir-head-happy"
    : "kabir-head-idle";
}

/**
 * Face-only cropped Kabir SVG (used on the intro page, coach selection cards,
 * minimal top bar, and history page). Includes live mouth, eye, brow & head motion.
 */
export function KabirFace({
  mood = "idle",
  mouthOpen = 0,
  className,
}: {
  mood?: CharacterMood;
  mouthOpen?: number;
  className?: string;
}) {
  const baseId = useSafeSvgId("kabir-face-base");
  const headClipId = useSafeSvgId("kabir-face-head-clip");
  const bodyClipId = useSafeSvgId("kabir-face-body-clip");
  const clamped = Math.max(0, Math.min(1, mouthOpen));
  const isSpeaking = mood === "speaking" || clamped > 0.05;
  const headClass = getHeadClass(mood, false);
  const headTransform = isSpeaking
    ? `translateY(${-clamped * 4.5}px) rotate(${(clamped - 0.25) * 3.2}deg)`
    : undefined;

  return (
    <svg
      viewBox="48 0 280 280"
      className={clsx("h-full w-full", className)}
      preserveAspectRatio="xMidYMid meet"
      role="img"
      aria-label="Kabir"
    >
      <defs>
        <g
          id={baseId}
          transform={SCALE}
          dangerouslySetInnerHTML={{ __html: KABIR_BASE_PATHS }}
        />
        <clipPath id={headClipId}>
          <rect x="0" y="0" width="359" height="187" />
        </clipPath>
        <clipPath id={bodyClipId}>
          <rect x="0" y="176" width="359" height="160" />
        </clipPath>
      </defs>

      {/* Neck & upper shoulders */}
      <g clipPath={`url(#${bodyClipId})`}>
        <use href={`#${baseId}`} />
      </g>

      {/* Animated head + facial features */}
      <g
        className={clsx("kabir-head-wrap", headClass)}
        style={{ transformOrigin: "189px 188px" }}
      >
        <g
          style={{
            transformOrigin: "189px 188px",
            transform: headTransform,
            transition: isSpeaking
              ? "transform 90ms ease-out"
              : "transform 220ms ease-out",
          }}
        >
          <g clipPath={`url(#${headClipId})`}>
            <use href={`#${baseId}`} />
          </g>
          <KabirFaceFeatures mood={mood} mouthOpen={clamped} />
        </g>
      </g>
    </svg>
  );
}

/**
 * Full-body articulated Kabir SVG with body sway, breathing, energetic speaking
 * torso + head beats, attentive listening lean, thinking tilt, happy hops,
 * tap bounce, natural blinks, eyebrow lifts, and real-time mouth sync.
 */
export function KabirFullBody({
  mood = "idle",
  mouthOpen = 0,
  excited = false,
  className,
}: {
  mood?: CharacterMood;
  mouthOpen?: number;
  excited?: boolean;
  className?: string;
}) {
  const baseId = useSafeSvgId("kabir-full-base");
  const legsClipId = useSafeSvgId("kabir-full-legs-clip");
  const torsoClipId = useSafeSvgId("kabir-full-torso-clip");
  const headClipId = useSafeSvgId("kabir-full-head-clip");

  const clamped = Math.max(0, Math.min(1, mouthOpen));
  const isSpeaking = mood === "speaking" || clamped > 0.05;

  const rigClass = excited
    ? "kabir-rig-tap"
    : mood === "happy"
    ? "kabir-rig-happy"
    : isSpeaking
    ? "kabir-rig-speak"
    : mood === "listening"
    ? "kabir-rig-listen"
    : mood === "thinking"
    ? "kabir-rig-think"
    : "kabir-rig-idle";

  const upperBodyClass = excited
    ? "kabir-upper-tap"
    : isSpeaking
    ? "kabir-upper-speak"
    : mood === "listening"
    ? "kabir-upper-listen"
    : "kabir-upper-idle";

  const headClass = getHeadClass(mood, excited);

  const shadowClass =
    excited || mood === "happy"
      ? "kabir-shadow-happy"
      : isSpeaking
      ? "kabir-shadow-speak"
      : "kabir-shadow-idle";

  const headTransform = isSpeaking
    ? `translateY(${-clamped * 4.5}px) rotate(${(clamped - 0.25) * 3.2}deg)`
    : undefined;

  return (
    <svg
      viewBox="0 0 359 979"
      className={clsx("relative h-full w-full overflow-visible", className)}
      preserveAspectRatio="xMidYMax meet"
      role="img"
      aria-label="Kabir - Bold Director"
    >
      <defs>
        <g
          id={baseId}
          transform={SCALE}
          dangerouslySetInnerHTML={{ __html: KABIR_BASE_PATHS }}
        />
        {/* Generous overlap at waist and neck so breathing/speaking never reveals a seam */}
        <clipPath id={legsClipId}>
          <rect x="0" y="486" width="359" height="493" />
        </clipPath>
        <clipPath id={torsoClipId}>
          <rect x="0" y="176" width="359" height="330" />
        </clipPath>
        <clipPath id={headClipId}>
          <rect x="0" y="0" width="359" height="187" />
        </clipPath>
      </defs>

      {/* Dynamic ground shadow */}
      <ellipse
        className={shadowClass}
        cx="160"
        cy="959"
        rx="158"
        ry="12"
        fill="#000"
        opacity=".25"
        style={{ transformOrigin: "160px 959px" }}
      />

      {/* Full body articulated rig */}
      <g className={rigClass} style={{ transformOrigin: "176px 950px" }}>
        <g className="kabir-legs" clipPath={`url(#${legsClipId})`}>
          <use href={`#${baseId}`} />
        </g>

        {/* Upper body (torso + head) breathing, leaning & speaking together */}
        <g
          className={upperBodyClass}
          style={{ transformOrigin: "184px 516px" }}
        >
          <g
            style={{
              transformOrigin: "184px 516px",
              transform: isSpeaking
                ? `translateY(${-clamped * 7}px) rotate(${(clamped - 0.28) * 1.9}deg)`
                : undefined,
              transition: isSpeaking
                ? "transform 110ms ease-out"
                : "transform 220ms ease-out",
            }}
          >
            {/* Torso */}
            <g className="kabir-body" clipPath={`url(#${torsoClipId})`}>
              <use href={`#${baseId}`} />
            </g>

            {/* Head + animated brows, eyes & mouth */}
            <g
              className={clsx("kabir-head-wrap kabir-head-wrap-body", headClass)}
              style={{ transformOrigin: "189px 188px" }}
            >
              <g
                style={{
                  transformOrigin: "189px 188px",
                  transform: headTransform,
                  transition: isSpeaking
                    ? "transform 90ms ease-out"
                    : "transform 220ms ease-out",
                }}
              >
                <g clipPath={`url(#${headClipId})`}>
                  <use href={`#${baseId}`} />
                </g>
                <KabirFaceFeatures
                  mood={mood}
                  mouthOpen={clamped}
                  excited={excited}
                />
              </g>
            </g>
          </g>
        </g>
      </g>
    </svg>
  );
}
