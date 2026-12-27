"use client";

import React, { useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import Link from "next/link";
import {
  RotateCcw,
  CheckSquare,
  MessageSquareQuote,
  Sparkles,
  FileText,
  Gauge,
  ArrowLeft,
  VideoOff,
  AlertTriangle,
  Brain,
  Compass,
  Activity,
  Languages,
  Loader2,
  Globe,
  Download,
  Clapperboard,
} from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { ScoreDial } from "@/components/report/ScoreDial";
import { TopicChecklist } from "@/components/report/TopicChecklist";
import { GrammarDiff } from "@/components/report/GrammarDiff";
import { CoachAudioPlayer } from "@/components/report/CoachAudioPlayer";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { DeliveryProsodyPanel } from "@/components/report/DeliveryProsodyPanel";
import { SpeakingCraftPanel } from "@/components/report/SpeakingCraftPanel";
import { getToastmastersBand } from "@/lib/audio-metrics";
import {
  loadScorecardById,
  loadVideoBlob,
  saveActiveTopic,
  saveScorecard,
} from "@/lib/storage";
import { createDemoScorecard } from "@/lib/topics";
import { AnalysisScorecard, SpeechLanguage } from "@/lib/types";

interface TranslatedReportView {
  transcript: string;
  coachSummaryText: string;
  actionableImprovements: string[];
  rewrites: { youSaid: string; betterPhrasing: string; reason: string }[];
}

const REPORT_LANG_OPTIONS: { code: "original" | SpeechLanguage; label: string }[] = [
  { code: "original", label: "Original" },
  { code: "en-IN", label: "English" },
];

export default function ReportPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [scorecard, setScorecard] = useState<AnalysisScorecard | null>(null);
  const [videoUrl, setVideoUrl] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [viewLang, setViewLang] = useState<"original" | SpeechLanguage>("original");
  const [translations, setTranslations] = useState<
    Partial<Record<SpeechLanguage, TranslatedReportView>>
  >({});
  const [translating, setTranslating] = useState(false);
  const [translateError, setTranslateError] = useState<string | null>(null);

  useEffect(() => {
    const id = params?.id;
    if (!id) return;

    let card = loadScorecardById(id);
    if (!card && id === "demo-rate-limiter-01") {
      card = createDemoScorecard();
      saveScorecard(card);
    }
    setScorecard(card);

    let objectUrl: string | null = null;
    loadVideoBlob(id).then((blob) => {
      if (blob) {
        objectUrl = URL.createObjectURL(blob);
        setVideoUrl(objectUrl);
      }
      setLoading(false);
    });

    return () => {
      if (objectUrl) URL.revokeObjectURL(objectUrl);
    };
  }, [params?.id]);

  const handleReRecord = () => {
    if (!scorecard) return;
    saveActiveTopic({
      id: scorecard.id,
      domain: scorecard.domain,
      title: scorecard.topicTitle,
      prompt: "Beat your previous score by addressing the missed points and coach tip.",
      estimatedMinutes: 3,
      language: scorecard.languageCode,
      expectedKeyPoints: [
        ...scorecard.topicsCovered.covered,
        ...scorecard.topicsCovered.missed,
      ],
    });
    router.push("/studio");
  };

  const handleSelectViewLang = async (next: "original" | SpeechLanguage) => {
    if (!scorecard || next === viewLang) return;
    setTranslateError(null);
    if (next === "original" || translations[next]) {
      setViewLang(next);
      return;
    }

    setTranslating(true);
    try {
      const rewrites = scorecard.grammarAndClarity.rewrites || [];
      const texts: string[] = [
        scorecard.transcript,
        scorecard.coachSummaryText,
        ...scorecard.actionableImprovements,
        ...rewrites.flatMap((r) => [r.betterPhrasing, r.reason]),
      ];

      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texts,
          sourceLanguage: "auto",
          targetLanguage: next,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.translations)) {
        throw new Error(data.error || "Translation failed.");
      }

      const out = data.translations as string[];
      const tipCount = scorecard.actionableImprovements.length;
      let cursor = 2 + tipCount;
      const translatedRewrites = rewrites.map((r) => {
        const betterPhrasing = out[cursor++] || r.betterPhrasing;
        const reason = out[cursor++] || r.reason;
        return {
          youSaid: r.youSaid,
          betterPhrasing,
          reason,
        };
      });

      setTranslations((prev) => ({
        ...prev,
        [next]: {
          transcript: out[0] || scorecard.transcript,
          coachSummaryText: out[1] || scorecard.coachSummaryText,
          actionableImprovements: out
            .slice(2, 2 + tipCount)
            .map((t, i) => t || scorecard.actionableImprovements[i]),
          rewrites: translatedRewrites,
        },
      }));
      setViewLang(next);
    } catch (err) {
      setTranslateError(
        err instanceof Error ? err.message : "Could not translate report."
      );
    } finally {
      setTranslating(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopNav />
        <div className="flex-1 flex flex-col items-center justify-center gap-4 text-[var(--ink-body)]">
          <VaktaMascot size="lg" mood="thinking" interactive={false} />
          <span>Loading your Papercut Scorecard...</span>
        </div>
      </div>
    );
  }

  if (!scorecard) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopNav />
        <main className="mx-auto max-w-3xl px-4 py-12 text-center space-y-4">
          <PaperCard padding="lg" className="space-y-4">
            <div className="flex justify-center">
              <VaktaMascot size="lg" mood="idle" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
              Report not found
            </h1>
            <p className="text-sm text-[var(--ink-body)]">
              This scorecard may have been cleared from local browser storage.
            </p>
            <Link
              href="/"
              className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Back to Daily Topic</span>
            </Link>
          </PaperCard>
        </main>
      </div>
    );
  }

  const activeTranslation =
    viewLang !== "original" ? translations[viewLang] : undefined;
  const displayTranscript = activeTranslation?.transcript ?? scorecard.transcript;
  const displayCoachSummary =
    activeTranslation?.coachSummaryText ?? scorecard.coachSummaryText;
  const displayImprovements =
    activeTranslation?.actionableImprovements ?? scorecard.actionableImprovements;
  const displayRewrites =
    activeTranslation?.rewrites ?? scorecard.grammarAndClarity.rewrites;
  const coachLanguage: SpeechLanguage =
    viewLang !== "original" ? viewLang : scorecard.languageCode ?? "en-IN";

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8 space-y-5 sm:space-y-7">
        {/* Header */}
        <section className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div className="space-y-1.5 min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <CutoutBadge tone="sage">Scorecard Ready</CutoutBadge>
              <CutoutBadge tone="slate">
                {scorecard.toastmastersBand ??
                  getToastmastersBand(scorecard.scores.overallReadiness)}
              </CutoutBadge>
              {scorecard.isDemo && (
                <CutoutBadge tone="mustard">Sample Demo Mode</CutoutBadge>
              )}
              {scorecard.detectedLanguage && (
                <CutoutBadge tone="kraft">
                  Saaras: {scorecard.detectedLanguage}
                  {typeof scorecard.detectedLanguageConfidence === "number"
                    ? ` (${Math.round(scorecard.detectedLanguageConfidence * 100)}%)`
                    : ""}
                </CutoutBadge>
              )}
              <span className="text-xs font-mono-num text-[var(--ink-body)]">
                {scorecard.acoustic.durationSeconds}s · {scorecard.acoustic.wpm} WPM ·{" "}
                {scorecard.acoustic.silenceCount} pauses
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)] break-words">
              {scorecard.topicTitle}
            </h1>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 self-start md:self-center shrink-0">
            <div className="inline-flex items-center gap-1 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-1">
              <Languages className="h-3.5 w-3.5 text-[#3D5A80] dark:text-[#93B4DC] ml-1.5 mr-0.5 shrink-0" />
              {REPORT_LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  disabled={translating}
                  onClick={() => handleSelectViewLang(opt.code)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-60 ${
                    viewLang === opt.code
                      ? "bg-[#3D5A80] text-white"
                      : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
                  }`}
                >
                  {opt.label}
                </button>
              ))}
              {translating && (
                <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3D5A80] dark:text-[#93B4DC] mx-1" />
              )}
            </div>

            <Link
              href={`/studio?tab=lines&take=${encodeURIComponent(scorecard.id)}`}
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--paper-kraft)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] shrink-0"
            >
              <Globe className="h-4 w-4 text-[#3D5A80] dark:text-[#93B4DC]" />
              <span>Dub &amp; Edit Lines</span>
            </Link>

            <button
              type="button"
              onClick={handleReRecord}
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white cursor-pointer shrink-0"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Re-Record & Beat Score</span>
            </button>
          </div>
        </section>

        {translateError && (
          <div className="rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-4 py-2.5 text-xs font-medium text-[#A83E1E] dark:text-[#F29479]">
            {translateError}
          </div>
        )}

        {/* 5 Metric Score Cards */}
        <section className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3 sm:gap-3.5">
          <ScoreDial
            label="Voice Modulation"
            score={scorecard.scores.voiceModulation}
            accent="#3D5A80"
            subtitle={`${scorecard.acoustic.wpm} WPM`}
          />
          <ScoreDial
            label="Topics Covered"
            score={scorecard.scores.topicsCovered}
            accent="#3A7D5C"
            subtitle={`${scorecard.topicsCovered.covered.length} hit`}
          />
          <ScoreDial
            label="Point Framing"
            score={scorecard.scores.pointFraming}
            accent="#E09F3E"
            subtitle="Structure & hook"
          />
          <ScoreDial
            label="Grammar & Clarity"
            score={scorecard.scores.grammarAndClarity}
            accent="#D95D39"
            subtitle={`${scorecard.grammarAndClarity.fillerWordCount} fillers`}
          />
          <ScoreDial
            label="Overall Readiness"
            score={scorecard.scores.overallReadiness}
            accent="var(--ink-primary)"
            subtitle="25/30/25/20 weighted"
            className="col-span-2 sm:col-span-1"
          />
        </section>

        {/* Bulbul TTS Coach Audio */}
        <CoachAudioPlayer
          summaryText={displayCoachSummary}
          languageCode={coachLanguage}
          characterId={scorecard.characterId}
          initialAudioBase64={
            viewLang === "original" ? scorecard.coachAudioBase64 : undefined
          }
          onAudioLoaded={(b64) => {
            if (viewLang !== "original") return;
            const updated = { ...scorecard, coachAudioBase64: b64 };
            setScorecard(updated);
            saveScorecard(updated);
          }}
        />

        {/* Video Replay + Top 3 Actionable Improvements */}
        <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <PaperCard className="lg:col-span-7 space-y-3" padding="md">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
                Session Replay
              </h2>
              <div className="flex items-center gap-1.5">
                <CutoutBadge tone="slate">
                  {scorecard.screenMode === "laptop"
                    ? "LAPTOP · 16:9"
                    : "MOBILE · 9:16"}
                </CutoutBadge>
                <CutoutBadge tone="kraft">
                  {scorecard.template.toUpperCase()}
                </CutoutBadge>
              </div>
            </div>
            {videoUrl ? (
              <video
                src={videoUrl}
                controls
                className={
                  scorecard.screenMode === "laptop"
                    ? "w-full aspect-video rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[#1E1B18]"
                    : "mx-auto aspect-[9/16] max-h-[420px] sm:max-h-[500px] max-w-full w-auto rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[#1E1B18]"
                }
              />
            ) : (
              <div className="w-full aspect-video rounded-xl border-[1.5px] border-dashed border-[var(--border-warm)] bg-[var(--paper-canvas)] flex flex-col items-center justify-center text-center p-6 space-y-2">
                <VideoOff className="h-8 w-8 text-[var(--ink-muted)]" />
                <div className="text-sm font-semibold text-[var(--ink-primary)]">
                  {scorecard.isDemo
                    ? "Sample Demo Report (No local video recorded)"
                    : "Video replay not found in local IndexedDB"}
                </div>
                <p className="text-xs text-[var(--ink-body)] max-w-sm">
                  Record your own take in the Studio to watch your portrait or
                  landscape video replay right here.
                </p>
              </div>
            )}
          </PaperCard>

          <PaperCard className="lg:col-span-5 space-y-4" padding="md">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <Sparkles className="h-4.5 w-4.5 text-[#D95D39]" />
              Top 3 Fixes for Next Take
            </h2>
            <ol className="space-y-3">
              {displayImprovements.map((tip, i) => (
                <li
                  key={i}
                  className="flex items-start gap-3 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-3.5 text-sm text-[var(--ink-primary)]"
                >
                  <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#D95D39] text-xs font-bold text-white font-mono-num">
                    {i + 1}
                  </span>
                  <span className="leading-relaxed">{tip}</span>
                </li>
              ))}
            </ol>
          </PaperCard>
        </section>

        {/* What You Spoke (Prominent Verbatim Transcript) */}
        <PaperCard padding="md" className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <FileText className="h-4.5 w-4.5 text-[#D95D39]" />
              What You Spoke
            </h2>
            <div className="flex flex-wrap items-center gap-2 text-xs font-mono-num text-[var(--ink-body)]">
              <span className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2.5 py-1 font-semibold text-[var(--ink-primary)]">
                {scorecard.transcript.split(/\s+/).filter(Boolean).length} words
              </span>
              <span className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2.5 py-1 font-semibold text-[var(--ink-primary)]">
                {scorecard.acoustic.wpm} WPM
              </span>
              <span className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2.5 py-1 font-semibold text-[var(--ink-primary)]">
                {scorecard.acoustic.durationSeconds}s
              </span>
            </div>
          </div>
          <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-4 text-sm sm:text-base text-[var(--ink-primary)] leading-relaxed">
            {displayTranscript}
          </div>
          {(scorecard.captionsSrt || scorecard.keytermsUsed?.length) && (
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
              <div className="flex flex-wrap items-center gap-1.5">
                {scorecard.keytermsUsed && scorecard.keytermsUsed.length > 0 && (
                  <>
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      Saaras Keyterms:
                    </span>
                    {scorecard.keytermsUsed.slice(0, 6).map((term) => (
                      <span
                        key={term}
                        className="rounded-md border border-[var(--border-warm)] bg-[var(--paper-kraft)] px-1.5 py-0.5 font-mono-num text-[10px] text-[var(--ink-primary)]"
                      >
                        {term}
                      </span>
                    ))}
                  </>
                )}
              </div>
              {scorecard.captionsSrt && (
                <button
                  type="button"
                  onClick={() => {
                    const blob = new Blob([scorecard.captionsSrt!], {
                      type: "text/plain;charset=utf-8",
                    });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement("a");
                    a.href = url;
                    a.download = `${scorecard.id}-captions.srt`;
                    a.click();
                    URL.revokeObjectURL(url);
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-warm)] bg-[var(--paper-kraft)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-primary)] hover:border-[var(--ink-outline)] cursor-pointer"
                >
                  <Download className="h-3 w-3" />
                  <span>Word-Synced SRT</span>
                </button>
              )}
            </div>
          )}
        </PaperCard>

        {/* Cowork Director's Cut Script */}
        {scorecard.directorsCutLines && scorecard.directorsCutLines.length > 0 && (
          <PaperCard padding="md" className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
                <Clapperboard className="h-4.5 w-4.5 text-[#D95D39]" />
                Cowork Director&rsquo;s Cut Script
              </h2>
              <Link
                href={`/studio?tab=lines&take=${encodeURIComponent(scorecard.id)}`}
                className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[#D95D39] px-3 py-1.5 text-xs font-bold text-white"
              >
                <span>Open in Studio Line Editor</span>
              </Link>
            </div>
            <div className="space-y-2">
              {scorecard.directorsCutLines.map((line, i) => (
                <div
                  key={line.id}
                  className="flex items-start gap-2.5 rounded-xl border border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3 text-xs sm:text-sm"
                >
                  <span className="font-mono-num font-bold text-[#D95D39] shrink-0">
                    {i + 1}.
                  </span>
                  <div className="space-y-0.5 min-w-0">
                    {line.beat && (
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                        {line.beat}
                      </span>
                    )}
                    <p className="text-[var(--ink-primary)] leading-relaxed">
                      {line.text}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </PaperCard>
        )}

        {/* Delivery & Prosody Benchmarks */}
        <PaperCard padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <Activity className="h-4.5 w-4.5 text-[#3D5A80] dark:text-[#93B4DC]" />
              Delivery &amp; Prosody Benchmarks
            </h2>
            <span className="text-[11px] font-medium text-[var(--ink-body)]">
              Semitone-normalized pitch · Pause buckets · Filler &amp; dynamic range
            </span>
          </div>
          <DeliveryProsodyPanel
            acoustic={scorecard.acoustic}
            fillerWordCount={scorecard.grammarAndClarity.fillerWordCount}
            rhetoric={scorecard.rhetoric}
          />
        </PaperCard>

        {/* Throughline, Hook, Structure & Rhetoric Breakdown */}
        {(scorecard.throughline ||
          scorecard.hookAnalysis ||
          scorecard.structureAnalysis ||
          scorecard.closingAnalysis ||
          scorecard.rhetoric) && (
          <PaperCard padding="md" className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <Compass className="h-4.5 w-4.5 text-[#D95D39]" />
              Throughline, Hook, Structure &amp; Rhetoric
            </h2>
            <SpeakingCraftPanel
              throughline={scorecard.throughline}
              hookAnalysis={scorecard.hookAnalysis}
              structureAnalysis={scorecard.structureAnalysis}
              closingAnalysis={scorecard.closingAnalysis}
              rhetoric={scorecard.rhetoric}
            />
          </PaperCard>
        )}

        {/* Topics Covered (Semantic Depth) + Point Framing */}
        <section className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <PaperCard padding="md" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
                <CheckSquare className="h-4.5 w-4.5 text-[#3A7D5C] dark:text-[#7AD1A3]" />
                Topic Understanding & Coverage
              </h2>
              {scorecard.topicEvaluation && (
                <CutoutBadge tone="sage">
                  Depth {scorecard.topicEvaluation.semanticDepthScore}/100
                </CutoutBadge>
              )}
            </div>

            {scorecard.topicEvaluation && (
              <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-3.5 space-y-2">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3A7D5C] dark:text-[#7AD1A3]">
                  <Brain className="h-4 w-4 shrink-0" />
                  <span>{scorecard.topicEvaluation.onTopicVerdict}</span>
                </div>
                <p className="text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed">
                  {scorecard.topicEvaluation.conceptualAccuracy}
                </p>
                {scorecard.topicEvaluation.offTopicOrBuzzwordWarning && (
                  <div className="flex items-start gap-2 rounded-lg border border-[#D95D39]/50 bg-[#D95D39]/10 px-3 py-2 text-xs text-[#A83E1E] dark:text-[#F29479]">
                    <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                    <span>
                      {scorecard.topicEvaluation.offTopicOrBuzzwordWarning}
                    </span>
                  </div>
                )}
              </div>
            )}

            <TopicChecklist
              covered={scorecard.topicsCovered.covered}
              missed={scorecard.topicsCovered.missed}
              coveredEvidence={scorecard.topicsCovered.coveredEvidence}
            />
          </PaperCard>

          <PaperCard padding="md" className="space-y-4">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <Gauge className="h-4.5 w-4.5 text-[#E09F3E]" />
              Point Framing & Narrative Flow
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {[
                { label: "Intro Hook", text: scorecard.pointFraming.introHook },
                { label: "Logical Flow", text: scorecard.pointFraming.logicalFlow },
                { label: "Examples Used", text: scorecard.pointFraming.examplesUsed },
                { label: "Conclusion", text: scorecard.pointFraming.conclusion },
              ].map((block) => (
                <div
                  key={block.label}
                  className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-1"
                >
                  <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                    {block.label}
                  </div>
                  <p className="text-xs sm:text-sm text-[var(--ink-primary)] leading-relaxed">
                    {block.text}
                  </p>
                </div>
              ))}
            </div>
          </PaperCard>
        </section>

        {/* Grammar & Clarity Rewrites */}
        <PaperCard padding="md" className="space-y-4">
          <h2 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
            <MessageSquareQuote className="h-4.5 w-4.5 text-[#3D5A80] dark:text-[#93B4DC]" />
            Grammar, Fillers & Phrasing Rewrites
          </h2>
          <GrammarDiff
            fillerWordCount={scorecard.grammarAndClarity.fillerWordCount}
            fillerWordsFound={scorecard.grammarAndClarity.fillerWordsFound}
            rewrites={displayRewrites}
          />
        </PaperCard>

        {/* Sarvam Prism Calibrated Rubric */}
        <PaperCard padding="md" className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Sarvam Prism Calibrated Rubric
            </h2>
            <CutoutBadge tone={scorecard.prismSource === "sarvam-prism" ? "sage" : "kraft"}>
              {scorecard.prismSource === "sarvam-prism"
                ? "Calibrated by sarvam-prism"
                : "Rubric Evaluation"}
            </CutoutBadge>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {scorecard.prismRubric.map((row) => (
              <div
                key={row.dimension}
                className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3.5 space-y-1"
              >
                <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                  <span className="font-display text-sm font-bold text-[var(--ink-primary)]">
                    {row.dimension}
                  </span>
                  <div className="flex items-center gap-2 font-mono-num text-xs">
                    <span className="font-bold text-[#3A7D5C] dark:text-[#7AD1A3]">
                      {row.score}/100
                    </span>
                    <span className="text-[var(--ink-body)]">
                      ({Math.round(row.confidence * 100)}% conf)
                    </span>
                  </div>
                </div>
                <p className="text-xs text-[var(--ink-body)]">{row.rationale}</p>
              </div>
            ))}
          </div>
        </PaperCard>
      </main>
    </div>
  );
}
