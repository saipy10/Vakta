"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Sparkles,
  PlayCircle,
  Layers,
  Video,
  Award,
  X,
} from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";

const VAKTA_VIDEO_EMBED_URL =
  "https://www.youtube.com/embed/zwqas8V_dus?autoplay=1&rel=0";

export default function StartPage() {
  const [showVideoModal, setShowVideoModal] = useState(false);

  useEffect(() => {
    if (!showVideoModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setShowVideoModal(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [showVideoModal]);

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav showSteps={false} />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-3.5 py-6 sm:px-6 sm:py-12">
        <PaperCard
          variant="layered"
          padding="lg"
          className="w-full text-center space-y-6 sm:space-y-8 py-8 sm:py-14"
        >
          <div className="flex justify-center">
            <CutoutBadge
              tone="terracotta"
              className="text-[11px] sm:text-xs text-center"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              Powered by Sarvam 105B · Saaras · Bulbul
            </CutoutBadge>
          </div>

          <div className="mx-auto max-w-2xl space-y-3 sm:space-y-4">
            <h1 className="font-display text-3xl sm:text-6xl font-bold tracking-tight text-[#1E1B18] leading-[1.12]">
              Speak daily.
              <br />
              Improve daily.
            </h1>
            <p className="text-sm sm:text-lg text-[#575049] leading-relaxed">
              Take a quick speaking test tailored to your audience, uncover
              gaps in hooks, throughlines, and modulation, then build your daily
              speaking habit.
            </p>
          </div>

          {/* Primary Start CTA + What's Vakta Video */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 pt-2">
            <Link
              href="/test"
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#D95D39] px-8 py-3.5 sm:py-4 text-base sm:text-lg font-bold text-white cursor-pointer"
            >
              <span>Start</span>
              <ArrowRight className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={() => setShowVideoModal(true)}
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E09F3E] px-6 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-[#1E1B18] cursor-pointer"
            >
              <PlayCircle className="h-5 w-5" />
              <span>What&apos;s Vakta</span>
            </button>
          </div>

          {/* 3-Step Flow Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t-[1.5px] border-dashed border-[#D8CBB8] text-left">
            <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
                <Layers className="h-4 w-4" />
                Step 1 · Speaking Test
              </div>
              <p className="text-sm font-semibold text-[#1E1B18]">
                Diagnose your delivery
              </p>
              <p className="text-xs text-[#575049]">
                Pick your audience, share a short clip, and check monotony,
                hooks, and throughlines.
              </p>
            </div>

            <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3D5A80]">
                <Video className="h-4 w-4" />
                Step 2 · Daily Habit
              </div>
              <p className="text-sm font-semibold text-[#1E1B18]">
                Record video with outlines
              </p>
              <p className="text-xs text-[#575049]">
                Camera-first recording with live Snapchat-style frame &amp; cue
                outlines.
              </p>
            </div>

            <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3A7D5C]">
                <Award className="h-4 w-4" />
                Step 3 · Scorecard
              </div>
              <p className="text-sm font-semibold text-[#1E1B18]">
                Review &amp; hear feedback
              </p>
              <p className="text-xs text-[#575049]">
                Get WPM, modulation, coverage, grammar rewrites, and spoken
                coaching.
              </p>
            </div>
          </div>
        </PaperCard>
      </main>

      {/* What's Vakta Video Modal */}
      {showVideoModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#1E1B18]/75 p-4 backdrop-blur-sm"
          onClick={() => setShowVideoModal(false)}
          role="dialog"
          aria-modal="true"
          aria-label="What's Vakta Video"
        >
          <div
            className="relative w-full max-w-3xl rounded-2xl border-[2px] border-[#1E1B18] bg-[#FAF6F0] p-3 sm:p-4 shadow-[6px_6px_0px_#1E1B18]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between pb-3 px-1">
              <div className="flex items-center gap-2">
                <PlayCircle className="h-5 w-5 text-[#D95D39]" />
                <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                  What&apos;s Vakta
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShowVideoModal(false)}
                aria-label="Close video"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#1E1B18] bg-white text-[#1E1B18] hover:bg-[#F1E9DC] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="relative w-full overflow-hidden rounded-xl border-[1.5px] border-[#1E1B18] bg-black aspect-video">
              <iframe
                src={VAKTA_VIDEO_EMBED_URL}
                title="What's Vakta"
                className="absolute inset-0 h-full w-full"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
