"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
} from "react";
import type { CharacterId, CharacterMood } from "@/lib/characters";

type Emotion = "listening" | "thinking" | "happy" | "coaching";

interface Expression {
  brows: [left: number, right: number];
  gaze: [x: number, y: number];
  eyes: [left: number, right: number];
  mouth: [width: number, smile: number, opening: number, tilt: number];
}

const neutral: Expression = {
  brows: [0, 0], gaze: [0, 0],
  eyes: [1, 1], mouth: [1, 2.4, 2.3, 0],
};

const expressions: Record<CharacterId, Record<Emotion, Partial<Expression>>> = {
  kabir: {
    // Piercing attention, a skeptical eyebrow, a big cheer, a firm challenge.
    listening: { brows: [-2, -2.5], eyes: [1.08, 1.08], mouth: [0.85, 0, 2, 0] },
    thinking: { brows: [1, -5.5], gaze: [3, -2], eyes: [0.75, 0.95], mouth: [0.7, 0.4, 2, -2.2] },
    happy: { brows: [-3, -4.5], eyes: [0.44, 0.52], mouth: [1.14, 6.5, 12, -1] },
    coaching: { brows: [2.5, -3], eyes: [0.84, 0.91], mouth: [0.94, 0.8, 2.8, -1.8] },
  },
  ritu: {
    // Sympathetic attention, gentle reflection, warm pride, reassurance.
    listening: { brows: [-2.6, -2], gaze: [0, 0.8], eyes: [0.9, 0.9], mouth: [0.88, 2.5, 1.8, 0.3] },
    thinking: { brows: [-2.5, -1], gaze: [-2, -1.6], eyes: [0.86, 0.91], mouth: [0.65, 0.8, 2, 0.8] },
    happy: { brows: [-2.4, -2.4], eyes: [0.48, 0.48], mouth: [1.06, 5.7, 8, 0.2] },
    coaching: { brows: [-3.2, -2.6], gaze: [0.5, 0], eyes: [1.04, 1], mouth: [1, 3.8, 2.9, 0.6] },
  },
  vikram: {
    // Focused attention, analytical scrutiny, restrained approval, resolve.
    listening: { brows: [-0.5, -1.5], eyes: [0.94, 0.94], mouth: [0.86, 0.3, 1.8, 0] },
    thinking: { brows: [1.5, -2.8], gaze: [2.6, -1.2], eyes: [0.69, 0.8], mouth: [0.7, -0.5, 1.9, -1.1] },
    happy: { brows: [-1.1, -2.4], eyes: [0.76, 0.72], mouth: [1.03, 4.5, 5.2, -0.8] },
    coaching: { brows: [1.9, 0.8], eyes: [0.88, 0.88], mouth: [0.9, 0.5, 2.6, -0.4] },
  },
  kavya: {
    // Eager curiosity, a sideways idea, exuberant delight, a playful dare.
    listening: { brows: [-3.6, -4.2], eyes: [1.13, 1.13], mouth: [0.66, 1.5, 3.3, 1.6] },
    thinking: { brows: [-5, 1.2], gaze: [-3.5, -2.5], eyes: [0.96, 0.67], mouth: [0.74, 2.2, 2.3, -2.5] },
    happy: { brows: [-5, -3.7], eyes: [0.38, 0.47], mouth: [1.17, 7, 13, 0.9] },
    coaching: { brows: [-1.2, -5], gaze: [1.2, 0], eyes: [0.72, 1.05], mouth: [1, 3.4, 3.1, 2.8] },
  },
};

export interface CharacterArtProps {
  mood?: CharacterMood;
  mouthOpen?: number;
  excited?: boolean;
  className?: string;
}

export function getExpression(id: CharacterId, mood: CharacterMood, excited: boolean): Expression {
  if (excited || mood === "happy") return { ...neutral, ...expressions[id].happy };
  if (mood === "idle") return neutral;
  const emotion = mood === "speaking" ? "coaching" : mood;
  return { ...neutral, ...expressions[id][emotion] };
}

