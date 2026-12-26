"use client";

import React from "react";
import clsx from "clsx";
import { ChevronDown, Globe } from "lucide-react";
import { SPEECH_LANGUAGES } from "@/lib/languages";
import type { SpeechLanguage } from "@/lib/types";

interface LanguageSelectProps {
  value: SpeechLanguage;
  onChange: (next: SpeechLanguage) => void;
  size?: "sm" | "md";
  id?: string;
  className?: string;
}

export function LanguageSelect({
  value,
  onChange,
  size = "md",
  id,
  className,
}: LanguageSelectProps) {
  const isSmall = size === "sm";

  return (
    <div className={clsx("relative inline-flex items-center", className)}>
      <Globe
        aria-hidden="true"
        className={clsx(
          "pointer-events-none absolute text-[var(--ink-muted)]",
          isSmall ? "left-2.5 h-3.5 w-3.5" : "left-3.5 h-4 w-4"
        )}
      />
      <select
        id={id}
        aria-label="Select language"
        value={value}
        onChange={(e) => onChange(e.target.value as SpeechLanguage)}
        className={clsx(
          "appearance-none rounded-full font-bold text-[var(--ink-primary)] transition-colors cursor-pointer",
          "bg-[var(--paper-card)] hover:border-[var(--ink-primary)]",
          "focus:outline-none focus:ring-2 focus:ring-[#D95D39]/60",
          isSmall
            ? "border border-[var(--border-warm)] pl-7 pr-7 py-1 text-[11px]"
            : "border-[1.5px] border-[var(--ink-outline)] pl-9 pr-9 py-1.5 text-xs shadow-[2px_2px_0px_var(--shadow-warm)]"
        )}
      >
        {SPEECH_LANGUAGES.map((lang) => (
          <option
            key={lang.code}
            value={lang.code}
            className="bg-[var(--paper-card)] text-[var(--ink-primary)]"
          >
            {lang.code === "en-IN"
              ? lang.label
              : `${lang.label} · ${lang.nativeLabel}`}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className={clsx(
          "pointer-events-none absolute text-[var(--ink-muted)]",
          isSmall ? "right-2 h-3.5 w-3.5" : "right-3 h-3.5 w-3.5"
        )}
      />
    </div>
  );
}
