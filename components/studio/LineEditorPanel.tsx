"use client";

import React, { useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  Download,
  Loader2,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
  Video,
  Volume2,
  Zap,
  Languages,
  Check,
} from "lucide-react";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { LanguageSelect } from "@/components/ui/LanguageSelect";
import type { SavedVoiceSummary, SpeechLanguage, StudioScriptLine } from "@/lib/types";

interface LineEditorPanelProps {
  lines: StudioScriptLine[];
  onLinesChange: (lines: StudioScriptLine[]) => void;
  language: SpeechLanguage;
  onLanguageChange: (lang: SpeechLanguage) => void;
  voices: SavedVoiceSummary[];
  activeVoiceId: string;
  onActiveVoiceChange: (id: string) => void;
  activeDictId: string;
  captionsSrt?: string;
  directorsCutLines?: StudioScriptLine[];
  lastTakeLines?: StudioScriptLine[];
  onSendToTeleprompter: (lines: StudioScriptLine[]) => void;
}

export function LineEditorPanel({
  lines,
  onLinesChange,
  language,
  onLanguageChange,
  voices,
  activeVoiceId,
  onActiveVoiceChange,
  activeDictId,
  captionsSrt,
  directorsCutLines,
  lastTakeLines,
  onSendToTeleprompter,
}: LineEditorPanelProps) {
  const [busyLineId, setBusyLineId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [lineNotes, setLineNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [downloadedSrt, setDownloadedSrt] = useState(false);

  const playBase64Audio = (base64: string, mimeType = "audio/wav") => {
    const audio = new Audio(`data:${mimeType};base64,${base64}`);
    audio.play().catch(() => {});
  };

  const handleLineAction = async (
    line: StudioScriptLine,
    action: "sharpen" | "hook" | "simplify" | "shorten" | "translate" | "synth"
  ) => {
    setBusyLineId(line.id);
    setBusyAction(action);
    setError(null);
    try {
      if (action === "synth") {
        const res = await fetch("/api/studio/voices/synthesize", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text: line.text,
            languageCode: language,
            voiceId: activeVoiceId || undefined,
            dictId: activeDictId || undefined,
          }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Could not synthesize line.");

        const updated = lines.map((l) =>
          l.id === line.id
            ? {
                ...l,
                audioBase64: data.audioBase64,
                audioMimeType: data.mimeType || "audio/wav",
                voiceLabel:
                  data.source === "voice-cloning" ? "Cloned Voice" : "Bulbul v3",
              }
            : l
        );
        onLinesChange(updated);
        playBase64Audio(data.audioBase64, data.mimeType || "audio/wav");
        return;
      }

      const context = lines.map((l, i) => `${i + 1}. ${l.text}`).join("\n");
      const res = await fetch("/api/studio/line-edit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: line.text,
          context,
          action,
          language,
          synthesize: false,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Line edit failed.");

      const updated = lines.map((l) =>
        l.id === line.id
          ? {
              ...l,
              text: data.text || l.text,
              cue: data.cue || l.cue,
              estimatedSeconds: data.estimatedSeconds || l.estimatedSeconds,
              audioBase64: undefined,
            }
          : l
      );
      onLinesChange(updated);
      if (data.note) {
        setLineNotes((prev) => ({ ...prev, [line.id]: data.note }));
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Action failed.");
    } finally {
      setBusyLineId(null);
      setBusyAction(null);
    }
  };

  const handleAddLine = () => {
    onLinesChange([
      ...lines,
      {
        id: `line-${Date.now()}`,
        beat: "point",
        cue: "New Beat",
        text: "Add your next clear point or concrete example here.",
        estimatedSeconds: 5,
      },
    ]);
  };

  const handleDownloadSrt = () => {
    const content =
      captionsSrt?.trim() ||
      lines
        .map((l, idx) => {
          const start = idx * 6;
          const end = start + (l.estimatedSeconds || 5);
          const fmt = (sec: number) => {
            const h = Math.floor(sec / 3600);
            const m = Math.floor((sec % 3600) / 60);
            const s = Math.floor(sec % 60);
            return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},000`;
          };
          return `${idx + 1}\n${fmt(start)} --> ${fmt(end)}\n${l.text}`;
        })
        .join("\n\n");

    const blob = new Blob([content], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "vakta-studio-captions.srt";
    a.click();
    URL.revokeObjectURL(url);
    setDownloadedSrt(true);
    window.setTimeout(() => setDownloadedSrt(false), 1800);
  };

  return (
    <PaperCard padding="md" className="space-y-4">
      {/* Header Toolbar */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#3D5A80] dark:text-[#93B4DC]">
            <Scissors className="h-3.5 w-3.5" />
            <span>Content Studio · Line-by-Line Editor</span>
          </div>
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)] mt-0.5">
            Fix &amp; Re-Voice Any Single Line
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <LanguageSelect value={language} onChange={onLanguageChange} size="sm" />
          <select
            aria-label="Synthesis voice"
            value={activeVoiceId}
            onChange={(e) => onActiveVoiceChange(e.target.value)}
            className="rounded-full border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3 py-1.5 text-[11px] font-bold text-[var(--ink-primary)] cursor-pointer"
          >
            <option value="">Bulbul v3 Coach</option>
            {voices.map((v) => (
              <option key={v.id} value={v.id}>
                Clone: {v.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleDownloadSrt}
            disabled={lines.length === 0 && !captionsSrt}
            className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[var(--paper-kraft)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
          >
            {downloadedSrt ? (
              <Check className="h-3.5 w-3.5 text-[#3A7D5C]" />
            ) : (
              <Download className="h-3.5 w-3.5" />
            )}
            <span>{captionsSrt ? "Word-Synced SRT" : "Export SRT"}</span>
          </button>
          <button
            type="button"
            onClick={() => onSendToTeleprompter(lines)}
            disabled={lines.length === 0}
            className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[#D95D39] px-3 py-1.5 text-xs font-bold text-white cursor-pointer disabled:opacity-50"
          >
            <Video className="h-3.5 w-3.5" />
            <span>Load Teleprompter</span>
          </button>
        </div>
      </div>

      {/* Quick Source Switchers */}
      {(directorsCutLines?.length || lastTakeLines?.length) ? (
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="font-bold text-[var(--ink-body)]">Load from:</span>
          {directorsCutLines && directorsCutLines.length > 0 && (
            <button
              type="button"
              onClick={() => onLinesChange(directorsCutLines)}
              className="rounded-full border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-3 py-1 text-[11px] font-bold text-[#A83E1E] dark:text-[#F29479] cursor-pointer hover:bg-[#D95D39]/20"
            >
              Director&rsquo;s Cut ({directorsCutLines.length} lines)
            </button>
          )}
          {lastTakeLines && lastTakeLines.length > 0 && (
            <button
              type="button"
              onClick={() => onLinesChange(lastTakeLines)}
              className="rounded-full border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] px-3 py-1 text-[11px] font-bold text-[var(--ink-primary)] cursor-pointer hover:border-[var(--ink-outline)]"
            >
              Last Take Transcript ({lastTakeLines.length} lines)
            </button>
          )}
        </div>
      ) : null}

      {error && (
        <div className="flex items-start gap-2 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-3 py-2 text-xs text-[#A83E1E] dark:text-[#F29479]">
          <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}

      {/* Editable Lines */}
      {lines.length === 0 ? (
        <div className="rounded-xl border-[1.5px] border-dashed border-[var(--border-warm)] bg-[var(--paper-canvas)] p-8 text-center space-y-3">
          <p className="text-sm text-[var(--ink-body)]">
            No script lines loaded yet. Generate a Cowork script, record a take, or
            add your first line below.
          </p>
          <button
            type="button"
            onClick={handleAddLine}
            className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-4 py-2 text-xs font-bold text-white cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add First Line
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {lines.map((line, idx) => {
            const isBusy = busyLineId === line.id;
            return (
              <div
                key={line.id}
                className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-3.5 space-y-2.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[var(--ink-primary)] font-mono-num text-[10px] font-bold text-[var(--paper-canvas)]">
                      {idx + 1}
                    </span>
                    {line.beat && (
                      <CutoutBadge tone="kraft" className="px-2 py-0 text-[10px] uppercase">
                        {line.beat}
                      </CutoutBadge>
                    )}
                    {typeof line.startSec === "number" && (
                      <span className="font-mono-num text-[10px] text-[var(--ink-body)]">
                        {line.startSec.toFixed(1)}s
                        {typeof line.endSec === "number" ? `–${line.endSec.toFixed(1)}s` : ""}
                      </span>
                    )}
                    {line.voiceLabel && (
                      <CutoutBadge tone="sage" className="px-2 py-0 text-[10px]">
                        {line.voiceLabel}
                      </CutoutBadge>
                    )}
                  </div>
                  <button
                    type="button"
                    aria-label="Remove line"
                    onClick={() => onLinesChange(lines.filter((l) => l.id !== line.id))}
                    className="rounded-lg p-1 text-[var(--ink-muted)] hover:text-[#D95D39] cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>

                <textarea
                  rows={2}
                  value={line.text}
                  onChange={(e) =>
                    onLinesChange(
                      lines.map((l) =>
                        l.id === line.id
                          ? { ...l, text: e.target.value, audioBase64: undefined }
                          : l
                      )
                    )
                  }
                  className="w-full rounded-lg border border-[var(--border-warm)] bg-[var(--paper-card)] px-3 py-2 text-sm text-[var(--ink-primary)] leading-relaxed focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
                />

                {lineNotes[line.id] && (
                  <p className="text-[11px] text-[#3A7D5C] dark:text-[#7AD1A3] font-medium">
                    {lineNotes[line.id]}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-1.5">
                    {(
                      [
                        { id: "sharpen", label: "Sharpen", icon: Sparkles },
                        { id: "hook", label: "Hook", icon: Zap },
                        { id: "shorten", label: "Tighten", icon: Scissors },
                        { id: "translate", label: "Translate", icon: Languages },
                      ] as const
                    ).map(({ id, label, icon: Icon }) => (
                      <button
                        key={id}
                        type="button"
                        disabled={isBusy}
                        onClick={() => handleLineAction(line, id)}
                        className={clsx(
                          "inline-flex items-center gap-1 rounded-lg border border-[var(--border-warm)] bg-[var(--paper-card)] px-2.5 py-1 text-[11px] font-bold text-[var(--ink-primary)] hover:border-[var(--ink-outline)] cursor-pointer disabled:opacity-50"
                        )}
                      >
                        {isBusy && busyAction === id ? (
                          <Loader2 className="h-3 w-3 animate-spin" />
                        ) : (
                          <Icon className="h-3 w-3 text-[#D95D39]" />
                        )}
                        <span>{label}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2">
                    {line.audioBase64 && (
                      <button
                        type="button"
                        onClick={() =>
                          playBase64Audio(line.audioBase64!, line.audioMimeType)
                        }
                        className="rounded-lg border border-[#3A7D5C] bg-[#3A7D5C]/10 px-2.5 py-1 text-[11px] font-bold text-[#265940] dark:text-[#7AD1A3] cursor-pointer"
                      >
                        Replay
                      </button>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => handleLineAction(line, "synth")}
                      className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[#3A7D5C] px-3 py-1 text-[11px] font-bold text-white cursor-pointer disabled:opacity-50"
                    >
                      {isBusy && busyAction === "synth" ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Volume2 className="h-3 w-3" />
                      )}
                      <span>{activeVoiceId ? "Speak in My Voice" : "Preview Line"}</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })}

          <button
            type="button"
            onClick={handleAddLine}
            className="w-full rounded-xl border-[1.5px] border-dashed border-[var(--border-warm)] py-2.5 text-xs font-bold text-[var(--ink-body)] hover:border-[var(--ink-outline)] hover:text-[var(--ink-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Beat / Line
          </button>
        </div>
      )}
    </PaperCard>
  );
}