export function CharacterEye({
  center: [x, y],
  expression,
  side,
  children,
}: {
  center: [x: number, y: number];
  expression: Expression;
  side: 0 | 1;
  children: ReactNode;
}) {
  const [gazeX, gazeY] = expression.gaze;
  const origin = `${x}px ${y}px`;
  return (
    <g
      className="character-feature"
      style={{
        transformOrigin: origin,
        transform: `translate(${gazeX}px, ${gazeY}px) scaleY(${expression.eyes[side]})`,
      }}
    >
      <g className="character-blink" style={{ transformOrigin: origin }}>{children}</g>
    </g>
  );
}

export function CharacterBrow({
  offset,
  children,
}: {
  offset: number;
  children: ReactNode;
}) {
  return (
    <g
      className="character-feature"
      style={{ transform: `translateY(${offset}px)` }}
    >
      {children}
    </g>
  );
}

export function CharacterMouth({
  center: [x, y],
  width,
  size = 1,
  color,
  expression,
  mouthOpen,
}: {
  center: [x: number, y: number];
  width: number;
  size?: number;
  color: string;
  expression: Expression;
  mouthOpen: number;
}) {
  const [widthScale, baseSmile, baseOpening, baseTilt] = expression.mouth;
  const smile = baseSmile * size;
  const tilt = baseTilt * size;
  const speech = Math.max(0, Math.min(1, mouthOpen));
  const targetWidth = width * widthScale * (1 - 0.18 * speech);
  const targetOpening = (baseOpening + 16 * speech) * size;
  const [shape, setShape] = useState(() => [targetWidth, smile, targetOpening, tilt]);
  const current = useRef(shape);
  const destination = useRef(shape);
  const pendingFrame = useRef(0);
  const clipId = useId();

  useEffect(() => {
    destination.current = [targetWidth, smile, targetOpening, tilt];
    if (pendingFrame.current || current.current.every((value, index) => value === destination.current[index])) return;

    let previousTime = performance.now();
    const tick = (time: number) => {
      const smoothing = 1 - Math.exp(-Math.max(1, time - previousTime) / 48);
      previousTime = time;
      const next = current.current.map((value, index) => {
        const end = destination.current[index];
        return Math.abs(end - value) < 0.04 ? end : value + (end - value) * smoothing;
      });
      current.current = next;
      setShape(next);
      pendingFrame.current = next.every((value, index) => value === destination.current[index])
        ? 0
        : requestAnimationFrame(tick);
    };
    pendingFrame.current = requestAnimationFrame(tick);
  }, [targetWidth, smile, targetOpening, tilt]);

  useEffect(() => () => {
    cancelAnimationFrame(pendingFrame.current);
    pendingFrame.current = 0;
  }, []);

  const [span, curve, aperture, slant] = shape;
  const radius = span / 2;
  const left = y - curve - slant;
  const right = y - curve + slant;
  const top = y - aperture * 0.38;
  const bottom = y + aperture * 0.92;
  const mouthPath = [
    `M ${x - radius} ${left}`,
    `C ${x - radius * 0.48} ${top} ${x + radius * 0.48} ${top} ${x + radius} ${right}`,
    `C ${x + radius * 0.59} ${bottom} ${x - radius * 0.59} ${bottom} ${x - radius} ${left} Z`,
  ].join(" ");
  const teethOpacity = Math.max(0, Math.min(1, (aperture / size - 5) / 4));

  return (
    <g className="character-mouth">
      <defs>
        <clipPath id={clipId}><path d={mouthPath} /></clipPath>
      </defs>
      <path d={mouthPath} fill={color} />
      <g clipPath={`url(#${clipId})`} opacity={teethOpacity}>
        <ellipse cx={x} cy={top} rx={radius * 0.76} ry={aperture * 0.32} fill="#fff3e2" />
        <ellipse cx={x} cy={bottom} rx={radius * 0.62} ry={aperture * 0.36} fill="#ca6758" />
      </g>
    </g>
  );
}
