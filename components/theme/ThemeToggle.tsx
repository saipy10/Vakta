"use client";

import React, { useEffect, useState } from "react";
import { Moon, Sun } from "lucide-react";
import { clsx } from "clsx";

export type ThemeMode = "light" | "dark";

const THEME_STORAGE_KEY = "vakta_theme";

export function applyTheme(theme: ThemeMode) {
  if (typeof document === "undefined") return;
  const root = document.documentElement;
  root.setAttribute("data-theme", theme);
  if (theme === "dark") {
    root.classList.add("dark");
  } else {
    root.classList.remove("dark");
  }
}

export function ThemeToggle({ className }: { className?: string }) {
  const [theme, setTheme] = useState<ThemeMode>("light");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const current =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    setTheme(current);
    setMounted(true);
  }, []);

  const handleToggle = () => {
    const next: ThemeMode = theme === "dark" ? "light" : "dark";
    setTheme(next);
    applyTheme(next);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  };

  const isDark = mounted ? theme === "dark" : false;

  return (
    <button
      type="button"
      onClick={handleToggle}
      title={isDark ? "Switch to light theme" : "Switch to dark theme"}
      aria-label={isDark ? "Switch to light theme" : "Switch to dark theme"}
      className={clsx(
        "inline-flex h-8 w-8 items-center justify-center rounded-full border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] transition-all cursor-pointer active:scale-95",
        className
      )}
    >
      {isDark ? (
        <Sun className="h-3.5 w-3.5 text-[#E09F3E]" />
      ) : (
        <Moon className="h-3.5 w-3.5" />
      )}
    </button>
  );
}
