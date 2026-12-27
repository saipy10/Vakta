"use client";

import React, { useRef, useState } from "react";
import { clsx } from "clsx";
import {
  AlertCircle,
  CheckCircle2,
  FileUp,
  Loader2,
  PenLine,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Video,
  Workflow,
} from "lucide-react";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import { LanguageSelect } from "@/components/ui/LanguageSelect";
import { DOMAINS } from "@/lib/topics";
import type {
  CoworkPrepArtifact,
  CoworkStep,
  DomainId,
  SpeechLanguage,
  TopicItem,
} from "@/lib/types";

const AUDIENCE_OPTIONS = [
  "Investors & Executives",
  "Hiring Panel",
  "Tech Team & Peers",
  "Customers & General Public",
  "Students & Beginners",
];

const BEAT_TONE: Record<string, "terracotta" | "slate" | "mustard" | "sage" | "ink"> = {
  hook: "terracotta",
  context: "slate",
  point: "mustard",
  example: "sage",
  close: "ink",
};

interface CoworkPanelProps {
  activeTopic: TopicItem | null;
  language: SpeechLanguage;
  onLanguageChange: (lang: SpeechLanguage) => void;
  artifact: CoworkPrepArtifact | null;
  onArtifactReady: (artifact: CoworkPrepArtifact) => void;
  onLoadToStudio: (artifact: CoworkPrepArtifact) => void;
  onOpenLineEditor: (artifact: CoworkPrepArtifact) => void;
}

