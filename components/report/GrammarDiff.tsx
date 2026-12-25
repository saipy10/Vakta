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
            className="rounded-md border border-[#D8CBB8] bg-[#FAF6F0] px-2 py-0.5 text-xs font-mono-num text-[#575049]"
          >
            &ldquo;{w}&rdquo;
          </span>
        ))}
      </div>

      {rewrites.length === 0 ? (
        <p className="text-sm text-[#575049]">
          Clean phrasing — no major grammar rewrites needed!
        </p>
      ) : (
        <div className="space-y-3">
          {rewrites.map((rw, idx) => (
            <div
              key={idx}
              className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-3.5 space-y-2"
            >
              <div className="grid grid-cols-1 md:grid-cols-[1fr_auto_1fr] gap-2 items-center">
                <div className="rounded-lg bg-[#D95D39]/10 border border-[#D95D39]/30 px-3 py-2 text-xs sm:text-sm text-[#575049] break-words">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#A83E1E] mb-0.5">
                    You said
                  </span>
                  {rw.youSaid}
                </div>
                <ArrowDown className="h-4 w-4 text-[#1E1B18] mx-auto md:hidden" />
                <ArrowRight className="h-4 w-4 text-[#1E1B18] hidden md:block" />
                <div className="rounded-lg bg-[#3A7D5C]/10 border border-[#3A7D5C]/30 px-3 py-2 text-xs sm:text-sm text-[#1E1B18] font-medium break-words">
                  <span className="block text-[10px] font-bold uppercase tracking-wider text-[#265940] mb-0.5">
                    Better phrasing
                  </span>
                  {rw.betterPhrasing}
                </div>
              </div>
              <p className="text-xs text-[#575049]">{rw.reason}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
