import React from "react";
import {
  Compass,
  Zap,
  Layers,
  Flag,
  Sparkles,
  AlertTriangle,
  Quote,
} from "lucide-react";
import {
  ClosingAnalysis,
  HookAnalysis,
  RhetoricMetrics,
  StructureAnalysis,
  ThroughlineAnalysis,
} from "@/lib/types";
import { CutoutBadge } from "@/components/paper/CutoutBadge";

interface SpeakingCraftPanelProps {
  throughline?: ThroughlineAnalysis;
  hookAnalysis?: HookAnalysis;
  structureAnalysis?: StructureAnalysis;
  closingAnalysis?: ClosingAnalysis;
  rhetoric?: RhetoricMetrics;
}

const HOOK_LABELS: Record<HookAnalysis["type"], string> = {
  "curiosity-gap": "Curiosity Gap",
  statistic: "Startling Stat",
  story: "In-Medias-Res Story",
  question: "Provocative Question",
  "bold-claim": "Bold Claim",
  "what-if": "What-If Scenario",
  "throat-clearing": "Throat-Clearing",
  none: "No Clear Hook",
};

const CLOSING_LABELS: Record<ClosingAnalysis["type"], string> = {
  callback: "Hook Callback",
  "call-to-action": "Call to Action",
  "quotable-line": "Quotable Line",
  summary: "Summary Close",
  "trail-off": "Trail-Off",
  abrupt: "Abrupt Ending",
};