export function CoworkPanel({
  activeTopic,
  language,
  onLanguageChange,
  artifact,
  onArtifactReady,
  onLoadToStudio,
  onOpenLineEditor,
}: CoworkPanelProps) {
  const [goal, setGoal] = useState(activeTopic?.title ?? "");
  const [domain, setDomain] = useState<DomainId>(activeTopic?.domain ?? "tech");
  const [audience, setAudience] = useState(activeTopic?.audience ?? AUDIENCE_OPTIONS[0]);
  const [targetMinutes, setTargetMinutes] = useState(2);
  const [docInfo, setDocInfo] = useState<{
    name: string;
    text: string;
  } | null>(null);
  const [parsingDoc, setParsingDoc] = useState(false);

  const [running, setRunning] = useState(false);
  const [steps, setSteps] = useState<CoworkStep[]>(artifact?.steps ?? []);
  const [error, setError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement | null>(null);

  const handleUploadDoc = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;

    setParsingDoc(true);
    setError(null);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("language", language);
      const res = await fetch("/api/document-topic", { method: "POST", body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Document AI parse failed.");

      const synthesizedContext = [
        data.title,
        data.prompt,
        data.studyBrief?.coreConcept,
        ...(Array.isArray(data.expectedKeyPoints) ? data.expectedKeyPoints : []),
      ]
        .filter(Boolean)
        .join("\n");

      setGoal(data.title || file.name);
      setDocInfo({ name: data.documentName || file.name, text: synthesizedContext });
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not parse document with Doc AI."
      );
    } finally {
      setParsingDoc(false);
    }
  };

  const handleRunCowork = async () => {
    setRunning(true);
    setError(null);
    setSteps([]);

    try {
      const res = await fetch("/api/studio/cowork/prep", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          goal: goal.trim() || activeTopic?.title || "",
          domain,
          audience,
          language,
          targetMinutes,
          expectedKeyPoints:
            goal.trim() === activeTopic?.title ? activeTopic?.expectedKeyPoints ?? [] : [],
          documentText: docInfo?.text,
          documentName: docInfo?.name,
        }),
      });

      if (!res.ok || !res.body) {
        const errData = await res.json().catch(() => ({}));
        throw new Error(errData.error || "Cowork pipeline failed to start.");
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buffer = "";

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const events = buffer.split("\n\n");
        buffer = events.pop() || "";

        for (const chunk of events) {
          const line = chunk.split("\n").find((l) => l.startsWith("data: "));
          if (!line) continue;
          try {
            const evt = JSON.parse(line.slice(6));
            if (evt.type === "plan" && Array.isArray(evt.steps)) {
              setSteps(evt.steps);
            } else if (evt.type === "step" && evt.step) {
              setSteps((prev) =>
                prev.map((s) => (s.id === evt.step.id ? evt.step : s))
              );
            } else if (evt.type === "artifact" && evt.artifact) {
              onArtifactReady(evt.artifact as CoworkPrepArtifact);
              if (Array.isArray(evt.artifact.steps)) {
                setSteps(evt.artifact.steps);
              }
            } else if (evt.type === "error") {
              setError(evt.error || "Cowork encountered an error.");
            }
          } catch {
            // ignore malformed chunk
          }
        }
      }
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to run Sarvam Cowork."
      );
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Left: Brief & Agent Launcher */}
      <PaperCard variant="layered" padding="md" className="lg:col-span-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#D95D39]">
              <Workflow className="h-3.5 w-3.5" />
              <span>Sarvam Cowork Producer</span>
            </div>
            <h2 className="font-display text-xl font-bold text-[var(--ink-primary)] mt-0.5">
              Plan &amp; Self-Refine Your Script
            </h2>
          </div>
          <LanguageSelect value={language} onChange={onLanguageChange} size="sm" />
        </div>

        <p className="text-xs text-[var(--ink-body)] leading-relaxed">
          Cowork acts as your AI producer: it plans beats, drafts lines with{" "}
          <strong className="text-[var(--ink-primary)]">Sarvam 105B</strong>, audits
          them with <strong className="text-[var(--ink-primary)]">Sarvam Prism</strong>,
          auto-rewrites weak hooks, extracts{" "}
          <strong className="text-[var(--ink-primary)]">Saaras v4 keyterms</strong>,
          and localizes with <strong className="text-[var(--ink-primary)]">Mayura</strong>.
        </p>

        <div className="space-y-3">
          <div>
            <label
              htmlFor="cowork-goal"
              className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)] mb-1"
            >
              Talk Goal / Topic
            </label>
            <textarea
              id="cowork-goal"
              rows={2}
              value={goal}
              onChange={(e) => setGoal(e.target.value)}
              placeholder="e.g., Pitch why our UPI reconciliation engine cuts settlement errors by 90%"
              className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3.5 py-2.5 text-sm text-[var(--ink-primary)] placeholder:text-[var(--ink-muted)] focus:outline-none focus:ring-2 focus:ring-[#D95D39]"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="cowork-domain"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)] mb-1"
              >
                Domain
              </label>
              <select
                id="cowork-domain"
                value={domain}
                onChange={(e) => setDomain(e.target.value as DomainId)}
                className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
              >
                {DOMAINS.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.shortLabel}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="cowork-audience"
                className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)] mb-1"
              >
                Audience
              </label>
              <select
                id="cowork-audience"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
              >
                {AUDIENCE_OPTIONS.map((a) => (
                  <option key={a} value={a}>
                    {a}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                Length
              </span>
              {[1, 2, 3].map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setTargetMinutes(m)}
                  className={clsx(
                    "rounded-lg border-[1.5px] px-2.5 py-1 text-xs font-bold cursor-pointer",
                    targetMinutes === m
                      ? "border-[var(--ink-primary)] bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                      : "border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)]"
                  )}
                >
                  {m}m
                </button>
              ))}
            </div>

            <div>
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.tif,.tiff"
                onChange={handleUploadDoc}
                className="hidden"
              />
              <button
                type="button"
                disabled={parsingDoc || running}
                onClick={() => fileRef.current?.click()}
                className="paper-btn inline-flex items-center gap-1.5 rounded-lg bg-[var(--paper-kraft)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
              >
                {parsingDoc ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#3D5A80]" />
                ) : (
                  <FileUp className="h-3.5 w-3.5 text-[#3D5A80]" />
                )}
                <span>{docInfo ? docInfo.name.slice(0, 14) : "Ground with Doc AI"}</span>
              </button>
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={running || parsingDoc}
          onClick={handleRunCowork}
          className="paper-btn w-full inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-3 text-sm font-bold text-white cursor-pointer disabled:opacity-50"
        >
          {running ? (
            <>
              <Loader2 className="h-4 w-4 animate-spin" />
              <span>Cowork Agent Running...</span>
            </>
          ) : (
            <>
              <Sparkles className="h-4 w-4" />
              <span>Run Cowork Prep Pipeline</span>
            </>
          )}
        </button>

        {error && (
          <div className="flex items-start gap-2 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-3 py-2.5 text-xs text-[#A83E1E] dark:text-[#F29479]">
            <AlertCircle className="h-4 w-4 shrink-0 mt-0.5" />
            <span>{error}</span>
          </div>
        )}

        {/* Live Step Checklist */}
        {steps.length > 0 && (
          <div className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3 space-y-2">
            <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
              Agent Execution Plan
            </div>
            <ul className="space-y-1.5">
              {steps.map((step) => (
                <li
                  key={step.id}
                  className="flex items-start justify-between gap-2 text-xs"
                >
                  <div className="flex items-start gap-2 min-w-0">
                    {step.status === "running" ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D95D39] shrink-0 mt-0.5" />
                    ) : step.status === "refined" ? (
                      <RefreshCw className="h-3.5 w-3.5 text-[#3A7D5C] dark:text-[#7AD1A3] shrink-0 mt-0.5" />
                    ) : step.status === "done" ? (
                      <CheckCircle2 className="h-3.5 w-3.5 text-[#3A7D5C] dark:text-[#7AD1A3] shrink-0 mt-0.5" />
                    ) : step.status === "warning" ? (
                      <AlertCircle className="h-3.5 w-3.5 text-[#E09F3E] shrink-0 mt-0.5" />
                    ) : (
                      <span className="h-3.5 w-3.5 rounded-full border border-[var(--ink-muted)] shrink-0 mt-0.5" />
                    )}
                    <div className="min-w-0">
                      <div className="font-semibold text-[var(--ink-primary)] truncate">
                        {step.label}
                      </div>
                      {step.detail && (
                        <div className="text-[11px] text-[var(--ink-body)] break-words">
                          {step.detail}
                        </div>
                      )}
                    </div>
                  </div>
                  <span className="shrink-0 rounded-md bg-[var(--paper-kraft)] px-1.5 py-0.5 font-mono-num text-[10px] font-semibold text-[var(--ink-body)]">
                    {step.model}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </PaperCard>

      {/* Right: Output Artifact */}
      <PaperCard padding="md" className="lg:col-span-7 space-y-4">
        {!artifact ? (
          <div className="h-full min-h-[280px] flex flex-col items-center justify-center text-center gap-3 p-6">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-kraft)]">
              <Workflow className="h-6 w-6 text-[#D95D39]" />
            </div>
            <h3 className="font-display text-lg font-bold text-[var(--ink-primary)]">
              Your Cowork Studio Brief Will Appear Here
            </h3>
            <p className="text-xs sm:text-sm text-[var(--ink-body)] max-w-md">
              Launch the pipeline to generate a Prism-audited speaking script with
              beat cues and Saaras v4 recognition keyterms, ready for your live
              camera teleprompter and voice studio.
            </p>
          </div>
        ) : (
          <>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="space-y-1 min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <CutoutBadge tone="sage">Ready for Studio</CutoutBadge>
                  {artifact.prismCheck?.selfCorrected && (
                    <CutoutBadge tone="mustard">
                      Self-Corrected by Prism + 105B
                    </CutoutBadge>
                  )}
                  {artifact.translationSource && (
                    <CutoutBadge tone="slate">Mayura Localized</CutoutBadge>
                  )}
                </div>
                <h3 className="font-display text-xl font-bold text-[var(--ink-primary)]">
                  {artifact.title}
                </h3>
                <p className="text-xs text-[var(--ink-body)] italic">
                  Throughline: &ldquo;{artifact.throughline}&rdquo;
                </p>
              </div>
              <div className="flex flex-wrap gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenLineEditor(artifact)}
                  className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[var(--paper-kraft)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
                >
                  <PenLine className="h-3.5 w-3.5" />
                  Edit Lines
                </button>
                <button
                  type="button"
                  onClick={() => onLoadToStudio(artifact)}
                  className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[#D95D39] px-3.5 py-2 text-xs font-bold text-white cursor-pointer"
                >
                  <Video className="h-3.5 w-3.5" />
                  Load &amp; Record
                </button>
              </div>
            </div>

            {/* Prism Self-Check Scores */}
            {artifact.prismCheck && (
              <div className="grid grid-cols-3 gap-2.5 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-kraft)] p-3">
                {[
                  { label: "Hook Strength", score: artifact.prismCheck.hookStrength },
                  { label: "Spoken Clarity", score: artifact.prismCheck.clarity },
                  { label: "Audience Fit", score: artifact.prismCheck.audienceFit },
                ].map((m) => (
                  <div key={m.label} className="text-center">
                    <div className="font-mono-num text-lg font-bold text-[var(--ink-primary)]">
                      {m.score}
                      <span className="text-xs text-[var(--ink-body)]">/100</span>
                    </div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                      {m.label}
                    </div>
                  </div>
                ))}
                {artifact.prismCheck.revisionNote && (
                  <div className="col-span-3 flex items-start gap-1.5 pt-2 border-t border-[var(--border-warm)] text-[11px] text-[var(--ink-body)]">
                    <ShieldCheck className="h-3.5 w-3.5 text-[#3A7D5C] dark:text-[#7AD1A3] shrink-0 mt-0.5" />
                    <span>{artifact.prismCheck.revisionNote}</span>
                  </div>
                )}
              </div>
            )}

            {/* Script Beats */}
            <div className="space-y-2">
              {artifact.lines.map((line, idx) => (
                <div
                  key={line.id}
                  className="rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] p-3 space-y-1"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="font-mono-num text-xs font-bold text-[var(--ink-body)]">
                        {idx + 1}.
                      </span>
                      <CutoutBadge
                        tone={BEAT_TONE[line.beat ?? "point"] ?? "kraft"}
                        className="px-2 py-0 text-[10px] uppercase"
                      >
                        {line.beat ?? "point"}
                      </CutoutBadge>
                      {line.cue && (
                        <span className="text-[11px] font-bold text-[var(--ink-body)]">
                          {line.cue}
                        </span>
                      )}
                    </div>
                    {line.estimatedSeconds && (
                      <span className="font-mono-num text-[10px] text-[var(--ink-muted)]">
                        ~{line.estimatedSeconds}s
                      </span>
                    )}
                  </div>
                  <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
                    {line.text}
                  </p>
                </div>
              ))}
            </div>

            {/* Keyterms for Saaras v4 */}
            {artifact.keyterms.length > 0 && (
              <div className="space-y-1.5 pt-2 border-t border-dashed border-[var(--border-warm)]">
                <div className="text-[10px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                  Saaras v4 Keyterms (auto-injected when you record)
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {artifact.keyterms.map((term) => (
                    <span
                      key={term}
                      className="rounded-lg border border-[var(--border-warm)] bg-[var(--paper-canvas)] px-2 py-0.5 font-mono-num text-[11px] font-semibold text-[var(--ink-primary)]"
                    >
                      {term}
                    </span>
                  ))}
                </div>
              </div>
            )}
          </>
        )}
      </PaperCard>
    </div>
  );
}
