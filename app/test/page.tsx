"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  AudioLines,
  Briefcase,
  CheckCircle2,
  AlertTriangle,
  Flame,
  GraduationCap,
  Loader2,
  Mic,
  RotateCcw,
  Sparkles,
  Square,
  Target,
  Upload,
  Users,
  XCircle,
  Zap,
  Compass,
  Volume2,
} from "lucide-react";
import { clsx } from "clsx";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { LiveAcousticTracker } from "@/lib/audio-metrics";
import type { AcousticMetrics } from "@/lib/types";
import type {
  SpeechTestDimension,
  SpeechTestResult,
} from "@/app/api/test-speech/route";

type TestStep = "audience" | "audio" | "analyzing" | "results";

interface AudienceOption {
  id: string;
  label: string;
  description: string;
  icon: React.ComponentType<{ className?: string }>;
}

const AUDIENCE_OPTIONS: AudienceOption[] = [
  {
    id: "Investors & Executives",
    label: "Investors & Executives",
    description: "Sharp hooks, crisp ROI, confident pacing.",
    icon: Briefcase,
  },
  {
    id: "Hiring Panel / Interview",
    label: "Hiring Panel / Interview",
    description: "Clear throughlines, structured answers, zero fluff.",
    icon: Target,
  },
  {
    id: "Tech Team & Peers",
    label: "Tech Team & Peers",
    description: "Logical flow, concrete substance, natural energy.",
    icon: Zap,
  },
  {
    id: "Customers & General Public",
    label: "Customers & General Public",
    description: "Relatable stories, warm modulation, simple clarity.",
    icon: Users,
  },
  {
    id: "Students & Beginners",
    label: "Students & Beginners",
    description: "Engaging hooks, steady pace, easy-to-follow spine.",
    icon: GraduationCap,
  },
];