export function SpeakingCraftPanel({
  throughline,
  hookAnalysis,
  structureAnalysis,
  closingAnalysis,
  rhetoric,
}: SpeakingCraftPanelProps) {
  return (
    <div className="space-y-4">
      {/* Throughline Spine (Chris Anderson / TED <= 15-word rule) */}
      {throughline && (
        <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
              <Compass className="h-4 w-4 shrink-0" />
              Throughline (Central Spine)
            </span>
            <div className="flex items-center gap-2">
              <CutoutBadge
                tone={
                  throughline.isFocused && throughline.wordCount <= 15
                    ? "sage"
                    : "mustard"
                }
              >
                {throughline.wordCount} words · Target ≤ 15
              </CutoutBadge>
            </div>
          </div>
          <p className="font-display text-base sm:text-lg font-bold text-[#1E1B18] leading-snug flex items-start gap-2">
            <Quote className="h-4 w-4 shrink-0 mt-1 text-[#8A8177]" />
            <span>{throughline.statement}</span>
          </p>
          {throughline.tangentNote && (
            <div className="flex items-start gap-2 rounded-lg border border-[#E09F3E]/60 bg-[#E09F3E]/12 px-3 py-2 text-xs text-[#7A4F0C]">
              <AlertTriangle className="h-3.5 w-3.5 shrink-0 mt-0.5" />
              <span>{throughline.tangentNote}</span>
            </div>
          )}
        </div>
      )}

      {/* Hook / Structure / Closing Arc */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
        {hookAnalysis && (
          <div className="rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                <Zap className="h-3.5 w-3.5 text-[#D95D39]" />
                Opening Hook
              </span>
              <CutoutBadge
                tone={
                  hookAnalysis.type === "throat-clearing" ||
                  hookAnalysis.type === "none"
                    ? "terracotta"
                    : "slate"
                }
              >
                {HOOK_LABELS[hookAnalysis.type] ?? hookAnalysis.type}
              </CutoutBadge>
            </div>
            <div className="text-xs font-semibold text-[#1E1B18]">
              {hookAnalysis.verdict}
            </div>
            <p className="text-xs text-[#575049] leading-relaxed">
              {hookAnalysis.feedback}
            </p>
            <div className="flex flex-wrap gap-1.5 pt-0.5 text-[10px] font-bold uppercase tracking-wide">
              <span
                className={
                  hookAnalysis.openLoopClosed
                    ? "rounded-md bg-[#3A7D5C]/15 text-[#265940] px-2 py-0.5"
                    : "rounded-md bg-[#E09F3E]/20 text-[#8C5B0E] px-2 py-0.5"
                }
              >
                {hookAnalysis.openLoopClosed ? "Loop Closed" : "Loop Open"}
              </span>
              {hookAnalysis.wastedOpeningWords && (
                <span className="rounded-md bg-[#D95D39]/15 text-[#A83E1E] px-2 py-0.5">
                  Trim Intro Filler
                </span>
              )}
            </div>
          </div>
        )}

        {structureAnalysis && (
          <div className="rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                <Layers className="h-3.5 w-3.5 text-[#3D5A80]" />
                Point Structure
              </span>
              <CutoutBadge
                tone={
                  structureAnalysis.frameworkDetected === "Unstructured"
                    ? "mustard"
                    : "sage"
                }
              >
                {structureAnalysis.frameworkDetected}
              </CutoutBadge>
            </div>
            <p className="text-xs text-[#1E1B18] leading-relaxed">
              {structureAnalysis.flowFeedback}
            </p>
            <p className="text-[11px] text-[#575049] leading-relaxed">
              <strong className="text-[#1E1B18]">Contrast:</strong>{" "}
              {structureAnalysis.sparklineContrast}
            </p>
            {structureAnalysis.signpostsFound.length > 0 && (
              <div className="flex flex-wrap gap-1 pt-0.5">
                {structureAnalysis.signpostsFound.slice(0, 5).map((sp, i) => (
                  <span
                    key={i}
                    className="rounded-md border border-[#D8CBB8] bg-white px-1.5 py-0.5 text-[10px] font-mono-num text-[#575049]"
                  >
                    {sp}
                  </span>
                ))}
              </div>
            )}
          </div>
        )}

        {closingAnalysis && (
          <div className="rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] p-3.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-1.5">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                <Flag className="h-3.5 w-3.5 text-[#3A7D5C]" />
                Closing Arc
              </span>
              <CutoutBadge
                tone={
                  closingAnalysis.type === "trail-off" ||
                  closingAnalysis.type === "abrupt"
                    ? "terracotta"
                    : "sage"
                }
              >
                {CLOSING_LABELS[closingAnalysis.type] ?? closingAnalysis.type}
              </CutoutBadge>
            </div>
            <div className="text-xs font-semibold text-[#1E1B18]">
              {closingAnalysis.verdict}
            </div>
            <p className="text-xs text-[#575049] leading-relaxed">
              {closingAnalysis.feedback}
            </p>
          </div>
        )}
      </div>

      {/* Rhetoric, Persuasion Triangle & Hedging */}
      {rhetoric && (
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3.5">
          {/* Ethos / Pathos / Logos */}
          <div className="md:col-span-6 rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] p-3.5 space-y-2.5">
            <div className="text-[11px] font-bold uppercase tracking-wider text-[#575049]">
              Persuasion Balance (Ethos · Pathos · Logos)
            </div>
            <div className="space-y-2">
              {[
                { label: "Ethos (Credibility)", val: rhetoric.ethosPathosLogos.ethos, color: "#3D5A80" },
                { label: "Pathos (Emotion)", val: rhetoric.ethosPathosLogos.pathos, color: "#D95D39" },
                { label: "Logos (Logic)", val: rhetoric.ethosPathosLogos.logos, color: "#3A7D5C" },
              ].map((bar) => (
                <div key={bar.label} className="space-y-0.5">
                  <div className="flex justify-between text-[11px] font-semibold text-[#1E1B18]">
                    <span>{bar.label}</span>
                    <span className="font-mono-num">{Math.round(bar.val)}/100</span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-[#E8DFD1] overflow-hidden">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.max(0, Math.min(100, bar.val))}%`,
                        backgroundColor: bar.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
            <p className="text-[11px] text-[#575049] leading-relaxed">
              {rhetoric.ethosPathosLogos.note}
            </p>
          </div>

          {/* Concreteness, Devices & Hedging */}
          <div className="md:col-span-6 rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] p-3.5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[#575049]">
                <Sparkles className="h-3.5 w-3.5 text-[#E09F3E]" />
                Rhetoric &amp; Specificity
              </span>
              <CutoutBadge tone={rhetoric.concretenessScore >= 70 ? "sage" : "mustard"}>
                Concreteness {rhetoric.concretenessScore}/100
              </CutoutBadge>
            </div>

            <div className="space-y-1.5">
              <div className="text-[10px] font-bold uppercase tracking-wider text-[#575049]">
                Devices Used
              </div>
              {rhetoric.devicesFound.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {rhetoric.devicesFound.map((d, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-[#3A7D5C]/35 bg-[#3A7D5C]/10 px-2 py-0.5 text-xs font-semibold text-[#265940]"
                    >
                      {d}
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#575049]">
                  No distinct rhetorical devices detected — try adding contrast, a rhetorical question, or an analogy.
                </p>
              )}
            </div>

            <div className="space-y-1.5 pt-1 border-t border-dashed border-[#D8CBB8]">
              <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-wider text-[#575049]">
                <span>Hedging Phrases</span>
                <span className="font-mono-num text-[#1E1B18]">
                  {rhetoric.hedgingWordCount}
                  {rhetoric.hedgingPercentage !== undefined
                    ? ` (${rhetoric.hedgingPercentage}%)`
                    : ""}
                </span>
              </div>
              {rhetoric.hedgingWordsFound.length > 0 ? (
                <div className="flex flex-wrap gap-1.5">
                  {rhetoric.hedgingWordsFound.map((w, i) => (
                    <span
                      key={i}
                      className="rounded-md border border-[#E09F3E]/50 bg-[#E09F3E]/12 px-2 py-0.5 text-xs font-mono-num text-[#7A4F0C]"
                    >
                      &ldquo;{w}&rdquo;
                    </span>
                  ))}
                </div>
              ) : (
                <p className="text-xs text-[#3A7D5C] font-medium">
                  Decisive phrasing — no hedging detected!
                </p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
