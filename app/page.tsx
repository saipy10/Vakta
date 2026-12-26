"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  ChevronDown,
  ChevronUp,
  Cpu,
  FileText,
  Globe,
  GraduationCap,
  Loader2,
  Mic,
  RotateCcw,
  Shuffle,
  Square,
  Target,
  Upload,
  Users,
  Video,
  Volume2,
} from "lucide-react";
import { clsx } from "clsx";
import {
  AUDIENCE_PRESETS,
  CATEGORY_SHORT_LIST,
  CHARACTER_ORDER,
  CHARACTERS,
  getCharacter,
  isValidCharacterId,
  type AudiencePreset,
  type CharacterId,
  type CharacterMood,
} from "@/lib/characters";
import { LiveAcousticTracker } from "@/lib/audio-metrics";
import {
  loadPrefs,
  saveActiveTopic,
  savePrefs,
  saveScorecard,
} from "@/lib/storage";
import type { AcousticMetrics, DomainId, SpeechLanguage } from "@/lib/types";
import type { CharacterScriptResponse } from "@/app/api/character-script/route";
import type { CharacterFeedbackResponse } from "@/app/api/character-feedback/route";
import { CharacterAvatar } from "@/components/character/CharacterAvatar";
import { FullBodyCharacter } from "@/components/character/FullBodyCharacter";
import { SpeechBubble } from "@/components/character/SpeechBubble";
import { MinimalTopBar } from "@/components/character/MinimalTopBar";
import { useCharacterVoice } from "@/components/character/useCharacterVoice";

type Stage =
  | "boot"
  | "select"
  | "intro"
  | "category"
  | "audience"
  | "generating"
  | "read"
  | "analyzing"
  | "feedback";

const LANG_OPTIONS: { code: SpeechLanguage; label: string }[] = [
  { code: "en-IN", label: "EN" },
  { code: "hi-IN", label: "HI" },
  { code: "mr-IN", label: "MR" },
];