function formatSeconds(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export default function TestScreenPage() {
  const [step, setStep] = useState<TestStep>("audience");
  const [selectedAudience, setSelectedAudience] = useState<string>(
    AUDIENCE_OPTIONS[0].id
  );
  const [customAudience, setCustomAudience] = useState<string>("");

  // Audio state
  const [audioBlob, setAudioBlob] = useState<Blob | null>(null);
  const [audioName, setAudioName] = useState<string>("");
  const [audioUrl, setAudioUrl] = useState<string>("");
  const [isRecording, setIsRecording] = useState(false);
  const [recordSeconds, setRecordSeconds] = useState(0);
  const [liveLevel, setLiveLevel] = useState(0);
  const [acoustic, setAcoustic] = useState<AcousticMetrics | null>(null);
  const [error, setError] = useState<string>("");

  // Results
  const [result, setResult] = useState<SpeechTestResult | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const trackerRef = useRef<LiveAcousticTracker | null>(null);
  const timerRef = useRef<number | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const effectiveAudience = customAudience.trim() || selectedAudience;

  useEffect(() => {
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      if (audioUrl) URL.revokeObjectURL(audioUrl);
    };
  }, [audioUrl]);

  const setPreviewAudio = (blob: Blob, name: string) => {
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    const url = URL.createObjectURL(blob);
    setAudioBlob(blob);
    setAudioName(name);
    setAudioUrl(url);
    setError("");
  };

  const handleStartRecording = async () => {
    setError("");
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
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      recorder.onstop = () => {
        const mimeType = recorder.mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: mimeType });
        setPreviewAudio(blob, "recorded-test.webm");
        stream.getTracks().forEach((t) => t.stop());
        streamRef.current = null;
        setLiveLevel(0);
      };

      recorder.start();
      setIsRecording(true);
      setRecordSeconds(0);
      timerRef.current = window.setInterval(() => {
        setRecordSeconds((s) => s + 1);
      }, 1000);
    } catch {
      setError(
        "Microphone access was denied. Please allow mic permissions or upload an audio file instead."
      );
    }
  };

  const handleStopRecording = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    if (trackerRef.current) {
      const metrics = trackerRef.current.stop();
      setAcoustic(metrics);
      trackerRef.current = null;
    }
    if (
      mediaRecorderRef.current &&
      mediaRecorderRef.current.state !== "inactive"
    ) {
      mediaRecorderRef.current.stop();
    }
    setIsRecording(false);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setPreviewAudio(file, file.name);

    // Estimate duration for uploaded audio
    try {
      const tempUrl = URL.createObjectURL(file);
      const audioEl = new Audio(tempUrl);
      audioEl.addEventListener("loadedmetadata", () => {
        const dur = Math.max(1, Math.round(audioEl.duration || 30));
        setAcoustic({
          durationSeconds: dur,
          wpm: 130,
          pauseRatio: 0.15,
          volumeVariance: 55,
          pitchModulation: 55,
          averageRms: 0.1,
          silenceCount: 2,
        });
        URL.revokeObjectURL(tempUrl);
      });
    } catch {
      setAcoustic(null);
    }
  };

  const handleAnalyze = async () => {
    if (!audioBlob) {
      setError("Record a short clip or upload an audio file first.");
      return;
    }
    setError("");
    setStep("analyzing");

    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, audioName || "test-speech.webm");
      formData.append("audience", effectiveAudience);
      formData.append(
        "acoustic",
        JSON.stringify(
          acoustic ?? {
            durationSeconds: Math.max(1, recordSeconds || 30),
            wpm: 130,
            pauseRatio: 0.15,
            volumeVariance: 55,
            pitchModulation: 55,
            averageRms: 0.1,
            silenceCount: 2,
          }
        )
      );

      const res = await fetch("/api/test-speech", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to rate your speech.");
      }
      setResult(data as SpeechTestResult);
      setStep("results");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Something went wrong. Try again."
      );
      setStep("audio");
    }
  };

  const handleRetake = () => {
    setResult(null);
    setAudioBlob(null);
    setAudioName("");
    if (audioUrl) URL.revokeObjectURL(audioUrl);
    setAudioUrl("");
    setAcoustic(null);
    setRecordSeconds(0);
    setError("");
    setStep("audience");
  };

  const renderStatusBadge = (status: SpeechTestDimension["status"]) => {
    if (status === "strong") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1E1B18] bg-[#E8F3EC] px-2.5 py-0.5 text-xs font-bold text-[#275A40]">
          <CheckCircle2 className="h-3.5 w-3.5" />
          Strong
        </span>
      );
    }
    if (status === "critical") {
      return (
        <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1E1B18] bg-[#FCE8E6] px-2.5 py-0.5 text-xs font-bold text-[#A5281B]">
          <XCircle className="h-3.5 w-3.5" />
          Needs Focus
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 rounded-full border-[1.5px] border-[#1E1B18] bg-[#FDF3DC] px-2.5 py-0.5 text-xs font-bold text-[#8A5A00]">
        <AlertTriangle className="h-3.5 w-3.5" />
        Needs Work
      </span>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav showSteps={false} />

      <main className="mx-auto flex w-full max-w-4xl flex-1 flex-col px-3.5 py-6 sm:px-6 sm:py-10 gap-6">
        {/* Progress Header */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#575049] hover:text-[#1E1B18]"
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </Link>

          <div className="flex items-center gap-2 text-xs font-bold">
            {(
              [
                { id: "audience", label: "1. Audience" },
                { id: "audio", label: "2. Audio" },
                { id: "results", label: "3. Rating" },
              ] as const
            ).map((s) => {
              const active =
                step === s.id || (step === "analyzing" && s.id === "audio");
              const done =
                (s.id === "audience" && step !== "audience") ||
                (s.id === "audio" && step === "results");
              return (
                <span
                  key={s.id}
                  className={clsx(
                    "rounded-full border-[1.5px] px-3 py-1 transition-colors",
                    active
                      ? "border-[#1E1B18] bg-[#D95D39] text-white shadow-[2px_2px_0px_#1E1B18]"
                      : done
                      ? "border-[#1E1B18] bg-[#3A7D5C] text-white"
                      : "border-[#D8CBB8] bg-[#F1E9DC] text-[#575049]"
                  )}
                >
                  {s.label}
                </span>
              );
            })}
          </div>
        </div>

        {/* STEP 1: AUDIENCE */}
        {step === "audience" && (
          <PaperCard variant="layered" padding="lg" className="space-y-6">
            <div className="space-y-2 text-center sm:text-left">
              <CutoutBadge tone="terracotta" className="text-xs">
                <Sparkles className="h-3.5 w-3.5" />
                Quick Speaking Diagnostic
              </CutoutBadge>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#1E1B18]">
                Who is your audience?
              </h1>
              <p className="text-sm sm:text-base text-[#575049]">
                We&apos;ll rate your speech for monotony, opening hooks,
                throughlines, and voice modulation based on who is listening.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {AUDIENCE_OPTIONS.map((opt) => {
                const Icon = opt.icon;
                const isSelected =
                  !customAudience.trim() && selectedAudience === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => {
                      setSelectedAudience(opt.id);
                      setCustomAudience("");
                    }}
                    className={clsx(
                      "flex items-start gap-3 rounded-xl border-[1.5px] p-4 text-left transition-all cursor-pointer",
                      isSelected
                        ? "border-[#1E1B18] bg-[#FDF0EB] shadow-[3px_3px_0px_#1E1B18]"
                        : "border-[#D8CBB8] bg-[#FAF6F0] hover:border-[#1E1B18]"
                    )}
                  >
                    <div
                      className={clsx(
                        "mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border-[1.5px] border-[#1E1B18]",
                        isSelected
                          ? "bg-[#D95D39] text-white"
                          : "bg-white text-[#1E1B18]"
                      )}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <div>
                      <p className="font-bold text-sm text-[#1E1B18]">
                        {opt.label}
                      </p>
                      <p className="text-xs text-[#575049] mt-0.5">
                        {opt.description}
                      </p>
                    </div>
                  </button>
                );
              })}

              <div className="rounded-xl border-[1.5px] border-dashed border-[#1E1B18] bg-white p-4 flex flex-col justify-center gap-2">
                <label
                  htmlFor="custom-audience"
                  className="text-xs font-bold uppercase tracking-wider text-[#575049]"
                >
                  Or describe a custom audience
                </label>
                <input
                  id="custom-audience"
                  type="text"
                  value={customAudience}
                  onChange={(e) => setCustomAudience(e.target.value)}
                  placeholder="e.g. Board of directors, Wedding guests..."
                  className="w-full rounded-lg border-[1.5px] border-[#D8CBB8] bg-[#FAF6F0] px-3 py-2 text-sm text-[#1E1B18] placeholder:text-[#8A8075] focus:border-[#1E1B18] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setStep("audio")}
                className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-7 py-3 text-sm sm:text-base font-bold text-white cursor-pointer"
              >
                <span>Next: Add Audio</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </PaperCard>
        )}

        {/* STEP 2: AUDIO */}
        {step === "audio" && (
          <PaperCard variant="layered" padding="lg" className="space-y-6">
            <div className="space-y-2">
              <CutoutBadge tone="slate" className="text-xs">
                <Users className="h-3.5 w-3.5" />
                Audience: {effectiveAudience}
              </CutoutBadge>
              <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#1E1B18]">
                Share a speech clip
              </h1>
              <p className="text-sm sm:text-base text-[#575049]">
                Record 15–90 seconds right here or upload an audio file. Speak
                naturally as you would to{" "}
                <span className="font-semibold text-[#1E1B18]">
                  {effectiveAudience}
                </span>
                .
              </p>
            </div>

            {error && (
              <div className="rounded-xl border-[1.5px] border-[#A5281B] bg-[#FCE8E6] px-4 py-3 text-sm font-medium text-[#A5281B]">
                {error}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Record Live */}
              <div className="rounded-2xl border-[1.5px] border-[#1E1B18] bg-[#FAF6F0] p-5 flex flex-col items-center text-center gap-4">
                <div
                  className={clsx(
                    "flex h-16 w-16 items-center justify-center rounded-full border-[2px] border-[#1E1B18] transition-all",
                    isRecording
                      ? "bg-[#D95D39] text-white scale-105 shadow-[0_0_0_6px_rgba(217,93,57,0.2)]"
                      : "bg-white text-[#1E1B18] shadow-[3px_3px_0px_#1E1B18]"
                  )}
                >
                  {isRecording ? (
                    <AudioLines className="h-7 w-7 animate-pulse" />
                  ) : (
                    <Mic className="h-7 w-7" />
                  )}
                </div>

                <div>
                  <p className="font-bold text-[#1E1B18]">
                    {isRecording
                      ? `Recording · ${formatSeconds(recordSeconds)}`
                      : "Record live audio"}
                  </p>
                  <p className="text-xs text-[#575049] mt-1">
                    {isRecording
                      ? "Speak clearly, then click stop."
                      : "Use your mic for instant pitch & modulation tracking."}
                  </p>
                </div>

                {isRecording && (
                  <div className="w-full h-2.5 rounded-full border border-[#1E1B18] bg-white overflow-hidden">
                    <div
                      className="h-full bg-[#D95D39] transition-all duration-100"
                      style={{ width: `${Math.max(8, liveLevel)}%` }}
                    />
                  </div>
                )}

                {isRecording ? (
                  <button
                    type="button"
                    onClick={handleStopRecording}
                    className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#1E1B18] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    Stop Recording
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleStartRecording}
                    className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white cursor-pointer"
                  >
                    <Mic className="h-4 w-4" />
                    Start Recording
                  </button>
                )}
              </div>

              {/* Upload File */}
              <div className="rounded-2xl border-[1.5px] border-dashed border-[#1E1B18] bg-white p-5 flex flex-col items-center justify-center text-center gap-4">
                <div className="flex h-16 w-16 items-center justify-center rounded-full border-[2px] border-[#1E1B18] bg-[#FAF6F0] text-[#3D5A80] shadow-[3px_3px_0px_#1E1B18]">
                  <Upload className="h-7 w-7" />
                </div>
                <div>
                  <p className="font-bold text-[#1E1B18]">Upload audio file</p>
                  <p className="text-xs text-[#575049] mt-1">
                    Supports MP3, WAV, M4A, WebM, or OGG.
                  </p>
                </div>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="audio/*"
                  onChange={handleFileUpload}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#E09F3E] px-5 py-2.5 text-sm font-bold text-[#1E1B18] cursor-pointer"
                >
                  <Upload className="h-4 w-4" />
                  Choose File
                </button>
              </div>
            </div>

            {audioUrl && !isRecording && (
              <div className="rounded-xl border-[1.5px] border-[#1E1B18] bg-[#E8F3EC] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-[#275A40]">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    Ready to analyze: {audioName}
                  </span>
                </div>
                <audio controls src={audioUrl} className="w-full h-10" />
              </div>
            )}

            <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
              <button
                type="button"
                onClick={() => setStep("audience")}
                className="inline-flex items-center gap-1.5 rounded-xl border-[1.5px] border-[#1E1B18] bg-white px-5 py-2.5 text-sm font-bold text-[#1E1B18] hover:bg-[#F1E9DC] cursor-pointer"
              >
                <ArrowLeft className="h-4 w-4" />
                Change Audience
              </button>

              <button
                type="button"
                onClick={handleAnalyze}
                disabled={!audioBlob || isRecording}
                className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-7 py-3 text-sm sm:text-base font-bold text-white cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
              >
                <Sparkles className="h-4 w-4" />
                <span>Rate My Speech</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </PaperCard>
        )}

        {/* STEP 2.5: ANALYZING */}
        {step === "analyzing" && (
          <PaperCard
            variant="layered"
            padding="lg"
            className="text-center py-14 space-y-4"
          >
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full border-[2px] border-[#1E1B18] bg-[#FDF0EB] shadow-[4px_4px_0px_#1E1B18]">
              <Loader2 className="h-8 w-8 animate-spin text-[#D95D39]" />
            </div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B18]">
              Listening &amp; rating for {effectiveAudience}…
            </h2>
            <p className="mx-auto max-w-md text-sm text-[#575049]">
              Transcribing with Sarvam Saaras and checking monotony, opening
              hooks, throughlines, and voice modulation.
            </p>
          </PaperCard>
        )}

        {/* STEP 3: RESULTS */}
        {step === "results" && result && (
          <div className="space-y-6">
            {/* Overall Summary Card */}
            <PaperCard variant="layered" padding="lg" className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-2">
                  <CutoutBadge tone="terracotta" className="text-xs">
                    <Users className="h-3.5 w-3.5" />
                    Rated for: {result.audience}
                  </CutoutBadge>
                  <h1 className="font-display text-2xl sm:text-4xl font-bold text-[#1E1B18]">
                    {result.band} Speaker
                  </h1>
                  <p className="text-sm sm:text-base text-[#575049] max-w-xl">
                    {result.summaryVerdict}
                  </p>
                </div>

                <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-2xl border-[2px] border-[#1E1B18] bg-[#FAF6F0] shadow-[4px_4px_0px_#1E1B18]">
                  <span className="font-display text-3xl font-bold text-[#D95D39] font-mono-num">
                    {result.overallScore}
                  </span>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-[#575049]">
                    / 100
                  </span>
                </div>
              </div>

              <div className="rounded-xl border-[1.5px] border-dashed border-[#D8CBB8] bg-[#FAF6F0] p-4 text-sm text-[#1E1B18]">
                <span className="font-bold text-[#3D5A80]">
                  Audience Fit:
                </span>{" "}
                {result.audienceFitNote}
              </div>

              {/* Quick Flags */}
              <div className="flex flex-wrap gap-2">
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#1E1B18] px-3 py-1 text-xs font-bold",
                    result.isMonotonous
                      ? "bg-[#FCE8E6] text-[#A5281B]"
                      : "bg-[#E8F3EC] text-[#275A40]"
                  )}
                >
                  {result.isMonotonous ? "Sounds Monotonous" : "Not Monotonous"}
                </span>
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#1E1B18] px-3 py-1 text-xs font-bold",
                    result.needsBetterHook
                      ? "bg-[#FDF3DC] text-[#8A5A00]"
                      : "bg-[#E8F3EC] text-[#275A40]"
                  )}
                >
                  {result.needsBetterHook ? "Needs Better Hook" : "Strong Hook"}
                </span>
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#1E1B18] px-3 py-1 text-xs font-bold",
                    result.needsThroughline
                      ? "bg-[#FDF3DC] text-[#8A5A00]"
                      : "bg-[#E8F3EC] text-[#275A40]"
                  )}
                >
                  {result.needsThroughline
                    ? "Needs Clear Throughline"
                    : "Clear Throughline"}
                </span>
                <span
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[#1E1B18] px-3 py-1 text-xs font-bold",
                    result.needsModulation
                      ? "bg-[#FCE8E6] text-[#A5281B]"
                      : "bg-[#E8F3EC] text-[#275A40]"
                  )}
                >
                  {result.needsModulation
                    ? "Needs More Modulation"
                    : "Good Modulation"}
                </span>
              </div>
            </PaperCard>

            {/* 4 Diagnostic Dimension Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {[
                { key: "monotony", icon: AudioLines, data: result.dimensions.monotony },
                { key: "hooks", icon: Sparkles, data: result.dimensions.hooks },
                { key: "throughline", icon: Compass, data: result.dimensions.throughline },
                { key: "modulation", icon: Volume2, data: result.dimensions.modulation },
              ].map(({ key, icon: Icon, data }) => (
                <PaperCard key={key} padding="md" className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <div className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[#1E1B18] bg-[#FAF6F0]">
                        <Icon className="h-4 w-4 text-[#D95D39]" />
                      </div>
                      <span className="font-bold text-sm text-[#1E1B18]">
                        {data.label}
                      </span>
                    </div>
                    {renderStatusBadge(data.status)}
                  </div>
                  <div className="flex items-baseline justify-between gap-2">
                    <p className="font-display text-lg font-bold text-[#1E1B18]">
                      {data.headline}
                    </p>
                    <span className="font-mono-num text-sm font-bold text-[#575049]">
                      {data.score}/100
                    </span>
                  </div>
                  <p className="text-xs sm:text-sm text-[#575049] leading-relaxed">
                    {data.detail}
                  </p>
                </PaperCard>
              ))}
            </div>

            {/* Actionable Tips + Transcript */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <PaperCard padding="md" className="space-y-3">
                <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                  Top Fixes to Try Next
                </h2>
                <ul className="space-y-2.5 text-sm text-[#575049]">
                  {result.actionableTips.map((tip, i) => (
                    <li key={i} className="flex items-start gap-2.5">
                      <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border border-[#1E1B18] bg-[#E09F3E] text-[11px] font-bold text-[#1E1B18]">
                        {i + 1}
                      </span>
                      <span>{tip}</span>
                    </li>
                  ))}
                </ul>
              </PaperCard>

              <PaperCard padding="md" className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#1E1B18]">
                    What We Heard
                  </h2>
                  <span className="text-xs font-mono-num font-bold text-[#575049]">
                    {result.acoustic.wpm} WPM · {result.acoustic.durationSeconds}s
                  </span>
                </div>
                <p className="text-xs sm:text-sm text-[#575049] leading-relaxed max-h-40 overflow-y-auto rounded-lg border border-dashed border-[#D8CBB8] bg-[#FAF6F0] p-3">
                  {result.transcript}
                </p>
              </PaperCard>
            </div>

            {/* CTA to Starting Habit */}
            <PaperCard
              variant="layered"
              padding="lg"
              className="bg-[#FDF0EB] text-center space-y-4"
            >
              <div className="flex justify-center">
                <CutoutBadge tone="terracotta" className="text-xs">
                  <Flame className="h-3.5 w-3.5 fill-current" />
                  Build Your Daily Speaking Habit
                </CutoutBadge>
              </div>
              <h2 className="font-display text-2xl sm:text-3xl font-bold text-[#1E1B18]">
                Ready to fix this in 3 minutes a day?
              </h2>
              <p className="mx-auto max-w-xl text-sm sm:text-base text-[#575049]">
                {result.habitRecommendation}
              </p>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-center gap-3 pt-2">
                <Link
                  href="/topics"
                  className="paper-btn inline-flex items-center justify-center gap-2.5 rounded-2xl bg-[#D95D39] px-8 py-4 text-base font-bold text-white cursor-pointer"
                >
                  <Flame className="h-5 w-5" />
                  <span>Start Your Daily Habit</span>
                  <ArrowRight className="h-5 w-5" />
                </Link>
                <button
                  type="button"
                  onClick={handleRetake}
                  className="paper-btn inline-flex items-center justify-center gap-2 rounded-2xl bg-white px-6 py-4 text-sm font-bold text-[#1E1B18] cursor-pointer"
                >
                  <RotateCcw className="h-4 w-4" />
                  <span>Retake Test</span>
                </button>
              </div>
            </PaperCard>
          </div>
        )}
      </main>
    </div>
  );
}
