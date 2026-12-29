import test from "node:test";
import assert from "node:assert/strict";
import { chooseFocus, dailyPrompt, habitSnapshot, habitStreak, localDay, previousDay } from "../lib/habit.ts";

const take = (day, score, id = day) => ({
  id, day, createdAt: day + "T12:00:00Z", prompt: "Prompt", focus: "hook",
  scores: { overallReadiness: score, pointFraming: score, grammarAndClarity: score, voiceModulation: score, topicsCovered: score },
});

test("local calendar arithmetic handles month and year boundaries", () => {
  assert.equal(localDay(new Date(2026, 0, 2, 23, 30)), "2026-01-02");
  assert.equal(previousDay("2026-01-01"), "2025-12-31");
  assert.equal(previousDay("2024-03-01"), "2024-02-29");
});

test("streak counts distinct days and allows yesterday", () => {
  const takes = [take("2026-01-02", 60), take("2026-01-02", 70, "retry"), take("2026-01-01", 55)];
  assert.equal(habitStreak(takes, "2026-01-03"), 2);
  assert.equal(habitStreak(takes, "2026-01-04"), 0);
  assert.equal(habitStreak(takes, "2026-01-02"), 2);
});

test("snapshot compares first and latest attempts", () => {
  assert.deepEqual(habitSnapshot([]), { days: 0, firstScore: null, latestScore: null, change: null });
  assert.deepEqual(habitSnapshot([take("2026-01-02", 75), take("2026-01-01", 60)]),
    { days: 2, firstScore: 60, latestScore: 75, change: 15 });
});

test("daily prompt is stable and rotates", () => {
  assert.equal(dailyPrompt("2026-01-01"), dailyPrompt("2026-01-01"));
  assert.notEqual(dailyPrompt("2026-01-01"), dailyPrompt("2026-01-02"));
});

test("focus uses weakest prior dimension and skips demos and silence", () => {
  const card = { transcript: "A real response", scores: { pointFraming: 70, grammarAndClarity: 40, voiceModulation: 80 } };
  assert.equal(chooseFocus([]), "hook");
  assert.equal(chooseFocus([{ ...card, isDemo: true }, { ...card, transcript: "No clear speech was detected in the recording." }, card]), "clarity");
  assert.equal(chooseFocus([{ ...card, hookAnalysis: { type: "none" } }]), "hook");
});
