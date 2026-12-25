"use client";

import React from "react";
import { Loader2, Square, Volume2 } from "lucide-react";
import { clsx } from "clsx";
import { getCharacter, type CharacterId } from "@/lib/characters";

interface SpeechBubbleProps {
  characterId: CharacterId;
  text: string;
  isSpeaking?: boolean;
  isLoadingVoice?: boolean;
  onReplay?: () => void;
  onStop?: () => void;
  pointer?: "top" | "left" | "none";
  size?: "md" | "lg";
  className?: string;
}

export function SpeechBubble({
  characterId,
  text,
  isSpeaking = false,
  isLoadingVoice = false,
  onReplay,
  onStop,
  pointer = "top",
  size = "lg",
  className,
}: SpeechBubbleProps) {
  const character = getCharacter(characterId);

  return (
    <div
      className={clsx(
        "relative rounded-2xl border-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] shadow-[4px_4px_0px_var(--shadow-warm)] animate-[fade-up_260ms_ease-out] transition-colors duration-300",
        size === "lg" ? "px-5 py-4 sm:px-6 sm:py-5" : "px-4 py-3",
        className
      )}
    >
      {/* Pointer triangle */}
      {pointer === "top" && (
        <span
          className="absolute -top-[10px] left-1/2 -translate-x-1/2 h-4 w-4 rotate-45 border-l-[1.8px] border-t-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] transition-colors duration-300"
          aria-hidden="true"
        />
      )}
      {pointer === "left" && (
        <>
          <span
            className="md:hidden absolute -top-[10px] left-1/2 -translate-x-1/2 h-4 w-4 rotate-45 border-l-[1.8px] border-t-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] transition-colors duration-300"
            aria-hidden="true"
          />
          <span
            className="hidden md:block absolute -left-[10px] top-10 h-4 w-4 rotate-45 border-b-[1.8px] border-l-[1.8px] border-[var(--ink-outline)] bg-[var(--paper-card)] transition-colors duration-300"
            aria-hidden="true"
          />
        </>
      )}

      <div className="flex items-start justify-between gap-3">
        <p
          className={clsx(
            "text-[var(--ink-primary)] leading-relaxed font-medium",
            size === "lg" ? "text-base sm:text-xl font-display" : "text-sm sm:text-base"
          )}
        >
          {text}
        </p>

        {(onReplay || onStop) && (
          <button
            type="button"
            onClick={isSpeaking ? onStop : onReplay}
            disabled={isLoadingVoice}
            title={isSpeaking ? "Stop voice" : `Hear ${character.name}`}
            aria-label={isSpeaking ? "Stop voice" : `Hear ${character.name}`}
            className={clsx(
              "shrink-0 flex h-9 w-9 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] transition-all cursor-pointer disabled:opacity-60",
              isSpeaking
                ? "text-white shadow-[2px_2px_0px_var(--shadow-hard)]"
                : "bg-[var(--paper-kraft)] text-[var(--ink-primary)] hover:opacity-85"
            )}
            style={isSpeaking ? { backgroundColor: character.accent } : undefined}
          >
            {isLoadingVoice ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : isSpeaking ? (
              <Square className="h-3.5 w-3.5 fill-current" />
            ) : (
              <Volume2 className="h-4 w-4" />
            )}
          </button>
        )}
      </div>
    </div>
  );
}
