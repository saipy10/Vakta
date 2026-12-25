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
                  ? "bg-[#D95D39] text-[#FFFFFF] border-[#1E1B18] shadow-[2px_2px_0px_#1E1B18]"
                  : isDone
                  ? "bg-[#3A7D5C] text-[#FFFFFF] border-[#1E1B18]"
                  : "bg-[#F1E9DC] text-[#575049] border-[#D8CBB8]"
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
                  s.num < currentStep ? "bg-[#3A7D5C]" : "bg-[#D8CBB8]"
                )}
              />
            )}
          </React.Fragment>
        );
      })}
    </div>
  );
}
