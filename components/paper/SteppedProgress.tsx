import React from "react";
import { clsx } from "clsx";

interface SteppedProgressProps {
  currentStep: 1 | 2 | 3 | 4;
}

const STEPS = [
  { num: 1, label: "Topic" },
  { num: 2, label: "Studio" },
  { num: 3, label: "Analyze" },
  { num: 4, label: "Scorecard" },
];

export function SteppedProgress({ currentStep }: SteppedProgressProps) {
  return (
    <div className="flex items-center gap-1 sm:gap-2">
      {STEPS.map((s, idx) => {
        const isDone = s.num < currentStep;
        const isCurrent = s.num === currentStep;
        return (
          <React.Fragment key={s.num}>
            <div
              className={clsx(
                "flex items-center gap-1 sm:gap-1.5 rounded-full border-[1.5px] px-2 sm:px-2.5 py-0.5 sm:py-1 text-[11px] sm:text-xs font-semibold whitespace-nowrap transition-colors",
                isCurrent
                  ? "bg-[#D95D39] text-[#FFFFFF] border-[var(--ink-outline)] shadow-[2px_2px_0px_var(--shadow-hard)]"
                  : isDone
                  ? "bg-[#3A7D5C] text-[#FFFFFF] border-[var(--ink-outline)]"
                  : "bg-[var(--paper-kraft)] text-[var(--ink-body)] border-[var(--border-warm)]"
              )}
            >
              <span className="font-mono-num">{s.num}</span>
              <span className={clsx(isCurrent ? "inline" : "hidden sm:inline")}>
                {s.label}
              </span>
            </div>
            {idx < STEPS.length - 1 && (
              <div
                className={clsx(
                  "h-[2px] w-2.5 sm:w-5 shrink-0",
                  s.num < currentStep ? "bg-[#3A7D5C]" : "bg-[var(--border-warm)]"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
