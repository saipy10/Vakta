"use client";

import React, { useState } from "react";
import { Loader2, Sparkles } from "lucide-react";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";

interface TipResult {
  tip: string;
  model: string;
}

export function TokenFactoryTip() {
  const [result, setResult] = useState<TipResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGetTip = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/token-factory-tip", { method: "POST" });
      const data = await res.json();
      if (!res.ok || !data.tip) {
        throw new Error(data.error || "Could not load tip.");
      }
      setResult({ tip: data.tip, model: data.model || "sarvam-105b-conversations" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load tip.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <PaperCard
      padding="sm"
      className="flex flex-col sm:flex-row sm:items-center justify-between gap-3"
    >
      <div className="space-y-1 min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-primary)]">
            <Sparkles className="h-3.5 w-3.5 text-[#D95D39]" />
            Quick Speaking Tip
          </span>
          <CutoutBadge tone="slate">Token Factory</CutoutBadge>
          {result?.model && (
            <span className="text-[11px] font-mono-num text-[var(--ink-muted)]">
              {result.model}
            </span>
          )}
        </div>
        {error ? (
          <p className="text-xs text-[#D95D39]">{error}</p>
        ) : result ? (
          <p className="text-sm text-[var(--ink-primary)] leading-relaxed">
            {result.tip}
          </p>
        ) : (
          <p className="text-xs text-[var(--ink-body)]">
            Fetch a one-line speaking tip from Sarvam Token Factory.
          </p>
        )}
      </div>

      <button
        type="button"
        onClick={handleGetTip}
        disabled={loading}
        className="paper-btn inline-flex items-center justify-center gap-1.5 rounded-xl bg-[var(--paper-kraft)] px-3.5 py-2 text-xs font-bold text-[var(--ink-primary)] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60"
      >
        {loading ? (
          <>
            <Loader2 className="h-3.5 w-3.5 animate-spin" />
            <span>Loading...</span>
          </>
        ) : (
          <span>{result ? "Another tip" : "Get tip"}</span>
        )}
      </button>
    </PaperCard>
  );
}