function AudienceIcon({
  icon,
  className,
}: {
  icon: AudiencePreset["icon"];
  className?: string;
}) {
  switch (icon) {
    case "briefcase":
      return <Briefcase className={className} />;
    case "target":
      return <Target className={className} />;
    case "cpu":
      return <Cpu className={className} />;
    case "users":
      return <Users className={className} />;
    case "graduation":
      return <GraduationCap className={className} />;
    default:
      return <Globe className={className} />;
  }
}

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, "0")}`;
}

export default function VaktaCharacterHome() {
  const [stage, setStage] = useState<Stage>("boot");
  const [characterId, setCharacterId] = useState<CharacterId>("kabir");
  const [isReturning, setIsReturning] = useState(false);
  const [language, setLanguage] = useState<SpeechLanguage>("en-IN");

  // Selection state
  const [domain, setDomain] = useState<DomainId>("tech");
  const [customTopic, setCustomTopic] = useState("");
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [audience, setAudience] = useState("Investors");
  const [customAudience, setCustomAudience] = useState("");

  // Dictate state for custom topic
  const [dictating, setDictating] = useState(false);
  const [dictateBusy, setDictateBusy] = useState(false);
  const dictateRecRef = useRef<MediaRecorder | null>(null);
  const dictateStreamRef = useRef<MediaStream | null>(null);
  const dictateChunksRef = useRef<Blob[]>([]);

  // Script & Feedback
  const [script, setScript] = useState<CharacterScriptResponse | null>(null);
  const [feedback, setFeedback] = useState<CharacterFeedbackResponse | null>(null);
  const [showDetails, setShowDetails] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const seenTitlesRef = useRef<string[]>([]);

  // Live Reading Recorder
  const [isRecording, setIsRecording] = useState(false);
  const [recordSec, setRecordSec] = useState(0);
  const [liveLevel, setLiveLevel] = useState(0);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const trackerRef = useRef<LiveAcousticTracker | null>(null);
  const timerRef = useRef<number | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  const voice = useCharacterVoice(false);
  const character = getCharacter(characterId);
  const copy = character.copy[language];

  // Hydrate saved preferences (first-time users go to "select")
  useEffect(() => {
    const prefs = loadPrefs();
    if (prefs.preferredLanguage) {
      setLanguage(prefs.preferredLanguage);
    }
    if (prefs.voiceMuted) {
      voice.setMuted(true);
    }
    if (isValidCharacterId(prefs.selectedCharacterId)) {
      setCharacterId(prefs.selectedCharacterId);
      setIsReturning(true);
      setStage("intro");
    } else {
      setStage("select");
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cleanup active mic streams on unmount
  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      dictateStreamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const stopRecordingStreams = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    setLiveLevel(0);
    setIsRecording(false);
  }, []);

  const handleToggleMute = () => {
    const nextMuted = !voice.muted;
    voice.toggleMuted();
    savePrefs({ voiceMuted: nextMuted });
  };

  const handleLanguageChange = (next: SpeechLanguage) => {
    setLanguage(next);
    savePrefs({ preferredLanguage: next });
    voice.stop();
  };

  // Preview a character's voice on the selection screen
  const handlePreviewVoice = (id: CharacterId, e: React.MouseEvent) => {
    e.stopPropagation();
    const c = CHARACTERS[id];
    if (voice.isSpeaking && voice.speakingCharacterId === id) {
      voice.stop();
      return;
    }
    voice.speak({
      characterId: id,
      text: c.copy[language].preview,
      languageCode: language,
      force: true,
    });
  };

  // Select a character and enter guided full-body stage
  const handleSelectCharacter = (id: CharacterId) => {
    setCharacterId(id);
    setIsReturning(false);
    savePrefs({ selectedCharacterId: id });
    setError(null);
    setScript(null);
    setFeedback(null);
    setStage("intro");
    voice.speak({
      characterId: id,
      text: CHARACTERS[id].copy[language].intro,
      languageCode: language,
    });
  };

  const goToCategory = () => {
    setError(null);
    setShowCustomInput(false);
    setStage("category");
    voice.speak({
      characterId,
      text: copy.askCategory,
      languageCode: language,
    });
  };

  const handlePickCategory = (picked: DomainId) => {
    setDomain(picked);
    savePrefs({ selectedDomain: picked });
    setError(null);
    if (picked === "custom") {
      setShowCustomInput(true);
      return;
    }
    setStage("audience");
    voice.speak({
      characterId,
      text: copy.askAudience,
      languageCode: language,
    });
  };

  const handleConfirmCustomTopic = () => {
    if (!customTopic.trim()) return;
    setError(null);
    setStage("audience");
    voice.speak({
      characterId,
      text: copy.askAudience,
      languageCode: language,
    });
  };

  // Sarvam Dictate for custom topic input
  const handleToggleDictate = async () => {
    if (dictating && dictateRecRef.current) {
      dictateRecRef.current.stop();
      return;
    }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      dictateStreamRef.current = stream;
      dictateChunksRef.current = [];
      const rec = new MediaRecorder(stream);
      dictateRecRef.current = rec;
      rec.ondataavailable = (e) => {
        if (e.data.size > 0) dictateChunksRef.current.push(e.data);
      };
      rec.onstop = async () => {
        setDictating(false);
        stream.getTracks().forEach((t) => t.stop());
        dictateStreamRef.current = null;
        const blob = new Blob(dictateChunksRef.current, {
          type: rec.mimeType || "audio/webm",
        });
        if (blob.size === 0) return;
        setDictateBusy(true);
        try {
          const fd = new FormData();
          fd.append("audio", blob, "topic.webm");
          fd.append("languageCode", language);
          const res = await fetch("/api/dictate", { method: "POST", body: fd });
          const data = await res.json();
          if (!res.ok) throw new Error(data.error || "Dictation failed");
          if (data.text) setCustomTopic(data.text);
        } catch (err) {
          setError(err instanceof Error ? err.message : "Could not transcribe.");
        } finally {
          setDictateBusy(false);
        }
      };
      rec.start();
      setDictating(true);
      window.setTimeout(() => {
        if (rec.state === "recording") rec.stop();
      }, 20000);
    } catch {
      setError("Mic access needed for dictation.");
    }
  };

  // Generate lines with Sarvam 105B (+ Mayura)
  const fetchScript = useCallback(
    async (targetAudience: string, targetDomain: DomainId = domain) => {
      setError(null);
      setStage("generating");
      voice.stop();

      try {
        const res = await fetch("/api/character-script", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            characterId,
            domain: targetDomain,
            customTopic: targetDomain === "custom" ? customTopic.trim() : "",
            audience: targetAudience,
            language,
            avoidTitles: seenTitlesRef.current,
          }),
        });
        const data = (await res.json()) as CharacterScriptResponse & {
          error?: string;
        };
        if (!res.ok || !Array.isArray(data.lines) || data.lines.length === 0) {
          throw new Error(data.error || "Could not prepare lines to read.");
        }
        seenTitlesRef.current = [...seenTitlesRef.current.slice(-6), data.title];
        setScript(data);
        setAudience(targetAudience);
        setFeedback(null);
        setShowDetails(false);
        setStage("read");

        saveActiveTopic({
          id: `char-topic-${Date.now()}`,
          domain: targetDomain,
          title: data.title,
          prompt: data.lines.join(" "),
          estimatedMinutes: 1,
          expectedKeyPoints: data.expectedKeyPoints,
          language,
        });

        voice.speak({
          characterId,
          text: data.cue || copy.readFallbackCue,
          languageCode: language,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not generate lines."
        );
        setStage("audience");
      }
    },
    [characterId, copy.readFallbackCue, customTopic, domain, language, voice]
  );

  const handlePickAudience = (picked: string) => {
    setAudience(picked);
    setCustomAudience("");
    fetchScript(picked);
  };

  // Submit audio to Sarvam Saaras + 105B + Prism feedback pipeline
  const analyzeReading = useCallback(
    async (blob: Blob, filename: string, acoustic: AcousticMetrics) => {
      if (!script) return;
      voice.stop();
      setError(null);
      setStage("analyzing");

      try {
        const fd = new FormData();
        fd.append("audio", blob, filename);
        fd.append("characterId", characterId);
        fd.append("domain", domain);
        fd.append("audience", script.audience);
        fd.append("topicTitle", script.title);
        fd.append("languageCode", language);
        fd.append("scriptLines", JSON.stringify(script.lines));
        fd.append("expectedKeyPoints", JSON.stringify(script.expectedKeyPoints));
        fd.append("acoustic", JSON.stringify(acoustic));

        const res = await fetch("/api/character-feedback", {
          method: "POST",
          body: fd,
        });
        const data = (await res.json()) as CharacterFeedbackResponse & {
          error?: string;
        };
        if (!res.ok || !data.scorecard) {
          throw new Error(data.error || "Analysis failed.");
        }

        saveScorecard(data.scorecard);
        setFeedback(data);
        setShowDetails(false);
        setStage("feedback");

        voice.speak({
          characterId,
          text: data.spokenVerdict,
          languageCode: language,
        });
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Could not analyze recording."
        );
        setStage("read");
      }
    },
    [characterId, domain, language, script, voice]
  );

  const handleStartReading = async () => {
    voice.stop();
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const tracker = new LiveAcousticTracker();
      trackerRef.current = tracker;
      tracker.start(stream, (rms) => {
        setLiveLevel(Math.min(100, Math.round(rms * 420)));
      });

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const mime = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mime });
        const finalAcoustic = trackerRef.current?.stop() ?? {
          durationSeconds: Math.max(1, recordSec || 10),
          wpm: 130,
          pauseRatio: 0.15,
          volumeVariance: 55,
          pitchModulation: 55,
          averageRms: 0.1,
          silenceCount: 2,
        };
        trackerRef.current = null;
        stopRecordingStreams();
        if (blob.size > 0) {
          analyzeReading(blob, "reading.webm", finalAcoustic);
        }
      };

      recorder.start();
      setIsRecording(true);
      setRecordSec(0);
      timerRef.current = window.setInterval(() => {
        setRecordSec((s) => s + 1);
      }, 1000);
    } catch {
      setError("Allow microphone access to read aloud, or upload an audio clip.");
    }
  };

  const handleStopReading = () => {
    if (recorderRef.current && recorderRef.current.state !== "inactive") {
      recorderRef.current.stop();
    } else {
      stopRecordingStreams();
    }
  };

  const handleUploadAudio = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    voice.stop();

    const tempUrl = URL.createObjectURL(file);
    const el = new Audio(tempUrl);
    let submitted = false;
    const submitWithDuration = (dur: number) => {
      if (submitted) return;
      submitted = true;
      URL.revokeObjectURL(tempUrl);
      analyzeReading(file, file.name, {
        durationSeconds: Math.max(1, Math.round(dur || 30)),
        wpm: 130,
        pauseRatio: 0.15,
        volumeVariance: 55,
        pitchModulation: 55,
        averageRms: 0.1,
        silenceCount: 2,
      });
    };
    el.addEventListener("loadedmetadata", () => submitWithDuration(el.duration));
    el.addEventListener("error", () => submitWithDuration(30));
    window.setTimeout(() => submitWithDuration(30), 1500);
  };

  // Compute full-body mood
  const currentMood: CharacterMood = isRecording
    ? "listening"
    : stage === "generating" || stage === "analyzing"
    ? "thinking"
    : voice.isSpeaking && voice.speakingCharacterId === characterId
    ? "speaking"
    : stage === "feedback"
    ? (feedback?.scorecard.scores.overallReadiness ?? 0) >= 75
      ? "happy"
      : "coaching"
    : "idle";

  const isVoiceBusyHere =
    voice.isSpeaking && voice.speakingCharacterId === characterId;
  const isVoiceLoadingHere =
    voice.isLoading && voice.speakingCharacterId === characterId;

  const moodLabel =
    currentMood === "speaking"
      ? "Speaking"
      : currentMood === "listening"
      ? "Listening"
      : currentMood === "thinking"
      ? "Thinking"
      : currentMood === "happy"
      ? "Impressed"
      : currentMood === "coaching"
      ? "Coaching"
      : character.role;

  const stepIndex =
    stage === "category"
      ? 0
      : stage === "audience"
      ? 1
      : stage === "generating" || stage === "read"
      ? 2
      : stage === "analyzing" || stage === "feedback"
      ? 3
      : -1;

  if (stage === "boot") {
    return <div className="min-h-[100dvh] bg-[var(--paper-canvas)]" />;
  }

  return (
    <div className="min-h-[100dvh] flex flex-col bg-[var(--paper-canvas)] text-[var(--ink-primary)] transition-colors duration-300">
      <MinimalTopBar
        characterId={stage === "select" ? null : characterId}
        muted={voice.muted}
        onToggleMute={handleToggleMute}
        onSwitchCharacter={
          stage !== "select"
            ? () => {
                voice.stop();
                stopRecordingStreams();
                setStage("select");
              }
            : undefined
        }
        onLogoClick={() => {
          voice.stop();
          stopRecordingStreams();
          setStage(isReturning || isValidCharacterId(characterId) ? "intro" : "select");
        }}
      />

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col items-center justify-center px-4 pb-10 pt-2 sm:px-6">
        {/* Step Progress Dots */}
        {stepIndex >= 0 && (
          <div
            className="mb-4 sm:mb-6 flex items-center gap-2"
            aria-label={`Step ${stepIndex + 1} of 4`}
          >
            {[0, 1, 2, 3].map((idx) => (
              <span
                key={idx}
                className={clsx(
                  "h-2 rounded-full border border-[var(--ink-outline)] transition-all duration-300",
                  idx === stepIndex ? "w-7" : "w-2",
                  idx <= stepIndex
                    ? "opacity-100"
                    : "bg-[var(--border-warm)] opacity-55"
                )}
                style={
                  idx <= stepIndex
                    ? { backgroundColor: character.accent }
                    : undefined
                }
              />
            ))}
          </div>
        )}

        {/* Inline Error Toast */}
        {error && (
          <div className="mb-4 flex w-full max-w-lg items-center gap-2 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/12 px-4 py-2.5 text-sm font-medium text-[#D95D39] animate-[fade-up_200ms_ease-out]">
            <AlertCircle className="h-4 w-4 shrink-0" />
            <span className="break-words">{error}</span>
          </div>
        )}

        {/* ────────────────────────────────────────────────────────── */}
        {/* STAGE: CHARACTER SELECTION (First-time users land here)    */}
        {/* ────────────────────────────────────────────────────────── */}
        {stage === "select" && (
          <section className="w-full max-w-4xl space-y-7 text-center animate-[fade-up_280ms_ease-out]">
            <div className="space-y-2">
              <h1 className="font-display text-3xl sm:text-5xl font-bold tracking-tight text-[var(--ink-primary)]">
                Pick your coach
              </h1>
              <p className="text-sm sm:text-base text-[var(--ink-body)]">
                Each has their own personality &amp; Sarvam voice.
              </p>
            </div>

            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5 sm:gap-5">
              {CHARACTER_ORDER.map((id) => {
                const c = CHARACTERS[id];
                const isPreviewing =
                  voice.isSpeaking && voice.speakingCharacterId === id;
                const isPreviewLoading =
                  voice.isLoading && voice.speakingCharacterId === id;
                return (
                  <div
                    key={id}
                    role="button"
                    tabIndex={0}
                    onClick={() => handleSelectCharacter(id)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        handleSelectCharacter(id);
                      }
                    }}
                    className="group relative flex flex-col items-center gap-3 rounded-2xl border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-4 sm:p-5 shadow-[4px_4px_0px_var(--shadow-warm)] transition-all hover:-translate-y-1 hover:shadow-[5px_6px_0px_var(--shadow-hard)] active:translate-y-0.5 cursor-pointer"
                  >
                    <CharacterAvatar
                      characterId={id}
                      size="md"
                      mood={isPreviewing ? "speaking" : "idle"}
                      mouthOpen={isPreviewing ? voice.mouthOpen : 0}
                      showHalo={isPreviewing}
                    />

                    <div className="space-y-0.5">
                      <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                        {c.name}
                      </h2>
                      <p
                        className="text-xs font-bold uppercase tracking-wider"
                        style={{ color: c.accent }}
                      >
                        {c.role}
                      </p>
                      <p className="text-[11px] text-[var(--ink-muted)] pt-0.5">
                        {c.vibe}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => handlePreviewVoice(id, e)}
                      className={clsx(
                        "mt-1 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--ink-outline)] px-3 py-1 text-xs font-bold transition-colors cursor-pointer",
                        isPreviewing
                          ? "text-white"
                          : "bg-[var(--paper-kraft)] text-[var(--ink-primary)] hover:opacity-85"
                      )}
                      style={
                        isPreviewing ? { backgroundColor: c.accent } : undefined
                      }
                      aria-label={`Hear ${c.name}'s voice`}
                    >
                      {isPreviewLoading ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : isPreviewing ? (
                        <Square className="h-2.5 w-2.5 fill-current" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                      <span>{isPreviewing ? "Stop" : "Hear"}</span>
                    </button>
                  </div>
                );
              })}
            </div>

            {/* Minimal Language Switcher */}
            <div className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-1">
              {LANG_OPTIONS.map((opt) => (
                <button
                  key={opt.code}
                  type="button"
                  onClick={() => handleLanguageChange(opt.code)}
                  className={clsx(
                    "rounded-full px-3.5 py-1 text-xs font-bold transition-colors cursor-pointer",
                    language === opt.code
                      ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                      : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </section>
        )}

        {/* ────────────────────────────────────────────────────────── */}
        {/* PERSISTENT FULL-BODY STAGE (All stages after selection)    */}
        {/* ────────────────────────────────────────────────────────── */}
        {stage !== "select" && (
          <div className="flex w-full flex-col md:flex-row items-center md:items-center justify-center gap-5 sm:gap-8 lg:gap-12">
            {/* Persistent Full-Body Animated Character Column */}
            <div className="relative flex flex-col items-center shrink-0 md:sticky md:top-24">
              <div className="relative">
                {stage === "intro" ? (
                  <CharacterAvatar
                    key={`intro-${characterId}`}
                    characterId={characterId}
                    mood={currentMood}
                    mouthOpen={isVoiceBusyHere ? voice.mouthOpen : 0}
                    size="hero"
                    showHalo
                    interactive
                  />
                ) : (
                  <FullBodyCharacter
                    key={characterId}
                    characterId={characterId}
                    mood={currentMood}
                    mouthOpen={isVoiceBusyHere ? voice.mouthOpen : 0}
                    size={stage === "read" ? "md" : "lg"}
                  />
                )}

                {/* Score medal floating beside full-body character on feedback */}
                {stage === "feedback" && feedback?.hasClearSpeech && (
                  <div
                    className="absolute right-1 top-6 sm:-right-2 flex h-16 w-16 flex-col items-center justify-center rounded-full border-[2px] border-[var(--ink-outline)] bg-[var(--paper-card)] shadow-[3px_3px_0px_var(--shadow-hard)] animate-[fb-enter_450ms_ease-out]"
                    title="Overall speaking score"
                  >
                    <span
                      className="font-mono-num text-xl font-bold leading-none"
                      style={{ color: character.accent }}
                    >
                      {feedback.scorecard.scores.overallReadiness}
                    </span>
                    <span className="text-[9px] font-bold uppercase text-[var(--ink-muted)]">
                      score
                    </span>
                  </div>
                )}
              </div>

              {/* Quiet Name & Live Mood Pill (shown only on intro portrait, not full bodies) */}
              {stage === "intro" && (
                <div className="mt-1 inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-3 py-1 text-[11px] font-bold shadow-[2px_2px_0px_var(--shadow-warm)]">
                  <span
                    className={clsx(
                      "h-2 w-2 rounded-full",
                      (currentMood === "speaking" ||
                        currentMood === "listening" ||
                        currentMood === "thinking") &&
                        "animate-pulse"
                    )}
                    style={{ backgroundColor: character.accent }}
                  />
                  <span className="text-[var(--ink-primary)]">{character.name}</span>
                  <span className="text-[var(--ink-muted)]">·</span>
                  <span className="text-[var(--ink-body)]">{moodLabel}</span>
                </div>
              )}
            </div>

            {/* Dynamic Right-Hand Interaction Column */}
            <div className="w-full max-w-xl flex flex-col items-center md:items-start gap-5 animate-[fade-up_260ms_ease-out]">
              {/* ── INTRO ── */}
              {stage === "intro" && (
                <>
                  <SpeechBubble
                    characterId={characterId}
                    text={isReturning ? copy.welcomeBack : copy.intro}
                    isSpeaking={isVoiceBusyHere}
                    isLoadingVoice={isVoiceLoadingHere}
                    onReplay={() =>
                      voice.speak({
                        characterId,
                        text: isReturning ? copy.welcomeBack : copy.intro,
                        languageCode: language,
                        force: true,
                      })
                    }
                    onStop={voice.stop}
                    pointer="left"
                    className="w-full"
                  />

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3">
                    <button
                      type="button"
                      onClick={goToCategory}
                      className="paper-btn inline-flex items-center gap-2 rounded-full px-8 py-3.5 text-base font-bold text-white cursor-pointer"
                      style={{ backgroundColor: character.accent }}
                    >
                      <span>Let&apos;s begin</span>
                      <ArrowRight className="h-4.5 w-4.5" />
                    </button>
                  </div>

                  <div className="flex items-center gap-2 text-xs text-[var(--ink-muted)]">
                    <div className="inline-flex items-center gap-0.5 rounded-full border border-[var(--border-warm)] bg-[var(--paper-card)] p-0.5">
                      {LANG_OPTIONS.map((opt) => (
                        <button
                          key={opt.code}
                          type="button"
                          onClick={() => handleLanguageChange(opt.code)}
                          className={clsx(
                            "rounded-full px-2.5 py-0.5 text-[11px] font-bold transition-colors cursor-pointer",
                            language === opt.code
                              ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                              : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                    <span>·</span>
                    <button
                      type="button"
                      onClick={() => {
                        voice.stop();
                        setStage("select");
                      }}
                      className="hover:text-[var(--ink-primary)] font-semibold cursor-pointer"
                    >
                      Switch coach
                    </button>
                  </div>
                </>
              )}

              {/* ── CATEGORY ── */}
              {stage === "category" && (
                <>
                  <SpeechBubble
                    characterId={characterId}
                    text={copy.askCategory}
                    isSpeaking={isVoiceBusyHere}
                    isLoadingVoice={isVoiceLoadingHere}
                    onReplay={() =>
                      voice.speak({
                        characterId,
                        text: copy.askCategory,
                        languageCode: language,
                        force: true,
                      })
                    }
                    onStop={voice.stop}
                    pointer="left"
                    className="w-full"
                  />

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3 w-full">
                    {CATEGORY_SHORT_LIST.map((cat) => {
                      const active =
                        domain === cat.id && (cat.id !== "custom" || showCustomInput);
                      return (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => handlePickCategory(cat.id)}
                          className={clsx(
                            "paper-btn rounded-full px-5 py-2.5 text-sm sm:text-base font-bold cursor-pointer",
                            active
                              ? "text-white"
                              : "bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
                          )}
                          style={
                            active ? { backgroundColor: character.accent } : undefined
                          }
                        >
                          {cat.label}
                        </button>
                      );
                    })}
                  </div>

                  {showCustomInput && (
                    <div className="flex w-full max-w-md items-center gap-2 animate-[fade-up_200ms_ease-out]">
                      <input
                        type="text"
                        value={customTopic}
                        onChange={(e) => setCustomTopic(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleConfirmCustomTopic();
                        }}
                        placeholder="Type or speak your topic..."
                        autoFocus
                        className="flex-1 min-w-0 rounded-full border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-4 py-2.5 text-sm font-medium text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={handleToggleDictate}
                        disabled={dictateBusy}
                        title="Dictate topic with Sarvam"
                        aria-label="Dictate topic"
                        className={clsx(
                          "paper-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full cursor-pointer",
                          dictating
                            ? "bg-[#D95D39] text-white"
                            : "bg-[var(--paper-kraft)] text-[var(--ink-primary)]"
                        )}
                      >
                        {dictateBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : dictating ? (
                          <Square className="h-3.5 w-3.5 fill-current" />
                        ) : (
                          <Mic className="h-4 w-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={handleConfirmCustomTopic}
                        disabled={!customTopic.trim()}
                        className="paper-btn flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-white cursor-pointer disabled:opacity-45"
                        style={{ backgroundColor: character.accent }}
                        aria-label="Continue with custom topic"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={() => setStage("intro")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                </>
              )}

              {/* ── AUDIENCE ── */}
              {stage === "audience" && (
                <>
                  <SpeechBubble
                    characterId={characterId}
                    text={copy.askAudience}
                    isSpeaking={isVoiceBusyHere}
                    isLoadingVoice={isVoiceLoadingHere}
                    onReplay={() =>
                      voice.speak({
                        characterId,
                        text: copy.askAudience,
                        languageCode: language,
                        force: true,
                      })
                    }
                    onStop={voice.stop}
                    pointer="left"
                    className="w-full"
                  />

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2.5 sm:gap-3 w-full">
                    {AUDIENCE_PRESETS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => handlePickAudience(opt.id)}
                        className="paper-btn inline-flex items-center gap-2 rounded-full bg-[var(--paper-card)] px-4 py-2.5 text-sm font-bold text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] cursor-pointer"
                      >
                        <AudienceIcon
                          icon={opt.icon}
                          className="h-4 w-4 text-[var(--ink-body)]"
                        />
                        <span>{opt.label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex w-full max-w-sm items-center gap-2">
                    <input
                      type="text"
                      value={customAudience}
                      onChange={(e) => setCustomAudience(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && customAudience.trim()) {
                          fetchScript(customAudience.trim());
                        }
                      }}
                      placeholder="Or anyone else..."
                      className="flex-1 min-w-0 rounded-full border-[1.5px] border-dashed border-[var(--ink-outline)] bg-[var(--paper-card)] px-4 py-2 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:border-solid focus:outline-none"
                    />
                    {customAudience.trim() && (
                      <button
                        type="button"
                        onClick={() => fetchScript(customAudience.trim())}
                        className="paper-btn flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-white cursor-pointer"
                        style={{ backgroundColor: character.accent }}
                        aria-label="Use custom audience"
                      >
                        <ArrowRight className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => setStage("category")}
                    className="inline-flex items-center gap-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>
                </>
              )}

              {/* ── GENERATING / ANALYZING ── */}
              {(stage === "generating" || stage === "analyzing") && (
                <div className="w-full space-y-4 text-center md:text-left py-4">
                  <p className="font-display text-2xl sm:text-3xl font-bold text-[var(--ink-primary)]">
                    {stage === "generating" ? copy.generating : copy.analyzing}
                  </p>
                  <div className="inline-flex items-center gap-2 rounded-full border border-[var(--border-warm)] bg-[var(--paper-card)] px-3.5 py-1.5 text-xs font-mono-num uppercase tracking-wider text-[var(--ink-muted)]">
                    <Loader2 className="h-3.5 w-3.5 animate-spin" style={{ color: character.accent }} />
                    <span>
                      {stage === "generating"
                        ? "Sarvam 105B"
                        : "Saaras · 105B · Prism"}
                    </span>
                  </div>
                </div>
              )}

              {/* ── READ LINES ── */}
              {stage === "read" && script && (
                <>
                  <SpeechBubble
                    characterId={characterId}
                    text={
                      isRecording
                        ? `Listening… speak right to your ${script.audience}.`
                        : script.cue
                    }
                    isSpeaking={isVoiceBusyHere}
                    isLoadingVoice={isVoiceLoadingHere}
                    onReplay={() =>
                      voice.speak({
                        characterId,
                        text: script.cue,
                        languageCode: language,
                        force: true,
                      })
                    }
                    onStop={voice.stop}
                    pointer="left"
                    size="md"
                    className="w-full"
                  />

                  {/* Minimal Teleprompter Lines Card */}
                  <div className="w-full rounded-2xl border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-5 sm:p-7 shadow-[0_8px_0_-2px_var(--shadow-layer),0_8px_0_0_var(--ink-outline)] space-y-4 transition-colors duration-300">
                    <div className="flex items-center justify-between gap-2 text-xs font-bold uppercase tracking-wider text-[var(--ink-muted)]">
                      <span className="truncate">
                        {script.title} · {script.audience}
                      </span>
                      <button
                        type="button"
                        onClick={() => fetchScript(script.audience)}
                        disabled={isRecording}
                        title="New lines"
                        className="inline-flex shrink-0 items-center gap-1 rounded-full border border-[var(--border-warm)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-body)] hover:border-[var(--ink-outline)] hover:text-[var(--ink-primary)] cursor-pointer disabled:opacity-40"
                      >
                        <Shuffle className="h-3 w-3" />
                        <span>New</span>
                      </button>
                    </div>

                    <div className="space-y-3">
                      {script.lines.map((line, i) => (
                        <p
                          key={i}
                          className="font-display text-lg sm:text-xl leading-[1.5] text-[var(--ink-primary)]"
                        >
                          {line}
                        </p>
                      ))}
                    </div>

                    {script.deliveryFocus.length > 0 && (
                      <div className="flex flex-wrap gap-2 pt-3 border-t border-dashed border-[var(--border-warm)]">
                        {script.deliveryFocus.map((cue, i) => (
                          <span
                            key={i}
                            className="rounded-full px-3 py-1 text-xs font-semibold border border-[var(--border-warm)] bg-[var(--paper-kraft)]"
                            style={{ color: character.accent }}
                          >
                            {cue}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Record Control Stage */}
                  <div className="flex w-full flex-col sm:flex-row items-center justify-between gap-4 pt-1">
                    <div className="flex items-center gap-3.5">
                      <div className="relative flex items-center justify-center">
                        {isRecording && (
                          <span
                            className="absolute inset-0 rounded-full transition-transform duration-100 opacity-30"
                            style={{
                              backgroundColor: character.accent,
                              transform: `scale(${1.2 + liveLevel * 0.008})`,
                            }}
                          />
                        )}
                        <button
                          type="button"
                          onClick={isRecording ? handleStopReading : handleStartReading}
                          aria-label={isRecording ? "Stop recording" : "Start speaking"}
                          className="paper-btn relative flex h-16 w-16 items-center justify-center rounded-full text-white cursor-pointer"
                          style={{
                            backgroundColor: isRecording ? "#1E1B18" : character.accent,
                          }}
                        >
                          {isRecording ? (
                            <Square className="h-6 w-6 fill-current" />
                          ) : (
                            <Mic className="h-7 w-7" />
                          )}
                        </button>
                      </div>
                      <div className="text-left">
                        <div className="font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                          {isRecording ? formatSeconds(recordSec) : "Tap to read aloud"}
                        </div>
                        <div className="text-[11px] text-[var(--ink-muted)]">
                          {isRecording ? "Tap to finish" : `Speak to ${script.audience}`}
                        </div>
                      </div>
                    </div>

                    {!isRecording && (
                      <div className="flex items-center gap-3 text-xs font-semibold text-[var(--ink-muted)]">
                        <input
                          ref={uploadRef}
                          type="file"
                          accept="audio/*"
                          onChange={handleUploadAudio}
                          className="hidden"
                        />
                        <button
                          type="button"
                          onClick={() => uploadRef.current?.click()}
                          className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)] cursor-pointer"
                        >
                          <Upload className="h-3.5 w-3.5" />
                          <span>Upload</span>
                        </button>
                        <span>·</span>
                        <Link
                          href="/studio"
                          className="inline-flex items-center gap-1 hover:text-[var(--ink-primary)]"
                        >
                          <Video className="h-3.5 w-3.5" />
                          <span>Video</span>
                        </Link>
                        <span>·</span>
                        <button
                          type="button"
                          onClick={() => setStage("audience")}
                          className="hover:text-[var(--ink-primary)] cursor-pointer"
                        >
                          Back
                        </button>
                      </div>
                    )}
                  </div>
                </>
              )}

              {/* ── FEEDBACK ── */}
              {stage === "feedback" && feedback && (
                <>
                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-2">
                    <span
                      className="rounded-full border-[1.5px] border-[var(--ink-outline)] px-3 py-0.5 text-xs font-bold text-white"
                      style={{ backgroundColor: character.accent }}
                    >
                      {feedback.headline}
                    </span>
                    {feedback.scorecard.toastmastersBand && (
                      <span className="rounded-full border border-[var(--border-warm)] bg-[var(--paper-card)] px-2.5 py-0.5 text-[11px] font-bold text-[var(--ink-body)]">
                        {feedback.scorecard.toastmastersBand}
                      </span>
                    )}
                  </div>

                  <SpeechBubble
                    characterId={characterId}
                    text={feedback.spokenVerdict}
                    isSpeaking={isVoiceBusyHere}
                    isLoadingVoice={isVoiceLoadingHere}
                    onReplay={() =>
                      voice.speak({
                        characterId,
                        text: feedback.spokenVerdict,
                        languageCode: language,
                        force: true,
                      })
                    }
                    onStop={voice.stop}
                    pointer="left"
                    size="md"
                    className="w-full text-left"
                  />

                  <div className="grid w-full grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div className="rounded-2xl border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-4 shadow-[4px_4px_0px_var(--shadow-warm)] space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#D95D39]">
                        What&apos;s lacking
                      </h3>
                      <ul className="space-y-2 text-sm font-medium text-[var(--ink-primary)]">
                        {feedback.whatsLacking.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#D95D39]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="rounded-2xl border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-4 shadow-[4px_4px_0px_var(--shadow-warm)] space-y-2.5">
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#3A7D5C]">
                        Improve next
                      </h3>
                      <ul className="space-y-2 text-sm font-medium text-[var(--ink-primary)]">
                        {feedback.improveNext.map((item, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#3A7D5C]" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </div>

                  {feedback.hasClearSpeech && (
                    <div className="grid w-full grid-cols-4 gap-2 rounded-2xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-kraft)] p-3 text-center">
                      <div>
                        <div className="font-mono-num text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                          {feedback.scorecard.acoustic.wpm}
                        </div>
                        <div className="text-[10px] font-bold uppercase text-[var(--ink-body)]">
                          WPM
                        </div>
                      </div>
                      <div>
                        <div className="font-mono-num text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                          {feedback.scorecard.acoustic.pitchModulation}
                        </div>
                        <div className="text-[10px] font-bold uppercase text-[var(--ink-body)]">
                          Energy
                        </div>
                      </div>
                      <div>
                        <div className="font-mono-num text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                          {feedback.scorecard.grammarAndClarity.fillerWordCount}
                        </div>
                        <div className="text-[10px] font-bold uppercase text-[var(--ink-body)]">
                          Fillers
                        </div>
                      </div>
                      <div>
                        <div className="font-mono-num text-base sm:text-lg font-bold text-[var(--ink-primary)]">
                          {feedback.scriptMatch}%
                        </div>
                        <div className="text-[10px] font-bold uppercase text-[var(--ink-body)]">
                          Match
                        </div>
                      </div>
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => {
                        voice.stop();
                        setFeedback(null);
                        setStage("read");
                      }}
                      className="paper-btn inline-flex items-center gap-2 rounded-full px-6 py-3 text-sm font-bold text-white cursor-pointer"
                      style={{ backgroundColor: character.accent }}
                    >
                      <RotateCcw className="h-4 w-4" />
                      <span>Try again</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        voice.stop();
                        setScript(null);
                        setFeedback(null);
                        goToCategory();
                      }}
                      className="paper-btn inline-flex items-center gap-2 rounded-full bg-[var(--paper-card)] px-6 py-3 text-sm font-bold text-[var(--ink-primary)] cursor-pointer"
                    >
                      <span>New round</span>
                      <ArrowRight className="h-4 w-4" />
                    </button>

                    <Link
                      href={`/report/${feedback.scorecard.id}`}
                      className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--border-warm)] px-4 py-2.5 text-xs font-bold text-[var(--ink-body)] hover:border-[var(--ink-outline)] hover:text-[var(--ink-primary)]"
                    >
                      <FileText className="h-3.5 w-3.5" />
                      <span>Full report</span>
                    </Link>
                  </div>

                  {feedback.hasClearSpeech && (
                    <div className="w-full">
                      <button
                        type="button"
                        onClick={() => setShowDetails((v) => !v)}
                        className="flex items-center gap-1 text-xs font-bold text-[var(--ink-muted)] hover:text-[var(--ink-primary)] cursor-pointer"
                      >
                        <span>
                          {showDetails ? "Hide transcript" : "Show transcript"}
                        </span>
                        {showDetails ? (
                          <ChevronUp className="h-3.5 w-3.5" />
                        ) : (
                          <ChevronDown className="h-3.5 w-3.5" />
                        )}
                      </button>
                      {showDetails && (
                        <div className="mt-2.5 rounded-xl border border-dashed border-[var(--border-warm)] bg-[var(--paper-card)] p-4 text-sm text-[var(--ink-body)] leading-relaxed animate-[fade-up_200ms_ease-out]">
                          {feedback.scorecard.transcript}
                        </div>
                      )}
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
