"use client";

import React from "react";
import { clsx } from "clsx";
import { DomainId, RecordingTemplateId } from "@/lib/types";
import {
  Sparkles,
  ScanFace,
  Activity,
  Smartphone,
  Cpu,
  Terminal,
  TrendingUp,
  Landmark,
  Rocket,
  Layers,
  Award,
  Quote,
  Atom,
  Orbit,
  Clapperboard,
  Frame,
  Film,
  Palette,
  Video,
  Stamp,
} from "lucide-react";

export interface FilterOption {
  id: RecordingTemplateId;
  name: string;
  shortName: string;
  icon: React.ComponentType<{ className?: string }>;
  accent?: string;
}

const UNIVERSAL_FILTERS: FilterOption[] = [
  {
    id: "pip",
    name: "Snap Story",
    shortName: "Story",
    icon: Sparkles,
  },
  {
    id: "cue-card",
    name: "Viewfinder Guide",
    shortName: "Guide",
    icon: ScanFace,
  },
  {
    id: "split",
    name: "Neon Pulse",
    shortName: "Neon",
    icon: Activity,
  },
  {
    id: "cinema-letterbox",
    name: "Cinema Frame",
    shortName: "Cinema",
    icon: Film,
  },
  {
    id: "gradient-aura",
    name: "Aura Glow",
    shortName: "Aura",
    icon: Palette,
  },
  {
    id: "retro-camcorder",
    name: "Camcorder HUD",
    shortName: "Cam",
    icon: Video,
  },
  {
    id: "kraft-paper",
    name: "Papercut Mat",
    shortName: "Paper",
    icon: Stamp,
  },
  {
    id: "custom-polaroid",
    name: "Snap Polaroid",
    shortName: "Polaroid",
    icon: Frame,
  },
  {
    id: "minimal",
    name: "Clean Snap",
    shortName: "Clean",
    icon: Smartphone,
  },
];

const CATEGORY_FILTERS: Record<DomainId, FilterOption[]> = {
  tech: [
    {
      id: "tech-blueprint",
      name: "Blueprint Grid",
      shortName: "Blueprint",
      icon: Cpu,
      accent: "#3D5A80",
    },
    {
      id: "tech-terminal",
      name: "Code Frame",
      shortName: "Code",
      icon: Terminal,
      accent: "#3D5A80",
    },
  ],
  finance: [
    {
      id: "finance-ticker",
      name: "Market Ticker",
      shortName: "Ticker",
      icon: TrendingUp,
      accent: "#3A7D5C",
    },
    {
      id: "finance-ledger",
      name: "Vault Ledger",
      shortName: "Ledger",
      icon: Landmark,
      accent: "#3A7D5C",
    },
  ],
  product: [
    {
      id: "product-launch",
      name: "Launch Stage",
      shortName: "Launch",
      icon: Rocket,
      accent: "#D95D39",
    },
    {
      id: "product-wireframe",
      name: "UI Wireframe",
      shortName: "Wireframe",
      icon: Layers,
      accent: "#D95D39",
    },
  ],
  leadership: [
    {
      id: "leadership-spotlight",
      name: "Stage Spotlight",
      shortName: "Stage",
      icon: Award,
      accent: "#E09F3E",
    },
    {
      id: "leadership-editorial",
      name: "Keynote Frame",
      shortName: "Keynote",
      icon: Quote,
      accent: "#E09F3E",
    },
  ],
  science: [
    {
      id: "science-lab",
      name: "Lab Scope",
      shortName: "Scope",
      icon: Atom,
      accent: "#3D5A80",
    },
    {
      id: "science-orbit",
      name: "Orbital Ring",
      shortName: "Orbit",
      icon: Orbit,
      accent: "#3D5A80",
    },
  ],
  custom: [
    {
      id: "custom-studio",
      name: "Creator Pro",
      shortName: "Creator",
      icon: Clapperboard,
      accent: "#1E1B18",
    },
    {
      id: "custom-polaroid",
      name: "Snap Polaroid",
      shortName: "Polaroid",
      icon: Frame,
      accent: "#1E1B18",
    },
  ],
};

export function getFiltersForDomain(domain: DomainId): FilterOption[] {
  const combined = [...(CATEGORY_FILTERS[domain] || []), ...UNIVERSAL_FILTERS];
  const seen = new Set<RecordingTemplateId>();
  return combined.filter((item) => {
    if (seen.has(item.id)) return false;
    seen.add(item.id);
    return true;
  });
}

interface TemplateSelectorProps {
  domain: DomainId;
  selected: RecordingTemplateId;
  onSelect: (id: RecordingTemplateId) => void;
  disabled?: boolean;
}

export function TemplateSelector({
  domain,
  selected,
  onSelect,
  disabled,
}: TemplateSelectorProps) {
  const filters = getFiltersForDomain(domain);
  const activeFilter = filters.find((f) => f.id === selected) ?? filters[0];

  return (
    <div className="flex flex-col items-center gap-2 w-full">
      {activeFilter && (
        <span className="rounded-full bg-[#1E1B18]/75 px-3 py-0.5 text-[11px] font-bold tracking-wide text-white backdrop-blur-md border border-white/20">
          {activeFilter.name}
        </span>
      )}

      <div
        role="radiogroup"
        aria-label="Video Outline Filters"
        className="flex items-center justify-start gap-2.5 sm:gap-3 w-full max-w-full overflow-x-auto snap-x no-scrollbar py-1 px-2"
      >
        {filters.map((f) => {
          const Icon = f.icon;
          const active = selected === f.id;
          return (
            <button
              key={f.id}
              type="button"
              role="radio"
              aria-checked={active}
              aria-label={f.name}
              title={f.name}
              disabled={disabled}
              onClick={() => onSelect(f.id)}
              className={clsx(
                "group shrink-0 flex flex-col items-center gap-1 rounded-xl p-0.5 transition-transform cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/80",
                disabled && "opacity-50 cursor-not-allowed"
              )}
            >
              <span
                style={
                  active && f.accent
                    ? { backgroundColor: f.accent }
                    : undefined
                }
                className={clsx(
                  "flex items-center justify-center rounded-full transition-all duration-150",
                  active
                    ? "h-12 w-12 border-[2.5px] border-white bg-[#D95D39] text-white shadow-[0_0_0_2px_rgba(255,255,255,0.35),0_4px_14px_rgba(0,0,0,0.45)] scale-105"
                    : "h-10 w-10 border-[1.5px] border-white/60 bg-[#1E1B18]/65 text-white/90 backdrop-blur-md hover:border-white hover:scale-105"
                )}
              >
                <Icon className={active ? "h-5 w-5" : "h-4 w-4"} />
              </span>
              <span
                className={clsx(
                  "text-[10px] font-bold tracking-wide drop-shadow-[0_1px_2px_rgba(0,0,0,0.9)]",
                  active ? "text-white" : "text-white/75"
                )}
              >
                {f.shortName}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
