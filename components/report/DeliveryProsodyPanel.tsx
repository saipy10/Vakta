import React from "react";
import { Activity, Mic, PauseCircle, Volume2, TrendingUp, AlertCircle } from "lucide-react";
import { AcousticMetrics, RhetoricMetrics } from "@/lib/types";
import { CutoutBadge } from "@/components/paper/CutoutBadge";

interface DeliveryProsodyPanelProps {
  acoustic: AcousticMetrics;
  fillerWordCount: number;
  rhetoric?: RhetoricMetrics;
}

function clampPct(value: number, max: number): number {
  return Math.max(0, Math.min(100, (value / max) * 100));
}

export function DeliveryProsodyPanel({
  acoustic,
  fillerWordCount,
  rhetoric,
}: DeliveryProsodyPanelProps) {
  const pausePct = Math.round(acoustic.pauseRatio * 100);
  const wpmIdeal = acoustic.wpm >= 120 && acoustic.wpm <= 155;
  const pauseIdeal = pausePct >= 15 && pausePct <= 25;
  const minutes = Math.max(acoustic.durationSeconds / 60, 0.1);
  const fillerRate =
    acoustic.fillerRatePerMin ?? Number((fillerWordCount / minutes).toFixed(1));
  const fillerGood = fillerRate <= 5;
  const uptalkPct = Math.round((acoustic.uptalkRatio ?? 0) * 100);

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {/* Pace (WPM) with ideal zone bar */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <Activity className="h-3.5 w-3.5 text-[#3D5A80] dark:text-[#93B4DC]" />
              Speaking Pace
            </span>
            <CutoutBadge tone={wpmIdeal ? "sage" : "mustard"}>
              {wpmIdeal ? "Ideal" : acoustic.wpm > 155 ? "Fast" : "Slow"}
            </CutoutBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {acoustic.wpm} <span className="text-xs font-semibold text-[var(--ink-body)]">WPM</span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">Target: 120–150</span>
          </div>
          <div className="relative h-2.5 w-full rounded-full bg-[var(--border-warm)] overflow-hidden">
            {/* Ideal zone 120-150 out of 60-220 range */}
            <div
              className="absolute top-0 bottom-0 bg-[#3A7D5C]/30"
              style={{ left: "37.5%", width: "18.75%" }}
            />
            <div
              className="absolute top-0 bottom-0 w-1.5 rounded-full bg-[var(--ink-primary)]"
              style={{
                left: `calc(${clampPct(acoustic.wpm - 60, 160)}% - 3px)`,
              }}
            />
          </div>
          {acoustic.paceSwingRatio !== undefined && (
            <div className="text-[11px] text-[var(--ink-body)]">
              Tempo &amp; energy swing: <strong className="font-mono-num text-[var(--ink-primary)]">{acoustic.paceSwingRatio}/100</strong>
            </div>
          )}
        </div>

        {/* Pause Ratio & Buckets */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <PauseCircle className="h-3.5 w-3.5 text-[#3A7D5C] dark:text-[#7AD1A3]" />
              Pause Craft
            </span>
            <CutoutBadge tone={pauseIdeal ? "sage" : "mustard"}>
              {pauseIdeal ? "Balanced" : pausePct < 15 ? "Rushed" : "Choppy"}
            </CutoutBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {pausePct}% <span className="text-xs font-semibold text-[var(--ink-body)]">silent</span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">Target: 15–25%</span>
          </div>
          <div className="flex flex-wrap gap-1.5 pt-0.5 text-[11px] font-mono-num">
            {acoustic.microPauseCount !== undefined ? (
              <>
                <span className="rounded-md border border-[var(--border-warm)] bg-[var(--paper-card)] px-2 py-0.5 text-[var(--ink-primary)]">
                  Micro 0.2–0.5s: <strong>{acoustic.microPauseCount}</strong>
                </span>
                <span className="rounded-md border border-[#3A7D5C]/40 bg-[#3A7D5C]/10 px-2 py-0.5 text-[#265940] dark:text-[#7AD1A3]">
                  Macro 1–2s: <strong>{acoustic.macroPauseCount ?? 0}</strong>
                </span>
                <span
                  className={
                    (acoustic.awkwardPauseCount ?? 0) > 0
                      ? "rounded-md border border-[#D95D39]/50 bg-[#D95D39]/10 px-2 py-0.5 text-[#A83E1E] dark:text-[#F29479]"
                      : "rounded-md border border-[var(--border-warm)] bg-[var(--paper-card)] px-2 py-0.5 text-[var(--ink-body)]"
                  }
                >
                  &gt;2.5s: <strong>{acoustic.awkwardPauseCount ?? 0}</strong>
                </span>
              </>
            ) : (
              <span className="rounded-md border border-[var(--border-warm)] bg-[var(--paper-card)] px-2 py-0.5 text-[var(--ink-primary)]">
                Distinct pauses: <strong>{acoustic.silenceCount}</strong>
              </span>
            )}
          </div>
        </div>

        {/* Pitch Expressiveness (Semitones) */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <TrendingUp className="h-3.5 w-3.5 text-[#E09F3E]" />
              Pitch Range
            </span>
            <CutoutBadge
              tone={
                acoustic.pitchModulation >= 65
                  ? "sage"
                  : acoustic.pitchModulation >= 45
                  ? "mustard"
                  : "terracotta"
              }
            >
              {acoustic.pitchModulation >= 65
                ? "Dynamic"
                : acoustic.pitchModulation >= 45
                ? "Moderate"
                : "Flat"}
            </CutoutBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {acoustic.pitchRangeSemitones !== undefined
                ? `${acoustic.pitchRangeSemitones}`
                : acoustic.pitchModulation}{" "}
              <span className="text-xs font-semibold text-[var(--ink-body)]">
                {acoustic.pitchRangeSemitones !== undefined ? "st" : "/100"}
              </span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">
              {acoustic.pitchRangeSemitones !== undefined
                ? "Target: 12–24 st"
                : "Semitone normalized"}
            </span>
          </div>
          <div className="text-[11px] text-[var(--ink-body)] flex flex-wrap items-center justify-between gap-1">
            {acoustic.pitchStdSemitones !== undefined && (
              <span>
                F₀ variance: <strong className="font-mono-num text-[var(--ink-primary)]">{acoustic.pitchStdSemitones} st</strong>
              </span>
            )}
            <span>
              Uptalk: <strong className={uptalkPct > 30 ? "font-mono-num text-[#A83E1E] dark:text-[#F29479]" : "font-mono-num text-[var(--ink-primary)]"}>{uptalkPct}%</strong>
            </span>
          </div>
        </div>

        {/* Filler Rate */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <AlertCircle className="h-3.5 w-3.5 text-[#D95D39]" />
              Filler Rate
            </span>
            <CutoutBadge tone={fillerGood ? "sage" : fillerRate <= 10 ? "mustard" : "terracotta"}>
              {fillerGood ? "Clean" : fillerRate <= 10 ? "Watch" : "High"}
            </CutoutBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {fillerRate} <span className="text-xs font-semibold text-[var(--ink-body)]">/ min</span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">Target: ≤ 5/min</span>
          </div>
          <div className="text-[11px] text-[var(--ink-body)]">
            {acoustic.fillerPercentage !== undefined ? (
              <>
                <strong className="font-mono-num text-[var(--ink-primary)]">{acoustic.fillerPercentage}%</strong> of words{" "}
                <span className="text-[var(--ink-muted)]">(target ≤ 1.3%)</span>
              </>
            ) : (
              <>Total fillers: <strong className="font-mono-num text-[var(--ink-primary)]">{fillerWordCount}</strong></>
            )}
          </div>
        </div>

        {/* Volume Dynamics (dB) */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <Volume2 className="h-3.5 w-3.5 text-[#3D5A80] dark:text-[#93B4DC]" />
              Volume Dynamics
            </span>
            <CutoutBadge
              tone={
                (acoustic.volumeRangeDb ?? 0) >= 5 || acoustic.volumeVariance >= 60
                  ? "sage"
                  : "mustard"
              }
            >
              {(acoustic.volumeRangeDb ?? 0) >= 5 || acoustic.volumeVariance >= 60
                ? "Expressive"
                : "Even"}
            </CutoutBadge>
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {acoustic.volumeRangeDb !== undefined
                ? `${acoustic.volumeRangeDb}`
                : acoustic.volumeVariance}{" "}
              <span className="text-xs font-semibold text-[var(--ink-body)]">
                {acoustic.volumeRangeDb !== undefined ? "dB" : "/100"}
              </span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">
              {acoustic.volumeRangeDb !== undefined ? "Target: 5–12 dB" : "RMS variance"}
            </span>
          </div>
          <div className="h-2.5 w-full rounded-full bg-[var(--border-warm)] overflow-hidden">
            <div
              className="h-full rounded-full bg-[#3D5A80]"
              style={{
                width: `${clampPct(
                  acoustic.volumeRangeDb !== undefined
                    ? acoustic.volumeRangeDb
                    : acoustic.volumeVariance,
                  acoustic.volumeRangeDb !== undefined ? 15 : 100
                )}%`,
              }}
            />
          </div>
        </div>

        {/* Lexical & Sentence Clarity */}
        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              <Mic className="h-3.5 w-3.5 text-[#3A7D5C] dark:text-[#7AD1A3]" />
              Language Density
            </span>
            {rhetoric?.lexicalDiversity !== undefined && (
              <CutoutBadge tone={rhetoric.lexicalDiversity >= 65 ? "sage" : "mustard"}>
                MATTR {rhetoric.lexicalDiversity}%
              </CutoutBadge>
            )}
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
              {rhetoric?.avgSentenceLength !== undefined
                ? `${rhetoric.avgSentenceLength}`
                : "—"}{" "}
              <span className="text-xs font-semibold text-[var(--ink-body)]">words/sent</span>
            </span>
            <span className="text-[11px] text-[var(--ink-body)]">Punchy: 12–20</span>
          </div>
          <div className="text-[11px] text-[var(--ink-body)]">
            {rhetoric?.hedgingPercentage !== undefined ? (
              <>
                Hedging: <strong className="font-mono-num text-[var(--ink-primary)]">{rhetoric.hedgingPercentage}%</strong> ({rhetoric.hedgingWordCount} phrases)
              </>
            ) : (
              "Vocab variety & sentence rhythm"
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
