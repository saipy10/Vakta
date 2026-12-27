"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Flame, Mic2, Trophy, ArrowRight, Trash2 } from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { CharacterAvatar } from "@/components/character/CharacterAvatar";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { getCharacter } from "@/lib/characters";
import {
  calculateStreakDays,
  deleteVideoBlob,
  loadScorecards,
} from "@/lib/storage";
import { AnalysisScorecard } from "@/lib/types";

export default function HistoryPage() {
  const [scorecards, setScorecards] = useState<AnalysisScorecard[]>([]);

  useEffect(() => {
    setScorecards(loadScorecards());
  }, []);

  const streak = calculateStreakDays(scorecards);
  const avgScore =
    scorecards.length > 0
      ? Math.round(
          scorecards.reduce((acc, s) => acc + s.scores.overallReadiness, 0) /
            scorecards.length
        )
      : 0;

  const handleDelete = async (id: string) => {
    const next = scorecards.filter((s) => s.id !== id);
    setScorecards(next);
    localStorage.setItem("vakta_scorecards_v1", JSON.stringify(next));
    await deleteVideoBlob(id);
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-7">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
              Your Speaking Progress
            </h1>
            <p className="text-sm text-[var(--ink-body)]">
              Stored locally in your browser via localStorage & IndexedDB.
            </p>
          </div>
          <Link
            href="/"
            className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-sm font-bold text-white"
          >
            <Mic2 className="h-4 w-4" />
            <span>New Practice Session</span>
          </Link>
        </div>

        {/* Summary Stats */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <PaperCard variant="kraft" className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[#D95D39] text-white">
              <Flame className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                {streak} {streak === 1 ? "day" : "days"}
              </div>
              <div className="text-xs font-semibold text-[var(--ink-body)]">
                Daily Speaking Streak
              </div>
            </div>
          </PaperCard>

          <PaperCard variant="kraft" className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[#3A7D5C] text-white">
              <Trophy className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                {avgScore}/100
              </div>
              <div className="text-xs font-semibold text-[var(--ink-body)]">
                Average Readiness
              </div>
            </div>
          </PaperCard>

          <PaperCard variant="kraft" className="flex items-center gap-4">
            <div className="flex h-12 w-12 items-center justify-center rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[#3D5A80] text-white">
              <Mic2 className="h-6 w-6" />
            </div>
            <div>
              <div className="font-mono-num text-2xl font-bold text-[var(--ink-primary)]">
                {scorecards.length}
              </div>
              <div className="text-xs font-semibold text-[var(--ink-body)]">
                Total Recorded Takes
              </div>
            </div>
          </PaperCard>
        </section>

        {/* Past Recordings List */}
        {scorecards.length === 0 ? (
          <PaperCard padding="lg" className="text-center space-y-3">
            <div className="flex justify-center pb-1">
              <VaktaMascot size="lg" mood="waving" />
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
              No recordings yet
            </h2>
            <p className="text-sm text-[var(--ink-body)]">
              Pick a coach on the home page and read your first set of lines
              aloud to start tracking progress.
            </p>
          </PaperCard>
        ) : (
          <div className="space-y-3">
            {scorecards.map((item) => (
              <PaperCard
                key={item.id}
                padding="sm"
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 sm:gap-4"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    {item.characterId ? (
                      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] pl-0.5 pr-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                        <CharacterAvatar
                          characterId={item.characterId}
                          size="xs"
                          showHalo={false}
                          className="h-4.5 w-4.5"
                        />
                        {getCharacter(item.characterId).name}
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] pl-0.5 pr-2 py-0.5 text-[11px] font-bold text-[var(--ink-primary)]">
                        <VaktaMascot
                          size="xs"
                          variant="badge"
                          mood="idle"
                          interactive={false}
                          trackCursor={false}
                          className="!h-4.5 !w-4.5"
                        />
                        Vakta
                      </span>
                    )}
                    <CutoutBadge tone="slate">{item.domain}</CutoutBadge>
                    {item.audience && (
                      <CutoutBadge tone="kraft">{item.audience}</CutoutBadge>
                    )}
                    {item.isDemo && <CutoutBadge tone="mustard">Demo</CutoutBadge>}
                    <span className="text-xs font-mono-num text-[var(--ink-body)]">
                      {new Date(item.createdAt).toLocaleDateString()} ·{" "}
                      {item.acoustic.wpm} WPM
                    </span>
                  </div>
                  <h3 className="font-display text-base sm:text-lg font-bold text-[var(--ink-primary)] break-words">
                    {item.topicTitle}
                  </h3>
                </div>

                <div className="flex items-center justify-between sm:justify-end gap-2.5 sm:gap-3 w-full sm:w-auto shrink-0">
                  <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3 py-1.5 font-mono-num text-sm font-bold text-[#3A7D5C] dark:text-[#7AD1A3]">
                    {item.scores.overallReadiness}/100
                  </div>

                  <div className="flex items-center gap-2">
                    <Link
                      href={`/report/${item.id}`}
                      className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[var(--paper-card)] px-3.5 py-2 text-xs sm:text-sm font-bold text-[var(--ink-primary)] whitespace-nowrap"
                    >
                      <span>View Report</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </Link>

                    <button
                      type="button"
                      onClick={() => handleDelete(item.id)}
                      aria-label="Delete recording"
                      className="rounded-lg border border-[var(--border-warm)] p-2 text-[var(--ink-body)] hover:border-[#D95D39] hover:text-[#D95D39] transition-colors cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </PaperCard>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
