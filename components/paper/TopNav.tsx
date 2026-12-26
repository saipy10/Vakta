"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, History, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import { calculateStreakDays, loadScorecards } from "@/lib/storage";
import { ThemeToggle } from "@/components/theme/ThemeToggle";
import { SteppedProgress } from "./SteppedProgress";

interface TopNavProps {
  step?: 1 | 2 | 3 | 4;
  showSteps?: boolean;
}

export function TopNav({ step = 1, showSteps = true }: TopNavProps) {
  const pathname = usePathname();
  const [streak, setStreak] = useState<number>(0);

  useEffect(() => {
    setStreak(calculateStreakDays(loadScorecards()));
  }, [pathname]);

  return (
    <header className="sticky top-0 z-30 border-b-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-header)] backdrop-blur-sm transition-colors duration-300">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
          <img
            src="/logo.svg"
            alt="Vakta"
            width={36}
            height={36}
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-[23%] shadow-[2px_2px_0px_var(--shadow-hard)] transition-transform group-hover:-translate-y-0.5"
          />
          <div>
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[var(--ink-primary)]">
              Vakta
            </span>
            <span className="hidden md:inline-block ml-2 text-xs font-medium text-[var(--ink-body)]">
              Speak daily, improve daily
            </span>
          </div>
        </Link>

        {showSteps && (
          <div className="hidden md:block">
            <SteppedProgress currentStep={step} />
          </div>
        )}

        <nav className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <ThemeToggle />
          <Link
            href="/history"
            title={`${streak} ${streak === 1 ? "day" : "days"} speaking streak`}
            aria-label={`${streak} ${streak === 1 ? "day" : "days"} speaking streak`}
            className={clsx(
              "inline-flex items-center gap-1 rounded-lg border-[1.5px] border-[var(--ink-outline)] px-2 sm:px-2.5 py-1.5 text-xs sm:text-sm font-bold whitespace-nowrap transition-colors",
              streak > 0
                ? "bg-[#FDF0EB] dark:bg-[#D95D39]/20 text-[#B84323] dark:text-[#F29479] hover:bg-[#F9DDD2] dark:hover:bg-[#D95D39]/30"
                : "bg-[var(--paper-card)] text-[var(--ink-body)] hover:bg-[var(--paper-kraft)]"
            )}
          >
            <Flame
              className={clsx(
                "h-3.5 w-3.5 shrink-0",
                streak > 0 ? "text-[#D95D39] fill-[#D95D39]" : "text-[var(--ink-muted)]"
              )}
            />
            <span className="font-mono-num">{streak}</span>
          </Link>
          <Link
            href="/topics"
            className={clsx(
              "inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border-[1.5px] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors",
              pathname === "/topics"
                ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)] border-[var(--ink-primary)]"
                : "bg-[var(--paper-card)] text-[var(--ink-primary)] border-[var(--ink-outline)] hover:bg-[var(--paper-kraft)]"
            )}
          >
            <Sparkles className="h-3.5 w-3.5 shrink-0" />
            <span>Practice</span>
          </Link>
          <Link
            href="/history"
            className={clsx(
              "inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border-[1.5px] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors",
              pathname === "/history"
                ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)] border-[var(--ink-primary)]"
                : "bg-[var(--paper-card)] text-[var(--ink-primary)] border-[var(--ink-outline)] hover:bg-[var(--paper-kraft)]"
            )}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span>History</span>
          </Link>
        </nav>
      </div>

      {showSteps && (
        <div className="md:hidden border-t border-dashed border-[var(--border-warm)] px-3 py-2 flex justify-center overflow-x-auto no-scrollbar">
          <SteppedProgress currentStep={step} />
        </div>
      )}
    </header>
  );
}
