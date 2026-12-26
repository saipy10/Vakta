import React from "react";
import { ArrowDown, ArrowRight } from "lucide-react";
import { GrammarRewrite } from "@/lib/types";
import { CutoutBadge } from "@/components/paper/CutoutBadge";

interface GrammarDiffProps {
  fillerWordCount: number;
  fillerWordsFound: string[];
  rewrites: GrammarRewrite[];
}

export function GrammarDiff({
  fillerWordCount,
  fillerWordsFound,
  rewrites,
}: GrammarDiffProps) {
  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <CutoutBadge tone={fillerWordCount > 4 ? "terracotta" : "sage"}>
          Filler words: {fillerWordCount}
        </CutoutBadge>
        {fillerWordsFound.map((w, i) => (
          <span
            key={i}
            className="rounded-md border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2 py-0.5 text-xs font-mono-num text-[var(--ink-body)]"
          >
            &ldquo;{w}&rdquo;
          </span>
        ))}
      </div>

      {rewrites.length === 0 ? (
        <p className="text-sm text-[var(--ink-body)]">
          Clean phrasing — no major grammar rewrites needed!
        </p>
      ) : (
        <div className="space-y-3">
          {rewrites.map((rw, idx) => (
            <div
              key={idx}
              className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-3.5 space-y-2"
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2 items-center">
                <div className="rounded-lg bg-[#D95D39]/10 border border-[#D95D39]/30 px-3 py-2 text-xs sm:text-sm text-[var(--ink-body)] break-words">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A83E1E] dark:text-[#F29479] mb-0.5">
                    You said
                  </span>
                  {rw.youSaid}
                </div>
                <ArrowDown className="h-4 w-4 text-[var(--ink-primary)] mx-auto md:hidden" />
                <ArrowRight className="h-4 w-4 text-[var(--ink-primary)] hidden md:block" />
                <div className="rounded-lg bg-[#3A7D5C]/10 border border-[#3A7D5C]/30 px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] font-medium break-words">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#265940] dark:text-[#7AD1A3] mb-0.5">
                    Better phrasing
                  </span>
                  {rw.betterPhrasing}
                </div>
              </div>
              <p className="text-xs text-[var(--ink-body)]">{rw.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
