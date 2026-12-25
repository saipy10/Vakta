"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { History, Sparkles } from "lucide-react";
import { clsx } from "clsx";
import { SteppedProgress } from "./SteppedProgress";

interface TopNavProps {
  step?: 1 | 2 | 3 | 4;
  showSteps?: boolean;
}

export function TopNav({ step = 1, showSteps = true }: TopNavProps) {
  const pathname = usePathname();

  return (
    <header className="sticky top-0 z-30 border-b-[1.5px] border-[#1E1B18] bg-[#FAF6F0]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4 px-3 py-2.5 sm:px-6 sm:py-3">
        <Link href="/" className="flex items-center gap-2 sm:gap-2.5 group shrink-0">
          <img
            src="/logo.svg"
            alt="Vakta"
            width={36}
            height={36}
            className="h-8 w-8 sm:h-9 sm:w-9 rounded-[23%] shadow-[2px_2px_0px_#1E1B18] transition-transform group-hover:-translate-y-0.5"
          />
          <div>
            <span className="font-display text-lg sm:text-xl font-bold tracking-tight text-[#1E1B18]">
              Vakta
            </span>
            <span className="hidden md:inline-block ml-2 text-xs font-medium text-[#575049]">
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
          <Link
            href="/topics"
            className={clsx(
              "inline-flex items-center gap-1 sm:gap-1.5 rounded-lg border-[1.5px] px-2.5 sm:px-3 py-1.5 text-xs sm:text-sm font-semibold whitespace-nowrap transition-colors",
              pathname === "/topics"
                ? "bg-[#1E1B18] text-[#FAF6F0] border-[#1E1B18]"
                : "bg-[#FFFFFF] text-[#1E1B18] border-[#1E1B18] hover:bg-[#F1E9DC]"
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
                ? "bg-[#1E1B18] text-[#FAF6F0] border-[#1E1B18]"
                : "bg-[#FFFFFF] text-[#1E1B18] border-[#1E1B18] hover:bg-[#F1E9DC]"
            )}
          >
            <History className="h-3.5 w-3.5 shrink-0" />
            <span>History</span>
          </Link>
        </nav>
      </div>

      {showSteps && (
        <div className="md:hidden border-t border-dashed border-[#D8CBB8] px-3 py-2 flex justify-center overflow-x-auto no-scrollbar">
          <SteppedProgress currentStep={step} />
        </div>
      )}
    </header>
  );
}
