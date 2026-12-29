"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { CalendarDays, Flame, History, Video } from "lucide-react";
import { clsx } from "clsx";
import { calculateStreakDays, loadScorecards } from "@/lib/storage";
import { ThemeToggle } from "@/components/theme/ThemeToggle";

export function TopNav() {
  const pathname = usePathname();
  const [streak, setStreak] = useState<number>(0);

  useEffect(() => {
    setStreak(calculateStreakDays(loadScorecards()));
  }, [pathname]);

  const isStudio = pathname === "/studio";
  const isHistory = pathname === "/history";

  return (
    <header className="sticky top-0 z-30 bg-[var(--paper-header)] backdrop-blur-md transition-colors duration-300">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-2 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="flex items-center gap-2 group shrink-0"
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
        </Link>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <ThemeToggle />

          <Link
            href="/daily"
            title="Daily challenge"
            aria-label="Daily challenge"
            className="inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
          >
            <CalendarDays className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/studio"
            title="Video Studio"
            aria-label="Video Studio"
            className={clsx(
              "inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] transition-colors",
              isStudio
                ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)] border-[var(--ink-primary)]"
                : "border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
            )}
          >
            <Video className="h-3.5 w-3.5" />
          </Link>

          <Link
            href="/history"
            title={`${streak} ${streak === 1 ? "day" : "days"} streak · History`}
            aria-label="History and streak"
            className={clsx(
              "inline-flex h-8 items-center gap-1 rounded-full border-[1.5px] px-2.5 text-xs font-bold transition-colors",
              isHistory
                ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)] border-[var(--ink-primary)]"
                : "border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
            )}
          >
            <Flame
              className={clsx(
                "h-3.5 w-3.5",
                streak > 0 ? "text-[#D95D39] fill-[#D95D39]" : isHistory ? "text-[var(--paper-canvas)]/70" : "text-[var(--ink-muted)]"
              )}
            />
            <span className="font-mono-num">{streak}</span>
            <History
              className={clsx(
                "h-3.5 w-3.5 ml-0.5 hidden sm:inline",
                isHistory ? "text-[var(--paper-canvas)]" : "text-[var(--ink-body)]"
              )}
            />
          </Link>
        </div>
      </div>
    </header>
  );
}
