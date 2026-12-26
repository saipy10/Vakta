import React from "react";
import { clsx } from "clsx";

interface ScoreDialProps {
  label: string;
  score: number;
  accent?: string;
  subtitle?: string;
  className?: string;
}

export function ScoreDial({
  label,
  score,
  accent = "#3A7D5C",
  subtitle,
  className,
}: ScoreDialProps) {
  const clamped = Math.max(0, Math.min(100, Math.round(score)));
  const radius = 32;
  const circumference = 2 * Math.PI * radius;
  const offset = circumference - (clamped / 100) * circumference;

  return (
    <div
      className={clsx(
        "paper-card p-3 sm:p-4 flex flex-col items-center text-center",
        className
      )}
    >
      <div className="relative flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20">
        <svg className="w-16 h-16 sm:w-20 sm:h-20 -rotate-90" viewBox="0 0 80 80">
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke="var(--paper-kraft)"
            strokeWidth="7"
          />
          <circle
            cx="40"
            cy="40"
            r={radius}
            fill="none"
            stroke={accent}
            strokeWidth="7"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="absolute font-mono-num text-base sm:text-lg font-bold text-[var(--ink-primary)]">
          {clamped}
        </span>
      </div>
      <div className="mt-2 font-display text-xs sm:text-sm font-bold text-[var(--ink-primary)]">
        {label}
      </div>
      {subtitle && (
        <div className="mt-0.5 text-[11px] text-[var(--ink-body)]">{subtitle}</div>
      )}
    </div>
  );
}
