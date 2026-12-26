import React from "react";
import { CheckCircle2, CircleDashed } from "lucide-react";

interface TopicChecklistProps {
  covered: string[];
  missed: string[];
  coveredEvidence?: { point: string; evidence: string }[];
}

export function TopicChecklist({
  covered,
  missed,
  coveredEvidence,
}: TopicChecklistProps) {
  const evidenceMap = new Map(
    (coveredEvidence || []).map((e) => [e.point.trim(), e.evidence])
  );

  return (
    <div className="space-y-3">
      {covered.length === 0 && (
        <div className="rounded-xl border-[1.5px] border-dashed border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3.5 py-3 text-xs sm:text-sm text-[var(--ink-body)]">
          No key points had enough relevant substance to check off yet.
        </div>
      )}
      {covered.map((item, i) => {
        const evidence = evidenceMap.get(item.trim());
        return (
          <div
            key={`cov-${i}`}
            className="flex items-start gap-2.5 rounded-xl border-[1.5px] border-[#3A7D5C]/40 bg-[#3A7D5C]/8 px-3.5 py-2.5"
          >
            <CheckCircle2 className="h-4.5 w-4.5 text-[#3A7D5C] dark:text-[#7AD1A3] shrink-0 mt-0.5" />
            <div className="space-y-0.5 min-w-0 flex-1 break-words">
              <span className="text-sm font-medium text-[var(--ink-primary)]">{item}</span>
              {evidence && (
                <p className="text-xs text-[#3A7D5C] dark:text-[#7AD1A3] leading-snug">
                  Substance: {evidence}
                </p>
              )}
            </div>
          </div>
        );
      })}
      {missed.map((item, i) => (
        <div
          key={`mis-${i}`}
          className="flex items-start gap-2.5 rounded-xl border-[1.5px] border-[#E09F3E]/60 bg-[#E09F3E]/10 px-3.5 py-2.5"
        >
          <CircleDashed className="h-4.5 w-4.5 text-[#B57414] dark:text-[#F0BA65] shrink-0 mt-0.5" />
          <div className="min-w-0 flex-1 break-words">
            <span className="text-sm text-[var(--ink-primary)]">{item}</span>
            <span className="ml-2 text-[11px] font-semibold uppercase tracking-wide text-[#8C5B0E] dark:text-[#F0BA65]">
              Missed
            </span>
          </div>
        </div>
      ))}
    </div>
  );
}
