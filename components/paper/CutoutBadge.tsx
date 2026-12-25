import React from "react";
import { clsx } from "clsx";

type BadgeTone = "terracotta" | "sage" | "mustard" | "slate" | "kraft" | "ink";

const TONE_MAP: Record<BadgeTone, string> = {
  terracotta: "bg-[#D95D39]/12 text-[#A83E1E] border-[#D95D39]",
  sage: "bg-[#3A7D5C]/12 text-[#265940] border-[#3A7D5C]",
  mustard: "bg-[#E09F3E]/18 text-[#8C5B0E] border-[#E09F3E]",
  slate: "bg-[#3D5A80]/12 text-[#2B4260] border-[#3D5A80]",
  kraft: "bg-[#F1E9DC] text-[#575049] border-[#1E1B18]",
  ink: "bg-[#1E1B18] text-[#FAF6F0] border-[#1E1B18]",
};

interface CutoutBadgeProps {
  tone?: BadgeTone;
  children: React.ReactNode;
  className?: string;
}

export function CutoutBadge({
  tone = "kraft",
  children,
  className,
}: CutoutBadgeProps) {
  return (
    <span
      className={clsx(
        "inline-flex items-center gap-1.5 rounded-full border-[1.5px] px-3 py-0.5 text-xs font-semibold tracking-wide",
        TONE_MAP[tone],
        className
      )}
    >
      {children}
    </span>
  );
}
