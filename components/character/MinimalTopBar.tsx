"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { CalendarDays, Flame, History, Video, Volume2, VolumeX } from "lucide-react";
import { clsx } from "clsx";
import { getCharacter, type CharacterId } from "@/lib/characters";
import { calculateStreakDays, loadScorecards } from "@/lib/storage";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { CharacterAvatar } from "./CharacterAvatar";

interface MinimalTopBarProps {
  characterId?: CharacterId | null;
  muted?: boolean;
  onToggleMute?: () => void;
  onSwitchCharacter?: () => void;
  onLogoClick?: () => void;
}

export function MinimalTopBar({
  characterId,
  muted = false,
  onToggleMute,
  onSwitchCharacter,
  onLogoClick,
}: MinimalTopBarProps) {
  const [streak, setStreak] = useState(0);
  const character = characterId ? getCharacter(characterId) : null;

  useEffect(() => {
    setStreak(calculateStreakDays(loadScorecards()));
  }, [characterId]);

  return (
    <header className="sticky top-0 z-30 bg-[var(--paper-header)] backdrop-blur-md transition-colors duration-300">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        {/* Brand */}
        <button
          type="button"
          onClick={onLogoClick}
          className="flex items-center gap-2 group cursor-pointer shrink-0"
          aria-label="Vakta Home"
        >
          <img
            src="/logo.svg"
            alt="Vakta"
            width={30}
            height={30}
            className="h-7 w-7 sm:h-8 sm:w-8 rounded-[24%] shadow-[2px_2px_0px_var(--shadow-hard)] transition-transform group-hover:-translate-y-0.5"
          />
          <span className="font-display text-lg font-bold tracking-tight text-[var(--ink-primary)]">
            Vakta
          </span>
        </button>

        {/* Quiet Right Controls */}
        <div className="flex items-center gap-1.5 sm:gap-2">
          {character && onSwitchCharacter && (
            <button
              type="button"
              onClick={onSwitchCharacter}
              title="Switch coach"
              className="inline-flex items-center gap-1.5 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] pl-0.5 pr-2.5 py-0.5 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] transition-colors cursor-pointer"
            >
              <CharacterAvatar
                characterId={character.id}
                size="xs"
                showHalo={false}
                className="h-6 w-6"
              />
              <span className="hidden sm:inline">{character.name}</span>
            </button>
          )}

          <ThemeToggle />

          <Link
            href="/daily"
            title="Daily challenge"
            aria-label="Daily challenge"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
          </Link>

          {onToggleMute && (
            <button
              type="button"
              onClick={onToggleMute}
              title={muted ? "Unmute coach voice" : "Mute coach voice"}
              aria-label={muted ? "Unmute coach voice" : "Mute coach voice"}
              className={clsx(
                "inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] transition-colors cursor-pointer",
                muted
                  ? "bg-[var(--paper-kraft)] text-[var(--ink-muted)]"
                  : "bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
              )}
            >
              {muted ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
            </button>
          )}

          <Link
            href="/studio"
            title="Video Studio"
            aria-label="Video Studio"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] transition-colors"
          >
            <Video className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/history"
            title={`${streak} day streak · History`}
            aria-label="History and streak"
            className="inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-2.5 text-xs font-bold text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] transition-colors"
          >
            <Flame
              className={clsx(
                "h-3.5 w-3.5",
                streak > 0 ? "text-[#D95D39] fill-[#D95D39]" : "text-[var(--ink-muted)]"
              )}
            />
            <span className="font-mono-num">{streak}</span>
            <History className="h-3.5 w-3.5 ml-0.5 text-[var(--ink-body)] hidden sm:inline" />
          </Link>
        </div>
      </div>
    </header>
  );
}
