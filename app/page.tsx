"use client";

import React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Sparkles,
  PlayCircle,
  Layers,
  Video,
  Award,
} from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { createDemoScorecard } from "@/lib/topics";
import { saveScorecard } from "@/lib/storage";

export default function StartPage() {
  const router = useRouter();

  const handleLaunchDemo = () => {
    const demo = createDemoScorecard();
    saveScorecard(demo);
    router.push(`/report/${demo.id}`);
  };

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
            <CutoutBadge tone="terracotta" className="text-[11px] sm:text-xs text-center">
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
              Pick a topic capsule, record a 3-minute video with live outline
              guides, and get instant AI coaching on your voice, framing, and
              clarity.
            </p>
          </div>

          {/* Primary Start CTA + Sample Demo */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 sm:gap-4 pt-2">
            <Link
              href="/topics"
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#D95D39] px-8 py-3.5 sm:py-4 text-base sm:text-lg font-bold text-white cursor-pointer"
            >
              <span>Start</span>
              <ArrowRight className="h-5 w-5" />
            </Link>

            <button
              type="button"
              onClick={handleLaunchDemo}
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-2xl bg-[#E09F3E] px-6 py-3.5 sm:py-4 text-sm sm:text-base font-bold text-[#1E1B18] cursor-pointer"
            >
              <PlayCircle className="h-5 w-5" />
              <span>1-Click Sample Demo</span>
            </button>
          </div>

          {/* 3-Step Flow Preview */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-6 border-t-[1.5px] border-dashed border-[#D8CBB8] text-left">
            <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
                <Layers className="h-4 w-4" />
                Step 1 · Topic Capsules
              </div>
              <p className="text-sm font-semibold text-[#1E1B18]">
                Choose a topic capsule
              </p>
              <p className="text-xs text-[#575049]">
                Browse tech, finance, product, leadership, or enter your own.
              </p>
            </div>

            <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3D5A80]">
                <Video className="h-4 w-4" />
                Step 2 · Snap Studio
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
    </div>
  );
}
