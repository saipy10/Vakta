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
  Mic,
  Square,
  FileUp,
  FileText,
  Languages,
} from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { DOMAINS } from "@/lib/topics";
import { loadPrefs, saveActiveTopic, savePrefs } from "@/lib/storage";
import { DEFAULT_SPEECH_LANGUAGE, SPEECH_LANGUAGES } from "@/lib/languages";
import { DomainId, SpeechLanguage, StudyBrief, TopicItem } from "@/lib/types";

export default function TopicsPage() {
  const router = useRouter();
  const [selectedDomain, setSelectedDomain] = useState<DomainId | null>(null);
  const [selectedLanguage, setSelectedLanguage] = useState<SpeechLanguage>(DEFAULT_SPEECH_LANGUAGE);
  const [generatedTopic, setGeneratedTopic] = useState<TopicItem | null>(null);
  const [customTitle, setCustomTitle] = useState("");
  const [customPrompt, setCustomPrompt] = useState(
    "Structure your explanation with a crisp opening hook, 3 core points, one real-world example, and a memorable takeaway."
  );
  const [sourceDocInfo, setSourceDocInfo] = useState<{
    name: string;
    pages: number;
  } | null>(null);
  const [studyBrief, setStudyBrief] = useState<StudyBrief | null>(null);
  const [expectedKeyPoints, setExpectedKeyPoints] = useState<string[]>([]);
  const [outlinePoints, setOutlinePoints] = useState<string[]>([]);
  const [generatingTopic, setGeneratingTopic] = useState(false);
  const [loadingMode, setLoadingMode] = useState<
    "resources" | "keypoints" | "document" | "translate" | null
  >(null);
  const [briefSource, setBriefSource] = useState<
    "sarvam-105b" | "sarvam-doc-ai+105b" | null
  >(null);
  const [translationSource, setTranslationSource] = useState<"mayura:v1" | null>(
    null
  );
  const [topicError, setTopicError] = useState<string | null>(null);

  // Dictate state (for Custom Topic mic input)
  const [dictating, setDictating] = useState(false);
  const [transcribingDictation, setTranscribingDictation] = useState(false);
  const dictateRecorderRef = useRef<MediaRecorder | null>(null);
  const dictateStreamRef = useRef<MediaStream | null>(null);
  const dictateChunksRef = useRef<Blob[]>([]);
  const dictateTimerRef = useRef<number | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const seenTitlesRef = useRef<string[]>([]);

  const cleanupDictation = useCallback(() => {
    if (dictateTimerRef.current) {
      clearTimeout(dictateTimerRef.current);
      dictateTimerRef.current = null;
    }
    dictateStreamRef.current?.getTracks().forEach((t) => t.stop());
    dictateStreamRef.current = null;
  }, []);

  useEffect(() => {
    return () => {
      cleanupDictation();
    };
  }, [cleanupDictation]);

  const generateRandomTopic = useCallback(
    async (domain: Exclude<DomainId, "custom">, langOverride?: SpeechLanguage) => {
      const lang = langOverride ?? selectedLanguage;
      setGeneratingTopic(true);
      setTopicError(null);
      setStudyBrief(null);
      setExpectedKeyPoints([]);
      setOutlinePoints([]);
      setBriefSource(null);
      setTranslationSource(null);
      setSourceDocInfo(null);

      try {
        const res = await fetch("/api/topic", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            domain,
            mode: "generate",
            language: lang,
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
        if (data.translationSource === "mayura:v1") {
          setTranslationSource("mayura:v1");
        }
        setGeneratedTopic({
          id: `${domain}-${Date.now()}`,
          domain,
          title: data.title,
          prompt: data.prompt,
          estimatedMinutes: 3,
          expectedKeyPoints: keyPoints,
          language: lang,
          ...(outlines.length > 0 ? { outlinePoints: outlines } : {}),
          ...(data.translationSource
            ? { translationSource: data.translationSource }
            : {}),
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
    },
    [selectedLanguage]
  );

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
    setTranslationSource(null);
    setSourceDocInfo(null);
    setTopicError(null);
    setGeneratedTopic(null);
    if (domain === "custom") {
      setCustomPrompt(
        "Structure your explanation with a crisp opening hook, 3 core points, one real-world example, and a memorable takeaway."
      );
    }
  };

  const isCustomSelected = selectedDomain === "custom";

  const activeTopic: TopicItem | null = isCustomSelected
    ? {
        id: sourceDocInfo ? `doc-${Date.now()}` : "custom-topic",
        domain: "custom",
        title: customTitle.trim() || "Explain your own topic in 2–3 minutes",
        prompt: customPrompt,
        estimatedMinutes: 3,
        expectedKeyPoints,
        language: selectedLanguage,
        ...(outlinePoints.length > 0 ? { outlinePoints } : {}),
        ...(sourceDocInfo
          ? {
              sourceDocumentName: sourceDocInfo.name,
              sourceDocumentPages: sourceDocInfo.pages,
            }
          : {}),
        ...(translationSource ? { translationSource } : {}),
      }
    : generatedTopic
    ? {
        ...generatedTopic,
        language: selectedLanguage,
        ...(expectedKeyPoints.length > 0 ? { expectedKeyPoints } : {}),
        ...(outlinePoints.length > 0 ? { outlinePoints } : {}),
      }
    : null;

  const currentDomainInfo =
    DOMAINS.find((d) => d.id === selectedDomain) ?? DOMAINS[0];

  const handleToggleDictation = async () => {
    setTopicError(null);
    if (dictating && dictateRecorderRef.current) {
      dictateRecorderRef.current.stop();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      dictateStreamRef.current = stream;
      dictateChunksRef.current = [];

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const recorder = new MediaRecorder(stream, { mimeType });
      dictateRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          dictateChunksRef.current.push(e.data);
        }
      };

      recorder.onstop = async () => {
        setDictating(false);
        cleanupDictation();
        const audioBlob = new Blob(dictateChunksRef.current, { type: "audio/webm" });
        if (audioBlob.size === 0) return;

        setTranscribingDictation(true);
        try {
          const formData = new FormData();
          formData.append("audio", audioBlob, "topic-dictation.webm");
          formData.append("languageCode", selectedLanguage);
          const res = await fetch("/api/dictate", {
            method: "POST",
            body: formData,
          });
          const data = await res.json();
          if (!res.ok) {
            throw new Error(data.error || "Dictation failed.");
          }
          if (data.text) {
            setCustomTitle(data.text);
          } else {
            setTopicError("No speech detected during dictation. Try again.");
          }
        } catch (err) {
          setTopicError(
            err instanceof Error
              ? err.message
              : "Could not transcribe dictation."
          );
        } finally {
          setTranscribingDictation(false);
        }
      };

      recorder.start();
      setDictating(true);
      // Cap dictation at 28s (Dictate sync route limit is 30s)
      dictateTimerRef.current = window.setTimeout(() => {
        if (recorder.state === "recording") {
          recorder.stop();
        }
      }, 28_000);
    } catch (err) {
      cleanupDictation();
      setDictating(false);
      setTopicError(
        err instanceof Error
          ? err.message
          : "Microphone permission is required for Dictate."
      );
    }
  };

  const handleDocumentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setLoadingMode("document");
    setTopicError(null);
    setStudyBrief(null);
    setExpectedKeyPoints([]);
    setOutlinePoints([]);
    setBriefSource(null);
    setTranslationSource(null);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("language", selectedLanguage);

      const res = await fetch("/api/document-topic", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Could not parse document.");
      }

      setCustomTitle(data.title || file.name);
      if (data.prompt) setCustomPrompt(data.prompt);
      if (Array.isArray(data.expectedKeyPoints)) {
        setExpectedKeyPoints(data.expectedKeyPoints);
      }
      if (Array.isArray(data.outlinePoints)) {
        setOutlinePoints(data.outlinePoints);
      }
      if (data.studyBrief) {
        setStudyBrief(data.studyBrief);
      }
      setSourceDocInfo({
        name: data.documentName || file.name,
        pages: data.pageCount || 1,
      });
      setBriefSource("sarvam-doc-ai+105b");
      if (data.translationSource === "mayura:v1") {
        setTranslationSource("mayura:v1");
      }
    } catch (err) {
      setTopicError(
        err instanceof Error
          ? err.message
          : "Could not build a practice capsule from this document."
      );
    } finally {
      setLoadingMode(null);
    }
  };

  const handleTranslateActiveCapsule = async (targetLang: SpeechLanguage) => {
    if (!activeTopic) return;
    if (isCustomSelected && !customTitle.trim()) return;

    setLoadingMode("translate");
    setTopicError(null);
    try {
      const keys =
        expectedKeyPoints.length > 0
          ? expectedKeyPoints
          : activeTopic.expectedKeyPoints;
      const outlines =
        outlinePoints.length > 0
          ? outlinePoints
          : activeTopic.outlinePoints || [];
      const angles = studyBrief?.readingAngles || [];

      const texts: string[] = [
        activeTopic.title,
        activeTopic.prompt,
        ...keys,
        ...outlines,
        ...(studyBrief
          ? [studyBrief.coreConcept, studyBrief.analogy, ...angles]
          : []),
      ];

      const res = await fetch("/api/translate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          texts,
          sourceLanguage: "auto",
          targetLanguage: targetLang,
        }),
      });
      const data = await res.json();
      if (!res.ok || !Array.isArray(data.translations)) {
        throw new Error(data.error || "Translation failed.");
      }

      const out = data.translations as string[];
      let idx = 0;
      const tTitle = out[idx++] || activeTopic.title;
      const tPrompt = out[idx++] || activeTopic.prompt;
      const tKeys = out.slice(idx, idx + keys.length).map((v, i) => v || keys[i]);
      idx += keys.length;
      const tOutlines = out
        .slice(idx, idx + outlines.length)
        .map((v, i) => v || outlines[i]);
      idx += outlines.length;

      if (isCustomSelected) {
        setCustomTitle(tTitle);
        setCustomPrompt(tPrompt);
      } else if (generatedTopic) {
        setGeneratedTopic({
          ...generatedTopic,
          title: tTitle,
          prompt: tPrompt,
          expectedKeyPoints: tKeys,
          outlinePoints: tOutlines,
          language: targetLang,
          translationSource: "mayura:v1",
        });
      }

      if (tKeys.length > 0) setExpectedKeyPoints(tKeys);
      if (tOutlines.length > 0) setOutlinePoints(tOutlines);

      if (studyBrief) {
        const tCore = out[idx++] || studyBrief.coreConcept;
        const tAnalogy = out[idx++] || studyBrief.analogy;
        const tAngles = out
          .slice(idx, idx + angles.length)
          .map((v, i) => v || angles[i]);
        setStudyBrief({
          coreConcept: tCore,
          keySubTopics: tKeys,
          analogy: tAnalogy,
          readingAngles: tAngles,
        });
      }
      setTranslationSource("mayura:v1");
    } catch (err) {
      setTopicError(
        err instanceof Error ? err.message : "Could not translate topic."
      );
    } finally {
      setLoadingMode(null);
    }
  };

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
          language: selectedLanguage,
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
      setTranslationSource(
        data.translationSource === "mayura:v1" ? "mayura:v1" : null
      );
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

    if (skipResources && isCustomSelected && customTitle.trim() && keyPoints.length === 0) {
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
            language: selectedLanguage,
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
      language: selectedLanguage,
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
      <TopNav />

      <main className="mx-auto w-full max-w-5xl flex-1 px-3.5 py-5 sm:px-6 sm:py-8 space-y-6 sm:space-y-8">
        {/* Header */}
        <div className="space-y-1.5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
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
                className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-body)]"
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
                  className="w-full appearance-none rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-4 py-3 pr-10 text-sm sm:text-base font-bold text-[var(--ink-primary)] shadow-[2px_2px_0px_var(--shadow-warm)] focus:outline-none focus:ring-2 focus:ring-[#D95D39] cursor-pointer"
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
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-primary)]" />
              </div>
            </div>

            <div className="space-y-2 w-full sm:w-44 shrink-0">
              <label
                htmlFor="language-select"
                className="block text-xs font-bold uppercase tracking-wider text-[var(--ink-body)]"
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
                    if (generatedTopic || (isCustomSelected && customTitle.trim())) {
                      handleTranslateActiveCapsule(val);
                    }
                  }}
                  className="w-full appearance-none rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-4 py-3 pr-10 text-sm sm:text-base font-bold text-[var(--ink-primary)] shadow-[2px_2px_0px_var(--shadow-warm)] focus:outline-none focus:ring-2 focus:ring-[#D95D39] cursor-pointer"
                >
                  {SPEECH_LANGUAGES.map((lang) => (
                    <option key={lang.code} value={lang.code}>
                      {lang.code === "en-IN"
                        ? lang.label
                        : `${lang.label} · ${lang.nativeLabel}`}
                    </option>
                  ))}
                </select>
                <ChevronDown className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-[var(--ink-primary)]" />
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
            <div className="flex items-center gap-2.5 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-4 py-3 text-sm text-[#A83E1E] dark:text-[#F29479]">
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
              <span className="break-words">{topicError}</span>
            </div>
          )}

          {(generatingTopic || activeTopic) && (
            <div className="pt-6 border-t-[1.5px] border-dashed border-[var(--border-warm)]">
              {generatingTopic ? (
                <div className="py-10 flex flex-col items-center justify-center gap-3 text-center">
                  <VaktaMascot size="lg" mood="thinking" interactive={false} />
                  <div className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    Generating a random {currentDomainInfo.shortLabel} topic...
                  </div>
                  <p className="text-sm text-[var(--ink-body)] flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#E09F3E]" />
                    Tailoring prompt &amp; video outline points
                  </p>
                </div>
              ) : activeTopic ? (
                <>
                  <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-6">
                    <div className="space-y-4 flex-1">
                      {isCustomSelected ? (
                        <div className="space-y-3">
                          <label
                            htmlFor="custom-topic-input"
                            className="block font-display text-xl sm:text-2xl font-bold text-[var(--ink-primary)]"
                          >
                            What do you want to explain today?
                          </label>
                          <div className="flex items-stretch gap-2">
                            <input
                              id="custom-topic-input"
                              type="text"
                              value={customTitle}
                              onChange={(e) => setCustomTitle(e.target.value)}
                              placeholder="e.g., How UPI settles payments in under 2 seconds"
                              className="flex-1 min-w-0 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-4 py-3 text-base text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                            />
                            <button
                              type="button"
                              onClick={handleToggleDictation}
                              disabled={transcribingDictation || loadingMode !== null}
                              title={
                                dictating
                                  ? "Stop Dictation"
                                  : "Speak topic with Sarvam Dictate"
                              }
                              aria-label={
                                dictating
                                  ? "Stop dictation"
                                  : "Dictate custom topic"
                              }
                              className={`paper-btn shrink-0 inline-flex items-center justify-center gap-1.5 rounded-xl px-3.5 py-3 text-xs sm:text-sm font-bold cursor-pointer disabled:opacity-50 ${
                                dictating
                                  ? "bg-[#D95D39] text-white"
                                  : "bg-[var(--paper-kraft)] text-[var(--ink-primary)]"
                              }`}
                            >
                              {transcribingDictation ? (
                                <Loader2 className="h-4 w-4 animate-spin" />
                              ) : dictating ? (
                                <>
                                  <Square className="h-3.5 w-3.5 fill-current" />
                                  <span className="hidden sm:inline">Stop</span>
                                </>
                              ) : (
                                <>
                                  <Mic className="h-4 w-4 text-[#D95D39]" />
                                  <span className="hidden sm:inline">Dictate</span>
                                </>
                              )}
                            </button>
                          </div>

                          {/* Upload PDF / Slide / Notes -> Practice Capsule (Document AI) */}
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border-[1.5px] border-dashed border-[var(--border-warm)] bg-[var(--paper-canvas)] px-4 py-3">
                            <div className="flex items-center gap-2.5 min-w-0">
                              <FileText className="h-4.5 w-4.5 text-[#3D5A80] dark:text-[#93B4DC] shrink-0" />
                              <div className="min-w-0 text-xs sm:text-sm text-[var(--ink-body)]">
                                {sourceDocInfo ? (
                                  <span className="font-semibold text-[var(--ink-primary)] break-words">
                                    Parsed {sourceDocInfo.name} ({sourceDocInfo.pages}{" "}
                                    {sourceDocInfo.pages === 1 ? "page" : "pages"})
                                  </span>
                                ) : (
                                  <span>
                                    Or upload a PDF, resume, or slide image to build a capsule with{" "}
                                    <strong className="text-[var(--ink-primary)]">Document AI</strong>
                                  </span>
                                )}
                              </div>
                            </div>
                            <input
                              ref={fileInputRef}
                              type="file"
                              accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff"
                              onChange={handleDocumentUpload}
                              className="hidden"
                            />
                            <button
                              type="button"
                              onClick={() => fileInputRef.current?.click()}
                              disabled={loadingMode !== null || dictating}
                              className="paper-btn w-full sm:w-auto shrink-0 inline-flex items-center justify-center gap-1.5 rounded-lg bg-[var(--paper-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
                            >
                              {loadingMode === "document" ? (
                                <>
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3D5A80] dark:text-[#93B4DC]" />
                                  <span>Parsing Doc...</span>
                                </>
                              ) : (
                                <>
                                  <FileUp className="h-3.5 w-3.5 text-[#3D5A80] dark:text-[#93B4DC]" />
                                  <span>Upload Doc</span>
                                </>
                              )}
                            </button>
                          </div>

                          {sourceDocInfo && (
                            <p className="text-sm text-[var(--ink-body)] leading-relaxed">
                              {customPrompt}
                            </p>
                          )}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <div className="flex flex-wrap items-center gap-2">
                            {translationSource === "mayura:v1" && (
                              <CutoutBadge tone="slate">
                                <span className="inline-flex items-center gap-1">
                                  <Languages className="h-3 w-3" />
                                  Mayura Translated
                                </span>
                              </CutoutBadge>
                            )}
                            {loadingMode === "translate" && (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-[#3D5A80] dark:text-[#93B4DC]">
                                <Loader2 className="h-3 w-3 animate-spin" />
                                Translating...
                              </span>
                            )}
                          </div>
                          <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
                            {activeTopic.title}
                          </h2>
                          <p className="text-sm sm:text-base text-[var(--ink-body)] leading-relaxed max-w-2xl">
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
                            className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--paper-kraft)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] cursor-pointer"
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
                          className="paper-btn w-full sm:w-auto inline-flex items-center justify-center gap-2 rounded-xl bg-[var(--paper-card)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] cursor-pointer"
                        >
                          {loadingMode === "resources" ? (
                            <>
                              <Loader2 className="h-4 w-4 animate-spin text-[#3D5A80] dark:text-[#93B4DC]" />
                              <span>Generating Study Brief...</span>
                            </>
                          ) : (
                            <>
                              <BookOpen className="h-4 w-4 text-[#3D5A80] dark:text-[#93B4DC]" />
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
                      <div className="w-full lg:w-72 shrink-0 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-kraft)] p-4 space-y-2.5">
                        <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-body)]">
                          Points To Cover
                        </div>
                        <ul className="space-y-1.5 text-xs sm:text-sm text-[var(--ink-primary)]">
                          {activeTopic.expectedKeyPoints.slice(0, 4).map((pt, idx) => (
                            <li key={idx} className="flex items-start gap-2">
                              <Check className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[#3A7D5C] dark:text-[#7AD1A3]" />
                              <span>{pt}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>

                  {/* Study Brief Drawer */}
                  {studyBrief && (
                    <div className="mt-6 pt-6 border-t-[1.5px] border-dashed border-[var(--border-warm)] space-y-5">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-display text-lg font-bold text-[var(--ink-primary)] flex items-center gap-2">
                          <BookOpen className="h-4.5 w-4.5 text-[#3D5A80] dark:text-[#93B4DC]" />
                          Study Brief
                        </h3>
                        <div className="flex flex-wrap items-center gap-2">
                          {briefSource && (
                            <CutoutBadge tone="sage">
                              {briefSource === "sarvam-doc-ai+105b"
                                ? "Document AI + Sarvam 105B"
                                : "Generated by Sarvam 105B"}
                            </CutoutBadge>
                          )}
                          {translationSource === "mayura:v1" && (
                            <CutoutBadge tone="slate">
                              Translated by Mayura
                            </CutoutBadge>
                          )}
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#3D5A80] dark:text-[#93B4DC]">
                            Core Concept
                          </div>
                          <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                            {studyBrief.coreConcept}
                          </p>
                        </div>

                        <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#B57414] dark:text-[#F0BA65] flex items-center gap-1.5">
                            <Lightbulb className="h-3.5 w-3.5" />
                            Real-World Analogy
                          </div>
                          <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                            {studyBrief.analogy}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-card)] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[#3A7D5C] dark:text-[#7AD1A3]">
                            Key Sub-Topics to Cover
                          </div>
                          <ul className="space-y-1.5 text-sm text-[var(--ink-primary)] list-disc pl-5">
                            {studyBrief.keySubTopics.map((pt, i) => (
                              <li key={i}>{pt}</li>
                            ))}
                          </ul>
                        </div>

                        <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-card)] p-4 space-y-2">
                          <div className="text-xs font-bold uppercase tracking-wider text-[var(--ink-body)] flex items-center gap-1.5">
                            <Compass className="h-3.5 w-3.5" />
                            Recommended Reading Angles
                          </div>
                          <ul className="space-y-1.5 text-sm text-[var(--ink-body)] list-disc pl-5">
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
