"use client";

import React, { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";

export type MascotMood =
  | "idle"
  | "listening"
  | "thinking"
  | "speaking"
  | "happy"
  | "waving"
  | "coaching";

interface VaktaMascotProps {
  mood?: MascotMood;
  mouthOpen?: number; // 0 to 1
  size?: "xs" | "sm" | "md" | "lg" | "xl";
  variant?: "badge" | "stage";
  transparent?: boolean;
  interactive?: boolean;
  trackCursor?: boolean;
  className?: string;
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<VaktaMascotProps["size"]>, string> = {
  xs: "h-7 w-7 sm:h-8 sm:w-8",
  sm: "h-8 w-8 sm:h-9 sm:w-9",
  md: "h-16 w-16 sm:h-20 sm:w-20",
  lg: "h-24 w-24 sm:h-28 sm:w-28",
  xl: "h-32 w-32 sm:h-40 sm:w-40",
};

/**
 * VaktaMascot — The main brand character built directly from /public/logo.svg.
 *
 * Original logo geometry (viewBox 0 0 200 200):
 * - Rounded square tile: rect(0, 0, 200, 200, rx=46) fill #1c1a2e
 * - Golden capsule head/mic: rect(74, 24, 52, 80, rx=26) fill #ffc857
 * - Cream V-arms / cradle: M40,70 L100,160 L160,70 stroke #fff6e9 width 16
 * - Cream base stand / feet: M70,174 H130 stroke #fff6e9 width 16
 */
export function VaktaMascot({
  mood = "idle",
  mouthOpen = 0,
  size = "md",
  variant = "stage",
  transparent = false,
  interactive = true,
  trackCursor = true,
  className,
  label = "Vakta mascot",
}: VaktaMascotProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [tapWaving, setTapWaving] = useState(false);
  const [isBlinking, setIsBlinking] = useState(false);
  const [cursorGaze, setCursorGaze] = useState<{ x: number; y: number }>({
    x: 0,
    y: 0,
  });

  const isCompact = size === "xs" || size === "sm";
  const effectiveMood: MascotMood = tapWaving ? "waving" : mood;
  const clampedMouth = Math.max(0, Math.min(1, mouthOpen));

  // Periodic natural blink
  useEffect(() => {
    let timeoutId: number;
    const scheduleBlink = () => {
      const delay = 2600 + Math.random() * 2800;
      timeoutId = window.setTimeout(() => {
        setIsBlinking(true);
        window.setTimeout(() => {
          setIsBlinking(false);
          scheduleBlink();
        }, 145);
      }, delay);
    };
    scheduleBlink();
    return () => window.clearTimeout(timeoutId);
  }, []);

  // Gentle cursor eye-tracking on larger/interactive instances
  useEffect(() => {
    if (!trackCursor || isCompact) return;
    const handlePointerMove = (e: PointerEvent) => {
      const el = containerRef.current;
      if (!el) return;
      const rect = el.getBoundingClientRect();
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const dx = e.clientX - cx;
      const dy = e.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const strength = Math.min(1, dist / 220);
      setCursorGaze({
        x: (dx / dist) * 4.2 * strength,
        y: (dy / dist) * 2.8 * strength,
      });
    };
    window.addEventListener("pointermove", handlePointerMove, { passive: true });
    return () => window.removeEventListener("pointermove", handlePointerMove);
  }, [trackCursor, isCompact]);

  // Mood-based eye gaze offsets (merged softly with cursor gaze)
  const moodGaze =
    effectiveMood === "thinking"
      ? { x: 3.5, y: -3.2 }
      : effectiveMood === "listening"
      ? { x: 0, y: 1.4 }
      : effectiveMood === "waving" || effectiveMood === "happy"
      ? { x: 0, y: -0.6 }
      : { x: 0, y: 0 };

  const gazeX = effectiveMood === "thinking" ? moodGaze.x : moodGaze.x + cursorGaze.x;
  const gazeY = effectiveMood === "thinking" ? moodGaze.y : moodGaze.y + cursorGaze.y;

  const isHappyEyes = effectiveMood === "happy" || effectiveMood === "waving";
  const showMouth = !isCompact || effectiveMood === "speaking" || isHappyEyes;

  // Dynamic eye dimensions inside the golden capsule (x: 74..126, y: 24..104)
  const leftEyeX = 89;
  const rightEyeX = 111;
  const eyeY = 58;
  const eyeScaleY = isBlinking
    ? 0.14
    : effectiveMood === "listening"
    ? 1.15
    : effectiveMood === "thinking"
    ? 0.85
    : 1;

  // Subtle mouth geometry inside the lower half of the capsule
  const mouthCenterY = 78;
  const mouthPath =
    effectiveMood === "speaking"
      ? `M 92 ${mouthCenterY} Q 100 ${mouthCenterY + 5 + clampedMouth * 9} 108 ${mouthCenterY}`
      : effectiveMood === "happy" || effectiveMood === "waving"
      ? `M 89 ${mouthCenterY - 2} Q 100 ${mouthCenterY + 11} 111 ${mouthCenterY - 2}`
      : effectiveMood === "thinking"
      ? `M 95 ${mouthCenterY + 1} Q 100 ${mouthCenterY - 1} 105 ${mouthCenterY + 1}`
      : effectiveMood === "listening"
      ? `M 95 ${mouthCenterY + 2} Q 100 ${mouthCenterY + 5} 105 ${mouthCenterY + 2}`
      : `M 93 ${mouthCenterY} Q 100 ${mouthCenterY + 5} 107 ${mouthCenterY}`;

  const triggerWave = () => {
    if (!interactive || tapWaving) return;
    setTapWaving(true);
    window.setTimeout(() => setTapWaving(false), 1100);
  };

  const rigAnimClass =
    effectiveMood === "waving"
      ? "vakta-mascot-wave"
      : effectiveMood === "happy"
      ? "vakta-mascot-happy"
      : effectiveMood === "thinking"
      ? "vakta-mascot-think"
      : effectiveMood === "listening"
      ? "vakta-mascot-listen"
      : effectiveMood === "speaking"
      ? "vakta-mascot-speak"
      : isCompact
      ? "vakta-mascot-badge-idle"
      : "vakta-mascot-idle";

  const headAnimClass =
    effectiveMood === "speaking"
      ? "vakta-head-speak"
      : effectiveMood === "thinking"
      ? "vakta-head-think"
      : effectiveMood === "listening"
      ? "vakta-head-listen"
      : effectiveMood === "waving" || effectiveMood === "happy"
      ? "vakta-head-happy"
      : "vakta-head-idle";

  const armLeftAnimClass =
    effectiveMood === "waving"
      ? "vakta-arm-l-wave"
      : effectiveMood === "happy"
      ? "vakta-arm-l-happy"
      : effectiveMood === "thinking"
      ? "vakta-arm-l-think"
      : effectiveMood === "speaking"
      ? "vakta-arm-l-speak"
      : "vakta-arm-l-idle";

  const armRightAnimClass =
    effectiveMood === "waving"
      ? "vakta-arm-r-wave"
      : effectiveMood === "happy"
      ? "vakta-arm-r-happy"
      : effectiveMood === "speaking"
      ? "vakta-arm-r-speak"
      : "vakta-arm-r-idle";

  return (
    <div
      ref={containerRef}
      role={interactive && !isCompact ? "button" : undefined}
      tabIndex={interactive && !isCompact ? 0 : undefined}
      onClick={interactive && !isCompact ? triggerWave : undefined}
      onKeyDown={
        interactive && !isCompact
          ? (e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                triggerWave();
              }
            }
          : undefined
      }
      aria-label={label}
      title={interactive && !isCompact ? "Tap Vakta to wave" : undefined}
      className={clsx(
        "relative inline-flex items-center justify-center select-none shrink-0",
        SIZE_CLASSES[size],
        interactive && !isCompact && "cursor-pointer",
        className
      )}
    >
      {/* Subtle ambient glow on larger stage variant */}
      {!transparent && variant === "stage" && !isCompact && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -inset-2 rounded-full blur-xl opacity-30 transition-all duration-300"
          style={{
            background:
              "radial-gradient(circle, rgba(255,200,87,0.75) 0%, rgba(28,26,46,0) 70%)",
            transform:
              effectiveMood === "speaking"
                ? `scale(${1.05 + clampedMouth * 0.14})`
                : effectiveMood === "listening"
                ? "scale(1.12)"
                : "scale(1)",
          }}
        />
      )}

      {/* Listening pulse ring */}
      {variant === "stage" && effectiveMood === "listening" && !isCompact && (
        <span
          aria-hidden="true"
          className="pointer-events-none absolute -inset-1 rounded-[26%] border-2 border-[#ffc857] animate-ping opacity-45"
        />
      )}

      {/* Animated SVG derived directly from /public/logo.svg */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 200 200"
        className={clsx(
          "relative z-10 h-full w-full overflow-visible",
          !transparent &&
            (variant === "badge"
              ? "rounded-[24%] shadow-[2px_2px_0px_var(--shadow-hard)]"
              : "drop-shadow-[4px_6px_0px_var(--shadow-warm)]"),
          rigAnimClass
        )}
        style={{ transformOrigin: "100px 174px" }}
        aria-hidden="true"
      >
        {/* Original rounded-square badge backdrop (#1c1a2e) */}
        {!transparent && (
          <rect
            width="200"
            height="200"
            rx="46"
            fill="#1c1a2e"
          />
        )}

        {/* Subtle inner glow behind the golden capsule when active */}
        {(effectiveMood === "speaking" ||
          effectiveMood === "listening" ||
          effectiveMood === "waving") && (
          <ellipse
            cx="100"
            cy="68"
            rx="42"
            ry="44"
            fill="#ffc857"
            opacity="0.16"
          />
        )}

        {/* Base stand / feet: M70,174 H130 */}
        <path
          d="M70,174 H130"
          fill="none"
          stroke={transparent ? "#1c1a2e" : "#fff6e9"}
          strokeWidth="16"
          strokeLinecap="round"
        />

        {/* Cream V-arms split at the cradle joint (100,160) for independent movement */}
        <g
          className={armLeftAnimClass}
          style={{ transformOrigin: "100px 160px" }}
        >
          <path
            d="M40,70 L100,160"
            fill="none"
            stroke={transparent ? "#1c1a2e" : "#fff6e9"}
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>
        <g
          className={armRightAnimClass}
          style={{ transformOrigin: "100px 160px" }}
        >
          <path
            d="M100,160 L160,70"
            fill="none"
            stroke={transparent ? "#1c1a2e" : "#fff6e9"}
            strokeWidth="16"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </g>

        {/* Golden mic/head capsule with animated face */}
        <g
          className={headAnimClass}
          style={{ transformOrigin: "100px 92px" }}
        >
          <rect
            x="74"
            y="24"
            width="52"
            height="80"
            rx="26"
            fill="#ffc857"
          />

          {/* Soft rosy cheeks on happy / waving */}
          {isHappyEyes && !isCompact && (
            <>
              <ellipse cx="83" cy="70" rx="5.5" ry="3.2" fill="#e87a5d" opacity="0.45" />
              <ellipse cx="117" cy="70" rx="5.5" ry="3.2" fill="#e87a5d" opacity="0.45" />
            </>
          )}

          {/* Expressive eyes with gaze tracking & blinking */}
          <g
            style={{
              transform: `translate(${gazeX}px, ${gazeY}px)`,
              transition: "transform 160ms ease-out",
            }}
          >
            {isHappyEyes ? (
              <>
                <path
                  d={`M ${leftEyeX - 5.5} ${eyeY + 2} Q ${leftEyeX} ${eyeY - 6.5} ${leftEyeX + 5.5} ${eyeY + 2}`}
                  fill="none"
                  stroke="#1c1a2e"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
                <path
                  d={`M ${rightEyeX - 5.5} ${eyeY + 2} Q ${rightEyeX} ${eyeY - 6.5} ${rightEyeX + 5.5} ${eyeY + 2}`}
                  fill="none"
                  stroke="#1c1a2e"
                  strokeWidth="4.4"
                  strokeLinecap="round"
                />
              </>
            ) : (
              <>
                <g
                  style={{
                    transformOrigin: `${leftEyeX}px ${eyeY}px`,
                    transform: `scaleY(${eyeScaleY})`,
                    transition: "transform 90ms ease-out",
                  }}
                >
                  <ellipse cx={leftEyeX} cy={eyeY} rx="5.2" ry="6.6" fill="#1c1a2e" />
                  <circle cx={leftEyeX - 1.8} cy={eyeY - 2.4} r="1.9" fill="#fff6e9" />
                </g>
                <g
                  style={{
                    transformOrigin: `${rightEyeX}px ${eyeY}px`,
                    transform: `scaleY(${eyeScaleY})`,
                    transition: "transform 90ms ease-out",
                  }}
                >
                  <ellipse cx={rightEyeX} cy={eyeY} rx="5.2" ry="6.6" fill="#1c1a2e" />
                  <circle cx={rightEyeX - 1.8} cy={eyeY - 2.4} r="1.9" fill="#fff6e9" />
                </g>
              </>
            )}
          </g>

          {/* Subtle expressive mouth */}
          {showMouth && (
            <path
              d={mouthPath}
              fill="none"
              stroke="#1c1a2e"
              strokeWidth={effectiveMood === "speaking" ? "3.8" : "3.2"}
              strokeLinecap="round"
              style={{ transition: "d 140ms ease" }}
            />
          )}
        </g>

        {/* Subtle thinking dots on stage variant */}
        {variant === "stage" && effectiveMood === "thinking" && !isCompact && (
          <g className="vakta-think-dots">
            <circle cx="154" cy="34" r="5" fill="#ffc857" opacity="0.65" />
            <circle cx="168" cy="24" r="6.5" fill="#ffc857" opacity="0.9" />
            <circle cx="182" cy="14" r="4.5" fill="#fff6e9" opacity="0.85" />
          </g>
        )}
      </svg>

      {/* Tiny Thinking Dots Pill */}
      {variant === "stage" && effectiveMood === "thinking" && !isCompact && (
        <div
          aria-hidden="true"
          className="absolute -right-2 -top-1 z-20 flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-2 py-1 shadow-[2px_2px_0px_var(--shadow-hard)]"
        >
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#ffc857] animate-bounce"
            style={{ animationDelay: "0ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#D95D39] animate-bounce"
            style={{ animationDelay: "120ms" }}
          />
          <span
            className="h-1.5 w-1.5 rounded-full bg-[#3A7D5C] animate-bounce"
            style={{ animationDelay: "240ms" }}
          />
        </div>
      )}
    </div>
  );
}
