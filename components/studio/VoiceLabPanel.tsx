"use client";

import React, { useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  BookA,
  Check,
  Loader2,
  Mic,
  Play,
  Plus,
  RefreshCw,
  ShieldCheck,
  Square,
  Trash2,
  Upload,
  Volume2,
} from "lucide-react";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { LanguageSelect } from "@/components/ui/LanguageSelect";
import type {
  PronunciationDictSummary,
  SavedVoiceSummary,
  SpeechLanguage,
} from "@/lib/types";

interface VoiceLabPanelProps {
  voices: SavedVoiceSummary[];
  loadingVoices: boolean;
  onRefreshVoices: () => void;
  activeVoiceId: string;
  onActiveVoiceChange: (id: string) => void;
  activeDictId: string;
  onActiveDictChange: (id: string) => void;
  language: SpeechLanguage;
  onLanguageChange: (lang: SpeechLanguage) => void;
}

export function VoiceLabPanel({
  voices,
  loadingVoices,
  onRefreshVoices,
  activeVoiceId,
  onActiveVoiceChange,
  activeDictId,
  onActiveDictChange,
  language,
  onLanguageChange,
}: VoiceLabPanelProps) {
  // Voice cloning state
  const [voiceName, setVoiceName] = useState("");
  const [voiceLang, setVoiceLang] = useState<SpeechLanguage>(language);
  const [consent, setConsent] = useState(false);
  const [denoise, setDenoise] = useState(true);
  const [sampleBlob, setSampleBlob] = useState<Blob | null>(null);
  const [sampleName, setSampleName] = useState<string>("");
  const [recording, setRecording] = useState(false);
  const [recSeconds, setRecSeconds] = useState(0);
  const [cloning, setCloning] = useState(false);
  const [cloneMessage, setCloneMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const recRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const timerRef = useRef<number | null>(null);
  const uploadRef = useRef<HTMLInputElement | null>(null);

  // Cross-lingual test synth
  const [testText, setTestText] = useState(
    "Hello! This is my studio voice speaking clearly across Indian languages."
  );
  const [testLang, setTestLang] = useState<SpeechLanguage>(language);
  const [synthesizing, setSynthesizing] = useState(false);
  const [previewAudioB64, setPreviewAudioB64] = useState<string | null>(null);

  // Watermark detector
  const wmRef = useRef<HTMLInputElement | null>(null);
  const [checkingWm, setCheckingWm] = useState(false);
  const [wmResult, setWmResult] = useState<{
    verdict?: string;
    is_watermarked?: boolean;
    confidence?: number;
    score?: number;
  } | null>(null);

  // Pronunciation dictionaries
  const [dicts, setDicts] = useState<PronunciationDictSummary[]>([]);
  const [loadingDicts, setLoadingDicts] = useState(false);
  const [wordKey, setWordKey] = useState("");
  const [wordPron, setWordPron] = useState("");
  const [savingDict, setSavingDict] = useState(false);

  const loadDicts = async () => {
    setLoadingDicts(true);
    try {
      const res = await fetch("/api/studio/pronunciation");
      const data = await res.json();
      if (res.ok && Array.isArray(data.dictionaries)) {
        setDicts(data.dictionaries);
      }
    } catch {
      // non-fatal
    } finally {
      setLoadingDicts(false);
    }
  };

  useEffect(() => {
    loadDicts();
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
      streamRef.current?.getTracks().forEach((t) => t.stop());
    };
  }, []);

  const handleRecordToggle = async () => {
    setError(null);
    if (recording && recRef.current) {
      recRef.current.stop();
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      setRecSeconds(0);

      const mimeType = MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
        ? "audio/webm;codecs=opus"
        : "audio/webm";
      const rec = new MediaRecorder(stream, { mimeType });
      recRef.current = rec;

      rec.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      rec.onstop = () => {
        setRecording(false);
        if (timerRef.current) clearInterval(timerRef.current);
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunksRef.current, { type: "audio/webm" });
        setSampleBlob(blob);
        setSampleName(`mic-sample-${recSeconds || 10}s.webm`);
      };

      rec.start();
      setRecording(true);
      timerRef.current = window.setInterval(() => {
        setRecSeconds((s) => {
          if (s >= 25) {
            rec.stop();
            return s;
          }
          return s + 1;
        });
      }, 1000);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Microphone access is required."
      );
    }
  };

  const handleCreateVoice = async () => {
    setError(null);
    setCloneMessage(null);
    if (!sampleBlob) {
      setError("Record or upload a 10–15 second reference clip first.");
      return;
    }
    if (!voiceName.trim()) {
      setError("Enter a name for your cloned voice.");
      return;
    }
    if (!consent) {
      setError("Please confirm explicit consent before cloning a voice.");
      return;
    }

    setCloning(true);
    try {
      const fd = new FormData();
      fd.append("file", sampleBlob, sampleName || "voice-sample.webm");
      fd.append("name", voiceName.trim());
      fd.append("language", voiceLang);
      fd.append("consent", "true");
      fd.append("removeBackgroundNoise", String(denoise));
      fd.append("style", "conversational");

      const res = await fetch("/api/studio/voices", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Voice cloning failed.");

      setCloneMessage(
        `Cloned "${voiceName.trim()}" (${data.backgroundNoiseRemoved ? "denoised" : "raw"})${
          data.referenceText ? ` — Auto-transcript: "${data.referenceText.slice(0, 70)}..."` : ""
        }`
      );
      setVoiceName("");
      setSampleBlob(null);
      setSampleName("");
      setConsent(false);
      onActiveVoiceChange(data.voiceId);
      onRefreshVoices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Voice cloning failed.");
    } finally {
      setCloning(false);
    }
  };

  const handleDeleteVoice = async (id: string) => {
    setError(null);
    try {
      const res = await fetch(`/api/studio/voices/${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Could not delete voice.");
      }
      if (activeVoiceId === id) onActiveVoiceChange("");
      onRefreshVoices();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed.");
    }
  };

  const handleSynthesizePreview = async () => {
    setError(null);
    setSynthesizing(true);
    try {
      const res = await fetch("/api/studio/voices/synthesize", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: testText,
          languageCode: testLang,
          voiceId: activeVoiceId || undefined,
          dictId: activeDictId || undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Synthesis failed.");
      setPreviewAudioB64(data.audioBase64);
      const audio = new Audio(`data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`);
      audio.play().catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : "Synthesis failed.");
    } finally {
      setSynthesizing(false);
    }
  };

  const handleWatermarkUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setCheckingWm(true);
    setWmResult(null);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/studio/voices/watermark", {
        method: "POST",
        body: fd,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Watermark check failed.");
      setWmResult(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Watermark check failed.");
    } finally {
      setCheckingWm(false);
    }
  };

  const handleAddPronunciation = async () => {
    if (!wordKey.trim() || !wordPron.trim()) return;
    setSavingDict(true);
    setError(null);
    try {
      const entry = {
        [language]: {
          [wordKey.trim()]: wordPron.trim(),
        },
      };

      if (activeDictId) {
        const res = await fetch(
          `/api/studio/pronunciation/${encodeURIComponent(activeDictId)}`,
          {
            method: "PATCH",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ pronunciations: entry }),
          }
        );
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not update dictionary.");
      } else {
        const res = await fetch("/api/studio/pronunciation", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ pronunciations: entry }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not create dictionary.");
        onActiveDictChange(data.id);
      }

      setWordKey("");
      setWordPron("");
      await loadDicts();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save pronunciation."
      );
    } finally {
      setSavingDict(false);
    }
  };

  const handleDeleteDict = async (id: string) => {
    try {
      const res = await fetch(
        `/api/studio/pronunciation/${encodeURIComponent(id)}`,
        { method: "DELETE" }
      );
      if (res.ok) {
        if (activeDictId === id) onActiveDictChange("");
        await loadDicts();
      }
    } catch {
      // ignore
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left Column: Clone a Voice + Saved Voice Library */}
      <div className="lg:col-span-6 space-y-5">
        <PaperCard variant="layered" padding="md" className="space-y-4">
          <div className="flex items-start justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
                <Mic className="h-3.5 w-3.5" />
                <span>Content Studio · Instant Voice Cloning</span>
              </div>
              <h2 className="font-display text-xl font-bold text-[var(--ink-primary)] mt-0.5">
                Clone Your Studio Voice
              </h2>
            </div>
            <LanguageSelect value={voiceLang} onChange={setVoiceLang} size="sm" />
          </div>

          <p className="text-xs text-[var(--ink-body)]">
            Record or upload a clean 10–15s single-speaker sample. Sarvam extracts
            vocals, removes background noise, auto-transcribes, and saves a{" "}
            <strong className="text-[var(--ink-primary)]">cross-lingual</strong>{" "}
            voice persona usable across 11 Indian languages.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={voiceName}
              onChange={(e) => setVoiceName(e.target.value)}
              placeholder="Voice name (e.g. Aarav Keynote)"
              className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
            />

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleRecordToggle}
                className={clsx(
                  "paper-btn flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl px-3 py-2 text-xs font-bold cursor-pointer",
                  recording
                    ? "bg-[#D95D39] text-white"
                    : "bg-[var(--paper-kraft)] text-[var(--ink-primary)]"
                )}
              >
                {recording ? (
                  <>
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop ({recSeconds}s)</span>
                  </>
                ) : (
                  <>
                    <Mic className="h-3.5 w-3.5 text-[#D95D39]" />
                    <span>Record</span>
                  </>
                )}
              </button>

              <input
                ref={uploadRef}
                type="file"
                accept="audio/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  e.target.value = "";
                  if (f) {
                    setSampleBlob(f);
                    setSampleName(f.name);
                  }
                }}
              />
              <button
                type="button"
                onClick={() => uploadRef.current?.click()}
                className="paper-btn inline-flex items-center justify-center gap-1 rounded-xl bg-[var(--paper-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Upload</span>
              </button>
            </div>
          </div>

          {sampleName && (
            <div className="rounded-lg border border-[#3A7D5C]/50 bg-[#3A7D5C]/10 px-3 py-1.5 text-xs font-medium text-[#265940] dark:text-[#7AD1A3] flex items-center justify-between">
              <span className="truncate">Sample ready: {sampleName}</span>
              <button
                type="button"
                onClick={() => {
                  setSampleBlob(null);
                  setSampleName("");
                }}
                className="text-[11px] underline cursor-pointer ml-2"
              >
                Clear
              </button>
            </div>
          )}

          <div className="space-y-2 text-xs text-[var(--ink-body)]">
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={denoise}
                onChange={(e) => setDenoise(e.target.checked)}
                className="mt-0.5 accent-[#3A7D5C]"
              />
              <span>Apply ML background noise removal before saving</span>
            </label>
            <label className="flex items-start gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={consent}
                onChange={(e) => setConsent(e.target.checked)}
                className="mt-0.5 accent-[#D95D39]"
              />
              <span>
                I confirm this is my own voice or I have explicit consent to clone it.
              </span>
            </label>
          </div>

          <button
            type="button"
            disabled={cloning || recording}
            onClick={handleCreateVoice}
            className="paper-btn w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2.5 text-xs sm:text-sm font-bold text-white cursor-pointer disabled:opacity-50"
          >
            {cloning ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" />
                <span>Cloning &amp; Denoising...</span>
              </>
            ) : (
              <>
                <Plus className="h-4 w-4" />
                <span>Save Cloned Voice</span>
              </>
            )}
          </button>

          {cloneMessage && (
            <div className="rounded-xl border border-[#3A7D5C] bg-[#3A7D5C]/10 px-3 py-2 text-xs text-[#265940] dark:text-[#7AD1A3]">
              {cloneMessage}
            </div>
          )}
          {error && (
            <div className="flex items-start gap-2 rounded-xl border border-[#D95D39] bg-[#D95D39]/10 px-3 py-2 text-xs text-[#A83E1E] dark:text-[#F29479]">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}
        </PaperCard>

        {/* Saved Voices */}
        <PaperCard padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Workspace Voice Library
            </h3>
            <button
              type="button"
              onClick={onRefreshVoices}
              disabled={loadingVoices}
              className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] p-1.5 text-[var(--ink-body)] hover:text-[var(--ink-primary)] cursor-pointer"
              title="Refresh voices"
            >
              <RefreshCw
                className={clsx("h-3.5 w-3.5", loadingVoices && "animate-spin")}
              />
            </button>
          </div>

          <div className="space-y-2">
            <button
              type="button"
              onClick={() => onActiveVoiceChange("")}
              className={clsx(
                "w-full flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2.5 text-left transition-colors cursor-pointer",
                !activeVoiceId
                  ? "border-[#3A7D5C] bg-[#3A7D5C]/10"
                  : "border-[var(--border-warm)] bg-[var(--paper-canvas)]"
              )}
            >
              <div>
                <div className="text-xs font-bold text-[var(--ink-primary)]">
                  Bulbul v3 Coach Voice (Default)
                </div>
                <div className="text-[11px] text-[var(--ink-body)]">
                  Supports Pronunciation Dictionary overrides
                </div>
              </div>
              {!activeVoiceId && <Check className="h-4 w-4 text-[#3A7D5C]" />}
            </button>

            {voices.map((v) => {
              const selected = activeVoiceId === v.id;
              return (
                <div
                  key={v.id}
                  className={clsx(
                    "flex items-center justify-between gap-2 rounded-xl border-[1.5px] px-3 py-2.5 transition-colors",
                    selected
                      ? "border-[#D95D39] bg-[#D95D39]/8"
                      : "border-[var(--border-warm)] bg-[var(--paper-canvas)]"
                  )}
                >
                  <button
                    type="button"
                    onClick={() => onActiveVoiceChange(v.id)}
                    className="flex-1 min-w-0 text-left cursor-pointer"
                  >
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-[var(--ink-primary)] truncate">
                        {v.name}
                      </span>
                      <CutoutBadge tone="slate" className="px-1.5 py-0 text-[9px]">
                        {v.language}
                      </CutoutBadge>
                    </div>
                    <div className="text-[10px] font-mono-num text-[var(--ink-muted)] truncate">
                      {v.id}
                      {v.sampleDurationSeconds
                        ? ` · ${Math.round(v.sampleDurationSeconds)}s`
                        : ""}
                    </div>
                  </button>
                  <button
                    type="button"
                    aria-label={`Delete ${v.name}`}
                    onClick={() => handleDeleteVoice(v.id)}
                    className="p-1.5 text-[var(--ink-muted)] hover:text-[#D95D39] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              );
            })}

            {!loadingVoices && voices.length === 0 && (
              <p className="text-xs text-[var(--ink-muted)] py-1">
                No saved cloned voices yet. Clone one above to speak across 11
                Indian languages.
              </p>
            )}
          </div>
        </PaperCard>
      </div>

      {/* Right Column: Cross-Lingual Synth, Watermark & Pronunciation Dictionary */}
      <div className="lg:col-span-6 space-y-5">
        <PaperCard padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3A7D5C] dark:text-[#7AD1A3]">
                <Volume2 className="h-3.5 w-3.5" />
                <span>Cross-Lingual Voice Preview</span>
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--ink-primary)] mt-0.5">
                {activeVoiceId ? "Test Your Cloned Voice" : "Test Bulbul v3 Coach"}
              </h3>
            </div>
            <LanguageSelect value={testLang} onChange={setTestLang} size="sm" />
          </div>

          <textarea
            rows={2}
            value={testText}
            onChange={(e) => setTestText(e.target.value)}
            className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3 py-2 text-xs sm:text-sm text-[var(--ink-primary)] focus:outline-none focus:ring-2 focus:ring-[#3A7D5C]"
          />

          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={synthesizing || !testText.trim()}
              onClick={handleSynthesizePreview}
              className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[#3A7D5C] px-4 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
            >
              {synthesizing ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Play className="h-3.5 w-3.5" />
              )}
              <span>Synthesize &amp; Play</span>
            </button>
            {previewAudioB64 && (
              <audio
                controls
                src={`data:audio/wav;base64,${previewAudioB64}`}
                className="h-9 flex-1 min-w-0"
              />
            )}
          </div>
        </PaperCard>

        {/* Pronunciation Dictionary */}
        <PaperCard padding="md" className="space-y-3">
          <div className="flex items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#3D5A80] dark:text-[#93B4DC]">
                <BookA className="h-3.5 w-3.5" />
                <span>Pronunciation Dictionary</span>
              </div>
              <h3 className="font-display text-lg font-bold text-[var(--ink-primary)] mt-0.5">
                Fix Jargon &amp; Names in Bulbul TTS
              </h3>
            </div>
            <LanguageSelect value={language} onChange={onLanguageChange} size="sm" />
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={wordKey}
              onChange={(e) => setWordKey(e.target.value)}
              placeholder="Term (e.g. Kubernetes)"
              className="flex-1 rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <input
              type="text"
              value={wordPron}
              onChange={(e) => setWordPron(e.target.value)}
              placeholder="Say as (e.g. koo-ber-net-ees)"
              className="flex-1 rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)]"
            />
            <button
              type="button"
              disabled={savingDict || !wordKey.trim() || !wordPron.trim()}
              onClick={handleAddPronunciation}
              className="paper-btn inline-flex items-center justify-center gap-1 rounded-xl bg-[#3D5A80] px-3.5 py-2 text-xs font-bold text-white cursor-pointer disabled:opacity-50 shrink-0"
            >
              {savingDict ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              <span>Add</span>
            </button>
          </div>

          {loadingDicts ? (
            <div className="text-xs text-[var(--ink-muted)]">Loading dictionaries...</div>
          ) : dicts.length > 0 ? (
            <div className="space-y-2">
              {dicts.map((d) => {
                const active = activeDictId === d.id;
                return (
                  <div
                    key={d.id}
                    className={clsx(
                      "rounded-xl border-[1.5px] p-2.5 text-xs space-y-1.5",
                      active
                        ? "border-[#3D5A80] bg-[#3D5A80]/8"
                        : "border-[var(--border-warm)] bg-[var(--paper-canvas)]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <button
                        type="button"
                        onClick={() => onActiveDictChange(active ? "" : d.id)}
                        className="font-mono-num font-bold text-[var(--ink-primary)] cursor-pointer flex items-center gap-1.5"
                      >
                        {active && <Check className="h-3.5 w-3.5 text-[#3D5A80]" />}
                        <span>{d.id}</span>
                        <span className="text-[10px] font-sans font-normal text-[var(--ink-body)]">
                          ({d.wordCount} terms)
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteDict(d.id)}
                        className="text-[var(--ink-muted)] hover:text-[#D95D39] cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <div className="flex flex-wrap gap-1">
                      {Object.entries(d.pronunciations).flatMap(([lang, map]) =>
                        Object.entries(map || {}).map(([k, v]) => (
                          <span
                            key={`${lang}-${k}`}
                            className="rounded-md bg-[var(--paper-kraft)] px-1.5 py-0.5 text-[10px] text-[var(--ink-primary)]"
                          >
                            {k} → {v}
                          </span>
                        ))
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-[11px] text-[var(--ink-muted)]">
              No dictionaries yet. Add a custom term above — it applies automatically
              to Studio previews and Report Coach Audio.
            </p>
          )}
        </PaperCard>

        {/* Free Watermark Authenticity Check */}
        <PaperCard padding="md" className="space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[#E09F3E]" />
              <div>
                <h3 className="font-display text-sm font-bold text-[var(--ink-primary)]">
                  Sarvam STFT Watermark Check
                </h3>
                <p className="text-[11px] text-[var(--ink-body)]">
                  Free check to verify whether an audio clip was AI-cloned by Sarvam.
                </p>
              </div>
            </div>
            <input
              ref={wmRef}
              type="file"
              accept="audio/*"
              className="hidden"
              onChange={handleWatermarkUpload}
            />
            <button
              type="button"
              disabled={checkingWm}
              onClick={() => wmRef.current?.click()}
              className="paper-btn shrink-0 inline-flex items-center gap-1.5 rounded-lg bg-[var(--paper-kraft)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              {checkingWm ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <ShieldCheck className="h-3.5 w-3.5" />
              )}
              <span>Inspect Audio</span>
            </button>
          </div>

          {wmResult && (
            <div className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3 py-2 text-xs text-[var(--ink-primary)] font-mono-num">
              Verdict:{" "}
              <strong>
                {wmResult.verdict ??
                  (wmResult.is_watermarked ? "watermarked" : "not_detected")}
              </strong>
              {typeof wmResult.confidence === "number"
                ? ` · confidence ${Math.round(wmResult.confidence * 100)}%`
                : ""}
            </div>
          )}
        </PaperCard>
      </div>
    </div>
  );
}
