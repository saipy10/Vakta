"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  CheckCircle2,
  Download,
  Film,
  Globe,
  Loader2,
  RefreshCw,
  Upload,
} from "lucide-react";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { SPEECH_LANGUAGES } from "@/lib/languages";
import {
  loadDubJobRecords,
  loadVideoBlob,
  saveDubJobRecord,
} from "@/lib/storage";
import type { DubbingJobRecord, SpeechLanguage } from "@/lib/types";

const REGISTERS = [
  { id: "modern-colloquial", label: "Natural / Modern" },
  { id: "formal", label: "Formal" },
  { id: "common-indic", label: "Common Indic" },
  { id: "academic", label: "Academic" },
] as const;

interface DubStudioPanelProps {
  lastTakeId?: string;
  lastTakeTitle?: string;
  defaultSourceLang: SpeechLanguage;
}

export function DubStudioPanel({
  lastTakeId,
  lastTakeTitle,
  defaultSourceLang,
}: DubStudioPanelProps) {
  const [srcLang, setSrcLang] = useState<string>(defaultSourceLang || "auto");
  const [targetLangs, setTargetLangs] = useState<SpeechLanguage[]>(["hi-IN", "mr-IN"]);
  const [register, setRegister] = useState<string>("modern-colloquial");
  const [voiceCloning, setVoiceCloning] = useState(true);
  const [exportOptions, setExportOptions] = useState<string[]>([
    "video",
    "audio",
    "srt",
  ]);
  const [useLastTake, setUseLastTake] = useState(Boolean(lastTakeId));
  const [uploadedFile, setUploadedFile] = useState<File | null>(null);
  const [hasLastTakeBlob, setHasLastTakeBlob] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [jobs, setJobs] = useState<DubbingJobRecord[]>([]);
  const fileRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setJobs(loadDubJobRecords());
  }, []);

  useEffect(() => {
    if (!lastTakeId) {
      setHasLastTakeBlob(false);
      return;
    }
    loadVideoBlob(lastTakeId).then((blob) => {
      setHasLastTakeBlob(Boolean(blob));
      if (blob) setUseLastTake(true);
    });
  }, [lastTakeId]);

  const pollJob = useCallback(async (jobId: string) => {
    try {
      const res = await fetch(`/api/studio/dub/${encodeURIComponent(jobId)}`);
      const data = await res.json();
      if (!res.ok) return;

      setJobs((prev) =>
        prev.map((j) => {
          if (j.jobId !== jobId) return j;
          const updated: DubbingJobRecord = {
            ...j,
            status: data.status || j.status,
            progress: typeof data.progress === "number" ? data.progress : j.progress,
            currentStepLabel: data.currentStepLabel || j.currentStepLabel,
            errorMessage: data.errorMessage,
            exports: Array.isArray(data.exports) ? data.exports : j.exports,
          };
          saveDubJobRecord(updated);
          return updated;
        })
      );
    } catch {
      // ignore transient network errors during polling
    }
  }, []);

  // Poll active jobs automatically every 5s
  useEffect(() => {
    const active = jobs.filter(
      (j) =>
        j.status === "queued" ||
        j.status === "in_progress" ||
        j.status === "processing"
    );
    if (active.length === 0) return;

    const id = window.setInterval(() => {
      active.forEach((j) => pollJob(j.jobId));
    }, 5000);
    return () => clearInterval(id);
  }, [jobs, pollJob]);

  const toggleTargetLang = (code: SpeechLanguage) => {
    setTargetLangs((prev) =>
      prev.includes(code)
        ? prev.length > 1
          ? prev.filter((c) => c !== code)
          : prev
        : prev.length < 5
        ? [...prev, code]
        : prev
    );
  };

  const toggleExportOpt = (opt: string) => {
    setExportOptions((prev) =>
      prev.includes(opt)
        ? prev.length > 1
          ? prev.filter((o) => o !== opt)
          : prev
        : [...prev, opt]
    );
  };

  const handleStartDub = async () => {
    setError(null);
    setSubmitting(true);
    try {
      let mediaBlob: Blob | null = null;
      let filename = "vakta-studio-take.webm";

      if (useLastTake && lastTakeId && hasLastTakeBlob) {
        mediaBlob = await loadVideoBlob(lastTakeId);
        filename = `${lastTakeId}.webm`;
      } else if (uploadedFile) {
        mediaBlob = uploadedFile;
        filename = uploadedFile.name;
      }

      if (!mediaBlob) {
        throw new Error(
          "Record a Studio take first or upload a video/audio file to dub."
        );
      }

      const fd = new FormData();
      fd.append("file", mediaBlob, filename);
      fd.append("srcLang", srcLang);
      fd.append("targetLangs", JSON.stringify(targetLangs));
      fd.append("exportOptions", JSON.stringify(exportOptions));
      fd.append("register", register);
      fd.append("voiceCloning", String(voiceCloning));
      fd.append(
        "jobName",
        lastTakeTitle && useLastTake
          ? lastTakeTitle.slice(0, 60)
          : filename.slice(0, 60)
      );

      const res = await fetch("/api/studio/dub", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Could not start dubbing job.");

      const record = data as DubbingJobRecord;
      saveDubJobRecord(record);
      setJobs((prev) => [record, ...prev.filter((j) => j.jobId !== record.jobId)]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to launch Sarvam Dubbing."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Job Composer */}
      <PaperCard variant="layered" padding="md" className="lg:col-span-5 space-y-4">
        <div>
          <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
            <Globe className="h-3.5 w-3.5" />
            <span>Content Studio · AI Dubbing</span>
          </div>
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)] mt-0.5">
            Dub Your Talk Into Indian Languages
          </h2>
          <p className="text-xs text-[var(--ink-body)] mt-1">
            Preserves your voice identity, exports dubbed MP4, WAV, and SRT
            subtitles from a single Sarvam Dubbing job.
          </p>
        </div>

        {/* Media Source */}
        <div className="space-y-2">
          <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
            Source Media
          </div>
          <div className="flex flex-col gap-2">
            {hasLastTakeBlob && (
              <button
                type="button"
                onClick={() => setUseLastTake(true)}
                className={clsx(
                  "flex items-center justify-between rounded-xl border-[1.5px] px-3 py-2 text-left text-xs cursor-pointer",
                  useLastTake
                    ? "border-[#D95D39] bg-[#D95D39]/10 font-bold text-[var(--ink-primary)]"
                    : "border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)]"
                )}
              >
                <span className="inline-flex items-center gap-2 truncate">
                  <Film className="h-3.5 w-3.5 text-[#D95D39] shrink-0" />
                  <span className="truncate">
                    Latest Take: {lastTakeTitle || lastTakeId}
                  </span>
                </span>
              </button>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="video/mp4,video/webm,audio/wav,audio/mpeg,audio/webm"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                e.target.value = "";
                if (f) {
                  setUploadedFile(f);
                  setUseLastTake(false);
                }
              }}
            />
            <button
              type="button"
              onClick={() => fileRef.current?.click()}
              className={clsx(
                "flex items-center justify-between rounded-xl border-[1.5px] border-dashed px-3 py-2 text-xs cursor-pointer",
                !useLastTake && uploadedFile
                  ? "border-[#3D5A80] bg-[#3D5A80]/10 font-bold text-[var(--ink-primary)]"
                  : "border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)]"
              )}
            >
              <span className="inline-flex items-center gap-2 truncate">
                <Upload className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">
                  {uploadedFile ? uploadedFile.name : "Upload MP4 / WebM / WAV / MP3"}
                </span>
              </span>
            </button>
          </div>
        </div>

        {/* Source & Register */}
        <div className="grid grid-cols-2 gap-2.5">
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)] mb-1">
              Source Lang
            </label>
            <select
              value={srcLang}
              onChange={(e) => setSrcLang(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-2.5 py-2 text-xs font-bold text-[var(--ink-primary)]"
            >
              <option value="auto">Auto Detect</option>
              {SPEECH_LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)] mb-1">
              Tone Register
            </label>
            <select
              value={register}
              onChange={(e) => setRegister(e.target.value)}
              className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-2.5 py-2 text-xs font-bold text-[var(--ink-primary)]"
            >
              {REGISTERS.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Target Languages */}
        <div className="space-y-1.5">
          <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
            Target Languages (up to 5)
          </div>
          <div className="flex flex-wrap gap-1.5">
            {SPEECH_LANGUAGES.filter((l) => l.code !== srcLang).map((l) => {
              const active = targetLangs.includes(l.code);
              return (
                <button
                  key={l.code}
                  type="button"
                  onClick={() => toggleTargetLang(l.code)}
                  className={clsx(
                    "rounded-full border-[1.5px] px-2.5 py-1 text-[11px] font-bold cursor-pointer transition-colors",
                    active
                      ? "border-[#D95D39] bg-[#D95D39] text-white"
                      : "border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
                  )}
                >
                  {l.label}
                </button>
              );
            })}
          </div>
        </div>

        {/* Exports & Voice Cloning */}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <div className="flex items-center gap-1.5">
            {(["video", "audio", "srt"] as const).map((opt) => (
              <button
                key={opt}
                type="button"
                onClick={() => toggleExportOpt(opt)}
                className={clsx(
                  "rounded-lg border px-2 py-1 text-[10px] font-bold uppercase cursor-pointer",
                  exportOptions.includes(opt)
                    ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                    : "border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)]"
                )}
              >
                {opt}
              </button>
            ))}
          </div>

          <label className="inline-flex items-center gap-1.5 text-xs font-semibold text-[var(--ink-primary)] cursor-pointer">
            <input
              type="checkbox"
              checked={voiceCloning}
              onChange={(e) => setVoiceCloning(e.target.checked)}
              className="accent-[#3A7D5C]"
            />
            <span>Clone my voice</span>
          </label>
        </div>

        <button
          type="button"
          disabled={submitting || (!hasLastTakeBlob && !uploadedFile)}
          onClick={handleStartDub}
          className="paper-btn w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
        >
          {submitting ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Uploading &amp; Starting Dub...</span>
            </>
          ) : (
            <>
              <Globe className="h-4 w-4" />
              <span>Start Dubbing ({targetLangs.length} langs)</span>
            </>
          )}
        </button>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border border-[#D95D39] bg-[#D95D39]/10 px-3 py-2 text-xs text-[#A83E1E] dark:text-[#F29479]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}
      </PaperCard>

      {/* Right: Jobs & Exports */}
      <PaperCard padding="md" className="lg:col-span-7 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
            Dubbing Pipeline Jobs
          </h3>
          {jobs.length > 0 && (
            <button
              type="button"
              onClick={() => jobs.forEach((j) => pollJob(j.jobId))}
              className="inline-flex items-center gap-1 rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-primary)] cursor-pointer"
            >
              <RefreshCw className="h-3 w-3" />
              Refresh
            </button>
          )}
        </div>

        {jobs.length === 0 ? (
          <div className="min-h-[260px] flex flex-col items-center justify-center text-center gap-2 p-6 text-[var(--ink-body)]">
            <Film className="h-8 w-8 text-[var(--ink-muted)]" />
            <div className="text-sm font-semibold text-[var(--ink-primary)]">
              No dubbing jobs yet
            </div>
            <p className="text-xs max-w-sm">
              Launch a job on the left to dub your recorded Studio video into
              Hindi, Marathi, Tamil, Telugu, and more with live progress tracking.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {jobs.map((job) => {
              const isDone = job.status === "completed";
              const isFailed = job.status === "failed";
              return (
                <div
                  key={job.jobId}
                  className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-3.5 space-y-2.5"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-sm font-bold text-[var(--ink-primary)] truncate">
                        {job.jobName}
                      </div>
                      <div className="text-[11px] font-mono-num text-[var(--ink-muted)]">
                        {job.jobId} · {job.srcLang} → {job.targetLangs.join(", ")}
                      </div>
                    </div>
                    <CutoutBadge
                      tone={isDone ? "sage" : isFailed ? "terracotta" : "mustard"}
                    >
                      {isDone ? (
                        <CheckCircle2 className="h-3 w-3" />
                      ) : !isFailed ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : null}
                      <span className="uppercase">{job.status}</span>
                    </CutoutBadge>
                  </div>

                  {/* Progress bar */}
                  <div className="space-y-1">
                    <div className="h-2 w-full rounded-full bg-[var(--paper-kraft)] overflow-hidden border border-[var(--border-warm)]">
                      <div
                        className={clsx(
                          "h-full transition-all duration-300",
                          isFailed
                            ? "bg-[#D95D39]"
                            : isDone
                            ? "bg-[#3A7D5C]"
                            : "bg-[#E09F3E]"
                        )}
                        style={{ width: `${Math.max(4, Math.min(100, job.progress))}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[var(--ink-body)]">
                      <span>{job.currentStepLabel || job.status}</span>
                      <span className="font-mono-num font-bold">{job.progress}%</span>
                    </div>
                  </div>

                  {job.errorMessage && (
                    <p className="text-xs text-[#A83E1E] dark:text-[#F29479]">
                      {job.errorMessage}
                    </p>
                  )}

                  {job.exports.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {job.exports.map((exp) =>
                        exp.status === "completed" && exp.downloadUrl ? (
                          <a
                            key={exp.id}
                            href={exp.downloadUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[#3A7D5C] px-2.5 py-1 text-[11px] font-bold text-white"
                          >
                            <Download className="h-3 w-3" />
                            <span>
                              {exp.targetLanguage} · {exp.exportType.toUpperCase()}
                            </span>
                          </a>
                        ) : (
                          <span
                            key={exp.id}
                            className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-card)] px-2.5 py-1 text-[11px] text-[var(--ink-muted)]"
                          >
                            {exp.targetLanguage} · {exp.exportType} ({exp.status})
                          </span>
                        )
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </PaperCard>
    </div>
  );
}
