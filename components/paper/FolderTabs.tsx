"use client";

import React from "react";
import { clsx } from "clsx";
import { DomainId, DomainInfo } from "@/lib/types";

interface FolderTabsProps {
  domains: DomainInfo[];
  selected: DomainId;
  onSelect: (id: DomainId) => void;
}

export function FolderTabs({ domains, selected, onSelect }: FolderTabsProps) {
  return (
    <div className="flex flex-wrap gap-2" role="tablist" aria-label="Speaking domains">
      {domains.map((d) => {
        const isActive = d.id === selected;
        return (
          <button
            key={d.id}
            type="button"
            role="tab"
            aria-selected={isActive}
            onClick={() => onSelect(d.id)}
            className={clsx(
              "relative rounded-t-xl border-[1.5px] border-b-0 px-3.5 py-2 text-xs sm:text-sm font-semibold transition-all cursor-pointer",
              isActive
                ? "bg-[#FFFFFF] text-[#1E1B18] border-[#1E1B18] -mb-[1.5px] pb-2.5 z-10 shadow-[2px_-2px_0px_#E2D7C5]"
                : "bg-[#F1E9DC] text-[#575049] border-[#D8CBB8] hover:bg-[#EAE0D0] hover:text-[#1E1B18]"
            )}
          >
            <span className="inline-flex items-center gap-2">
              <span
                className="h-2.5 w-2.5 rounded-full border border-[#1E1B18]/40"
                style={{ backgroundColor: d.accentColor }}
              />
              {d.shortLabel}
            </span>
          </button>
        );
      })}
    </div>
  );
}
