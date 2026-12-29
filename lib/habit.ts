import type { AnalysisScorecard } from "./types";

export type Focus = "hook" | "structure" | "clarity" | "delivery";

export const FOCUS_GUIDES: Record<Focus, string> = {
  hook: "Start with a question, surprising observation, or clear claim.",
  structure: "State your point, give one example, then close with your takeaway.",
  clarity: "Use short sentences and replace filler words with a brief pause.",
  delivery: "Vary your pitch and pause briefly between ideas.",
};

export const FOCUS_LABELS: Record<Focus, string> = {
  hook: "Opening hook",
  structure: "Structure",
  clarity: "Clarity",
  delivery: "Voice modulation",
};

const PROMPTS = [
  "Explain a small change that would improve your workplace or classroom.",
  "Persuade a friend to try a tool or habit you find useful.",
  "Explain a complex idea using an everyday analogy.",
  "Describe a problem you solved and what you learned.",
  "Make a case for learning a new skill this year.",
  "Explain a recent decision and the trade-off behind it.",
  "Pitch an idea for making a community service more accessible.",
  "Describe a memorable experience and its main lesson.",
  "Explain why feedback matters and give a concrete example.",
  "Recommend a way to help a team work better together.",
  "Explain a technology to someone encountering it for the first time.",
  "Argue for one priority in a project with limited time.",
];

export function localDay(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

export function previousDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number);
  return localDay(new Date(year, month - 1, date - 1, 12));
}

export interface HabitTake {
  id: string;
  day: string;
  createdAt: string;
  prompt: string;
  scores: AnalysisScorecard["scores"];
  focus: Focus;
}

export function chooseFocus(cards: AnalysisScorecard[]): Focus {
  const latest = cards.find((card) => !card.isDemo && card.transcript?.trim() &&
    !card.transcript.startsWith("No clear speech was detected") &&
    !card.transcript.startsWith("No clear speech detected"));
  if (!latest) return "hook";
  if (latest.hookAnalysis?.type === "none" || latest.hookAnalysis?.wastedOpeningWords) return "hook";
  const scores: [Focus, number][] = [
    ["structure", latest.scores.pointFraming],
    ["clarity", latest.scores.grammarAndClarity],
    ["delivery", latest.scores.voiceModulation],
  ];
  return scores.reduce((lowest, item) => item[1] < lowest[1] ? item : lowest)[0];
}

export function dailyPrompt(day: string): string {
  const [y, m, d] = day.split("-").map(Number);
  const ordinal = Math.floor(Date.UTC(y, m - 1, d) / 86400000);
  return PROMPTS[((ordinal % PROMPTS.length) + PROMPTS.length) % PROMPTS.length];
}

export function habitStreak(takes: HabitTake[], today: string): number {
  const days = new Set(takes.map((take) => take.day));
  let cursor = days.has(today) ? today : previousDay(today);
  let count = 0;
  while (days.has(cursor)) {
    count++;
    cursor = previousDay(cursor);
  }
  return count;
}

export function habitSnapshot(takes: HabitTake[]) {
  const ordered = [...takes].sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  const first = ordered[0];
  const latest = ordered[ordered.length - 1];
  return {
    days: new Set(ordered.map((take) => take.day)).size,
    firstScore: first?.scores.overallReadiness ?? null,
    latestScore: latest?.scores.overallReadiness ?? null,
    change: first && latest ? latest.scores.overallReadiness - first.scores.overallReadiness : null,
  };
}
