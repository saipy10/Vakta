"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame } from "lucide-react";
import { habitStreak, localDay } from "@/lib/habit";
import { loadHabitTakes } from "@/lib/habit-storage";

export function DailyHabitCard() {
  const [summary, setSummary] = useState<{ streak: number; done: boolean } | null>(null);
  useEffect(() => {
    const refresh = () => {
      const day = localDay(new Date());
      const takes = loadHabitTakes();
      setSummary({ streak: habitStreak(takes, day), done: takes.some((take) => take.day === day) });
    };
    refresh();
    const timer = window.setInterval(refresh, 30000);
    window.addEventListener("storage", refresh);
    window.addEventListener("vakta-habit-change", refresh);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("vakta-habit-change", refresh);
    };
  }, []);

  return (
    <Link href="/daily" className="paper-btn w-full rounded-2xl bg-[var(--paper-card)] p-4 flex items-center gap-3 text-[var(--ink-primary)]">
      <span className="rounded-xl bg-[#D95D39] p-2.5 text-white"><Flame className="h-5 w-5" /></span>
      <span className="flex-1">
        <span className="block font-display font-bold">Daily speaking challenge</span>
        <span className="block text-xs text-[var(--ink-body)]">
          {summary?.done ? "Completed today · Practice again" : "One prompt · 60 seconds"}
          {summary && summary.streak > 0 ? ` · ${summary.streak} day streak` : ""}
        </span>
      </span>
      <ArrowRight className="h-4 w-4" />
    </Link>
  );
}
