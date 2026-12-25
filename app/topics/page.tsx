"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  BookOpen,
  ArrowRight,
  ArrowLeft,
  Lightbulb,
  Compass,
  Check,
  Loader2,
  Video,
  Shuffle,
  Sparkles,
  ChevronDown,
  AlertCircle,
} from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { DOMAINS } from "@/lib/topics";
import { loadPrefs, saveActiveTopic, savePrefs } from "@/lib/storage";
import { DomainId, SpeechLanguage, StudyBrief, TopicItem } from "@/lib/types";

const LANGUAGE_OPTIONS: { code: SpeechLanguage; label: string }[] = [
  { code: "en-IN", label: "English" },
  { code: "hi-IN", label: "Hindi" },
  { code: "mr-IN", label: "Marathi" },
];

export default function TopicsPage() {
  const router = useRouter();
  const [selectedDomain, setSelectedDomain] = useState<DomainId | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<SpeechLanguage>("en-IN");
  const [generatedTopic, setGeneratedTopic] = useState<TopicItem | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [studyBrief, setStudyBrief] = useState<StudyBrief | null>(null);
  const [expectedKeyPoints, setExpectedKeyPoints] = useState<string[]>([]);
  const [outlinePoints, setOutlinePoints] = useState<string[]>([]);
  const [generatingTopic, setGeneratingTopic] = useState(false);
  const [loadingMode, setLoadingMode] = useState<"resources" | "keypoints" | null>(
    null
  );
  const [briefSource, setBriefSource] = useState<"sarvam-105b" | null>(null);
  const [topicError, setTopicError] = useState<string | null>(null);

  const seenTitlesRef = useRef<string[]>([]);

  const generateRandomTopic = useCallback(async (domain: Exclude<DomainId, "custom">) => {
    setGeneratingTopic(true);
    setTopicError(null);
    setStudyBrief(null);
    setExpectedKeyPoints([]);
    setOutlinePoints([]);
    setBriefSource(null);

    try {
      const res = await fetch("/api/topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain,
          mode: "generate",
          excludeTitles: seenTitlesRef.current,
        }),
      });
      const data = await res.json();
      if (!res.ok || !data.title || !data.prompt) {
        throw new Error(data.error || "Could not generate a topic. Please try again.");
      }

      const keyPoints = Array.isArray(data.expectedKeyPoints)
        ? data.expectedKeyPoints
        : [];
      const outlines =
        Array.isArray(data.outlinePoints) && data.outlinePoints.length > 0
          ? data.outlinePoints
          : [];

      seenTitlesRef.current = [...seenTitlesRef.current.slice(-8), data.title];
      setGeneratedTopic({
        id: `${domain}-${Date.now()}`,
        domain,
        title: data.title,
        prompt: data.prompt,
        estimatedMinutes: 3,
        expectedKeyPoints: keyPoints,
        ...(outlines.length > 0 ? { outlinePoints: outlines } : {}),
      });
    } catch (err) {
      setGeneratedTopic(null);
      setTopicError(
        err instanceof Error
          ? err.message
          : "Could not generate a topic. Please try again."
      );
    } finally {
      setGeneratingTopic(false);
    }
  }, []);

  useEffect(() => {
    const prefs = loadPrefs();
    if (prefs.selectedDomain && prefs.selectedDomain !== "custom") {
      setSelectedDomain(prefs.selectedDomain);
    }
    if (prefs.preferredLanguage) {
      setSelectedLanguage(prefs.preferredLanguage);
    }
  }, []);

  const handleSelectCategory = (domain: DomainId) => {
    setSelectedDomain(domain);
    savePrefs({ selectedDomain: domain });
    setStudyBrief(null);
    setExpectedKeyPoints([]);
    setOutlinePoints([]);
    setBriefSource(null);
    setTopicError(null);
    setGeneratedTopic(null);
  };

  const isCustomSelected = selectedDomain === "custom";

  const activeTopic: TopicItem | null = isCustomSelected
    ? {
        id: "custom-topic",
        domain: "custom",
        title: customTitle.trim() || "Explain your own topic in 2–3 minutes",
        prompt:
          "Structure your explanation with a crisp opening hook, 3 core points, one real-world example, and a memorable takeaway.",
        estimatedMinutes: 3,
        expectedKeyPoints,
      }
    : generatedTopic
    ? {
        ...generatedTopic,
        ...(expectedKeyPoints.length > 0 ? { expectedKeyPoints } : {}),
      }
    : null;

  const currentDomainInfo =
    DOMAINS.find((d) => d.id === selectedDomain) ?? DOMAINS[0];

  const handleFindResources = async () => {
    if (!activeTopic) return;
    if (isCustomSelected && !customTitle.trim()) return;
    setLoadingMode("resources");
    setTopicError(null);
    try {
      const res = await fetch("/api/topic", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          domain: activeTopic.domain,
          topicTitle: activeTopic.title,
          mode: "resources",
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not generate study brief.");
      }
      if (data.studyBrief) setStudyBrief(data.studyBrief);
      if (Array.isArray(data.expectedKeyPoints) && data.expectedKeyPoints.length > 0) {
        setExpectedKeyPoints(data.expectedKeyPoints);
      }
      if (Array.isArray(data.outlinePoints) && data.outlinePoints.length > 0) {
        setOutlinePoints(data.outlinePoints);
      }
      setBriefSource("sarvam-105b");
    } catch (err) {
      setTopicError(
        err instanceof Error
          ? err.message
          : "Could not generate study brief. Please try again."
      );
    } finally {
      setLoadingMode(null);
    }
  };

  const handleGoToStudio = async (skipResources: boolean) => {
    if (!activeTopic) return;
    let keyPoints =
      expectedKeyPoints.length > 0
        ? expectedKeyPoints
        : activeTopic.expectedKeyPoints;
    let nextOutlinePoints =
      outlinePoints.length > 0
        ? outlinePoints
        : activeTopic.outlinePoints;

    if (skipResources && isCustomSelected && customTitle.trim()) {
      setLoadingMode("keypoints");
      setTopicError(null);
      try {
        const res = await fetch("/api/topic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domain: "custom",
            topicTitle: activeTopic.title,
            mode: "keypoints",
          }),
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || "Could not prepare key points for this topic.");
        }
        if (Array.isArray(data.expectedKeyPoints) && data.expectedKeyPoints.length > 0) {
          keyPoints = data.expectedKeyPoints;
        }
        if (Array.isArray(data.outlinePoints) && data.outlinePoints.length > 0) {
          nextOutlinePoints = data.outlinePoints;
        }
      } catch (err) {
        setTopicError(
          err instanceof Error
            ? err.message
            : "Could not prepare key points for this topic. Please try again."
        );
        return;
      } finally {
        setLoadingMode(null);
      }
    }

    saveActiveTopic({
      ...activeTopic,
      expectedKeyPoints: keyPoints,
      ...(nextOutlinePoints && nextOutlinePoints.length > 0
        ? { outlinePoints: nextOutlinePoints }
        : {}),
      studyBrief: studyBrief ?? undefined,
    });
    router.push("/studio");
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav step={1} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="space-y-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#575049] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Back to Start</span>
          </Link>
        </div>

        {/* Category Selector & Generated Topic Card */}
        <PaperCard variant="layered" padding="lg" className="space-y-6">
          {/* Category, Language & Generate Topic Controls */}
          <div className="flex flex-col sm:flex-row sm:items-end gap-3">
            <div className="space-y-2 flex-1 min-w-0 sm:max-w-md">
              <label
                htmlFor="category-select"
                className="block text-xs font-bold uppercase tracking-wider text-[#575049]"
              >
                Category
              </label>
              <div className="relative w-full">
                <select
                  id="category-select"
                  aria-label="Category"
                  value={selectedDomain ?? ""}
                  onChange={(e) => {
                    const val = e.target.value as DomainId;
                    if (val) handleSelectCategory(val);
                  }}
                  className="w-full appearance-none rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] px-4 py-3 pr-10 text-sm sm:text-base font-bold text-[#1E1B18] shadow-[2px_2px_0px_#E2D7C5] focus:outline-none focus:ring-2 focus:ring-[#D95D39] cursor-pointer"
                >
                  <option value="" disabled>
                    Select a category...
                  </option>
                  {DOMAINS.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E1B18]" />
              </div>
            </div>

            <div className="space-y-2 w-full sm:w-44 shrink-0">
              <label
                htmlFor="language-select"
                className="block text-xs font-bold uppercase tracking-wider text-[#575049]"
              >
                Language
              </label>
              <div className="relative w-full">
                <select
                  id="language-select"
                  aria-label="Language"
                  value={selectedLanguage}
                  onChange={(e) => {
                    const val = e.target.value as SpeechLanguage;
                    setSelectedLanguage(val);
                    savePrefs({ preferredLanguage: val });
                  }}
                  className="w-full appearance-none rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] px-4 py-3 pr-10 text-sm sm:text-base font-bold text-[#1E1B18] shadow-[2px_2px_0px_#E2D7C5] focus:outline-none focus:ring-2 focus:ring-[#D95D39] cursor-pointer"
                >
                  {LANGUAGE_OPTIONS.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.label}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[#1E1B18]" />
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                if (selectedDomain && selectedDomain !== "custom") {
                  generateRandomTopic(selectedDomain);
                }
              }}
              disabled={
                !selectedDomain ||
                isCustomSelected ||
                generatingTopic ||
                loadingMode !== null
              }
              className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-3 text-sm sm:text-base font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed shrink-0"
            >
              {generatingTopic ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Generating...</span>
                </>
              ) : (
                <>
                  <Sparkles className="h-4 w-4" />
                  <span>Generate Topic</span>
                </>
              )}
            </button>
          </div>

          {topicError && (
            <div className="flex items-center gap-2.5 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-4 py-3 text-sm text-[#A83E1E]">
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
              <span className="break-words">{topicError}</span>
            </div>
          )}

          {(generatingTopic || activeTopic) && (
            <div className="pt-6 border-t-[1.5px] border-dashed border-[#D8CBB8]">
              {generatingTopic ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <Loader2 className="h-8 w-8 animate-spin text-[#D95D39]" />
                  <div className="font-display text-xl font-bold text-[#1E1B18]">
                    Generating a random {currentDomainInfo.shortLabel} topic...
                  </div>
                  <p className="text-sm text-[#575049] flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#E09F3E]" />
                    Tailoring prompt &amp; video outline points
                  </p>
                </div>
              ) : activeTopic ? (
                <>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                    <div className="space-y-4 flex-1">
                      {isCustomSelected ? (
                        <div className="space-y-2">
                          <label
                            htmlFor="custom-topic-input"
                            className="block font-display text-xl sm:text-2xl font-bold text-[#1E1B18]"
                          >
                            What do you want to explain today?
                          </label>
                          <input
                            id="custom-topic-input"
                            type="text"
                            value={customTitle}
                            onChange={(e) => setCustomTitle(e.target.value)}
                            placeholder="e.g., How UPI settles payments in under 2 seconds"
                            className="w-full rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] px-4 py-3 text-base text-[#1E1B18] placeholder:text-[#8A8177] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                          />
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                            {activeTopic.title}
                          </h2>
                          <p className="text-sm sm:text-base text-[#575049] leading-relaxed max-w-2xl">
                            {activeTopic.prompt}
                          </p>
                        </div>
                      )}

                      {/* Action Buttons */}
                      <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-2.5 sm:gap-3 pt-2">
                        {!isCustomSelected && (
                          <button
                            type="button"
                            onClick={() =>
                              generateRandomTopic(
                                selectedDomain as Exclude<DomainId, "custom">
                              )
                            }
                            disabled={generatingTopic || loadingMode !== null}
                            className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#F1E9DC] px-4 py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
                          >
                            <Shuffle className="h-4 w-4 text-[#D95D39]" />
                            <span>New Random Topic</span>
                          </button>
                        )}

                        <button
                          type="button"
                          onClick={handleFindResources}
                          disabled={
                            loadingMode !== null ||
                            (isCustomSelected && !customTitle.trim())
                          }
                          className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#FFFFFF] px-4 py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
                        >
                          {loadingMode === "resources" ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin text-[#3D5A80]" />
                              <span>Generating Study Brief...</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="h-4 w-4 text-[#3D5A80]" />
                              <span>Find Resources</span>
                            </>
                          )}
                        </button>

                        <button
                          type="button"
                          onClick={() => handleGoToStudio(true)}
                          disabled={
                            loadingMode !== null ||
                            (isCustomSelected && !customTitle.trim())
                          }
                          className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                        >
                          {loadingMode === "keypoints" ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin" />
                              <span>Preparing Studio...</span>
                            </>
                          ) : (
                            <>
                              <Video className="h-4 w-4" />
                              <span>Continue to Recording Studio</span>
                              <ArrowRight className="h-4 w-4" />
                            </>
                          )}
                        </button>
                      </div>
                    </div>

                    {/* Right Quick Info Cutout */}
                    {activeTopic.expectedKeyPoints.length > 0 && (
                      <div className="w-full lg:w-72 shrink-0 rounded-xl border-[1.5px] border-[#1E1B18] bg-[#F1E9DC] p-4 space-y-2.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-[#575049]">
                          Points To Cover
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[#1E1B18]">
                          {activeTopic.expectedKeyPoints.slice(0, 4).map((pt, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#3A7D5C]" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Study Brief Drawer */}
                  {studyBrief && (
                    <div className="mt-6 pt-6 border-t-[1.5px] border-dashed border-[#D8CBB8] space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-[#1E1B18] flex items-center gap-2">
                          <BookOpen className="h-4.5 w-4.5 text-[#3D5A80]" />
                          Study Brief
                        </h3>
                        {briefSource && (
                          <CutoutBadge tone="sage">
                            Generated by Sarvam 105B
                          </CutoutBadge>
                        )}
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#3D5A80]">
                            Core Concept
                          </div>
                          <p className="text-sm text-[#1E1B18] leading-relaxed">
                            {studyBrief.coreConcept}
                          </p>
                        </div>

                        <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#B57414] flex items-center gap-1.5">
                            <Lightbulb className="h-3.5 w-3.5" />
                            Real-World Analogy
                          </div>
                          <p className="text-sm text-[#1E1B18] leading-relaxed">
                            {studyBrief.analogy}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FFFFFF] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#3A7D5C]">
                            Key Sub-Topics to Cover
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#1E1B18] list-disc pl-5">
                            {studyBrief.keySubTopics.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl border-[1.5px] border-[#D8CBB8] bg-[#FFFFFF] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#575049] flex items-center gap-1.5">
                            <Compass className="h-3.5 w-3.5" />
                            Recommended Reading Angles
                          </div>
                          <ul className="space-y-1.5 text-sm text-[#575049] list-disc pl-5">
                            {studyBrief.readingAngles.map((ang, i) => (
                              <li key={i}>{ang}</li>
                            ))}
                          </ul>
                        </div>
                      </div>

                      <div className="flex justify-end">
                        <button
                          type="button"
                          onClick={() => handleGoToStudio(false)}
                          className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[#3A7D5C] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                        >
                          <span>Ready! Enter Recording Studio</span>
                          <ArrowRight className="h-4 w-4" />
                        </button>
                      </div>
                    </div>
                  )}
                </>
              ) : null}
            </div>
          )}
        </PaperCard>
      </main>
    </div>
  );
}
