import type { HabitTake, Focus } from "./habit";
import type { AnalysisScorecard } from "./types";

const KEY = "vakta_daily_habit_v1";
const PLAN_KEY = "vakta_daily_plan_v1";

export function loadHabitTakes(): HabitTake[] {
  if (typeof window === "undefined") return [];
  try {
    const value: unknown = JSON.parse(localStorage.getItem(KEY) || "[]");
    return Array.isArray(value) ? value as HabitTake[] : [];
  } catch { return []; }
}

export function saveHabitTake(card: AnalysisScorecard, day: string, prompt: string, focus: Focus) {
  const takes = loadHabitTakes().filter((take) => take.id !== card.id);
  takes.push({ id: card.id, day, createdAt: card.createdAt, prompt, focus, scores: card.scores });
  localStorage.setItem(KEY, JSON.stringify(takes));
  window.dispatchEvent(new Event("vakta-habit-change"));
}

export function loadDailyFocus(day: string, fallback: Focus): Focus {
  if (typeof window === "undefined") return fallback;
  try {
    const plan = JSON.parse(localStorage.getItem(PLAN_KEY) || "null");
    if (plan?.day === day && ["hook", "structure", "clarity", "delivery"].includes(plan.focus)) return plan.focus;
    localStorage.setItem(PLAN_KEY, JSON.stringify({ day, focus: fallback }));
  } catch { /* Storage may be unavailable. */ }
  return fallback;
}
