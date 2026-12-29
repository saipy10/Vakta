"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { ArrowRight, Flame, Mic, Square, Target } from "lucide-react";
import { TopNav } from "@/components/paper/TopNav";
import { PaperCard } from "@/components/paper/PaperCard";
import { LiveAcousticTracker } from "@/lib/audio-metrics";
import { chooseFocus, dailyPrompt, FOCUS_GUIDES, FOCUS_LABELS, habitSnapshot, habitStreak, localDay, type Focus } from "@/lib/habit";
import { loadDailyFocus, loadHabitTakes, saveHabitTake } from "@/lib/habit-storage";
import { loadPrefs, loadScorecards, saveScorecard } from "@/lib/storage";
import { DEFAULT_SPEECH_LANGUAGE } from "@/lib/languages";
import type { AnalysisScorecard } from "@/lib/types";
import type { CharacterFeedbackResponse } from "@/app/api/character-feedback/route";

export default function DailyPage() {
  const [day, setDay] = useState("");
  const [focus, setFocus] = useState<Focus>("hook");
  const [takes, setTakes] = useState<ReturnType<typeof loadHabitTakes>>([]);
  const [status, setStatus] = useState<"idle" | "recording" | "analyzing" | "done">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState("");
  const [result, setResult] = useState<AnalysisScorecard | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const stream = useRef<MediaStream | null>(null);
  const tracker = useRef<LiveAcousticTracker | null>(null);
  const timer = useRef<number | null>(null);
  const mounted = useRef(true);
  const busy = useRef(false);
  const dayRef = useRef("");

  useEffect(() => {
    mounted.current = true;
    const refresh = () => {
      const today = localDay(new Date());
      if (!busy.current && dayRef.current !== today) {
        dayRef.current = today;
        setDay(today);
        setFocus(loadDailyFocus(today, chooseFocus(loadScorecards())));
      }
      setTakes(loadHabitTakes());
    };
    refresh();
    const clock = window.setInterval(refresh, 30000);
    window.addEventListener("storage", refresh);
    window.addEventListener("vakta-habit-change", refresh);
    return () => {
      mounted.current = false;
      window.clearInterval(clock);
      window.removeEventListener("storage", refresh);
      window.removeEventListener("vakta-habit-change", refresh);
      if (timer.current !== null) window.clearInterval(timer.current);
      if (recorder.current) {
        recorder.current.onstop = null;
        if (recorder.current.state !== "inactive") recorder.current.stop();
      }
      tracker.current?.stop();
      stream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);

  async function start() {
    if (busy.current || !day) return;
    busy.current = true;
    setError("");
    setResult(null);
    try {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === "undefined") {
        throw new Error("Recording requires a supported browser and a secure connection.");
      }
      const input = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (!mounted.current) { input.getTracks().forEach((t) => t.stop()); return; }
      stream.current = input;
      const live = new LiveAcousticTracker();
      tracker.current = live;
      live.start(input);
      const media = new MediaRecorder(input);
      recorder.current = media;
      const chunks: Blob[] = [];
      const challengeDay = day;
      const challengeFocus = focus;
      media.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
      media.onerror = () => {
        if (mounted.current) setError("Recording failed. Please try again.");
      };
      media.onstop = async () => {
        if (timer.current !== null) window.clearInterval(timer.current);
        timer.current = null;
        const acoustic = live.stop();
        tracker.current = null;
        input.getTracks().forEach((t) => t.stop());
        stream.current = null;
        recorder.current = null;
        if (!mounted.current) return;
        if (!chunks.length) {
          busy.current = false;
          setStatus("idle");
          setError("No audio was captured. Please try again.");
          return;
        }
        setStatus("analyzing");
        try {
          const mime = media.mimeType || "audio/webm";
          const extension = mime.includes("mp4") ? "m4a" : mime.includes("ogg") ? "ogg" : "webm";
          const form = new FormData();
          form.append("audio", new Blob(chunks, { type: mime }), `daily.${extension}`);
          form.append("characterId", loadPrefs().selectedCharacterId || "kabir");
          form.append("domain", "custom");
          form.append("audience", "General Public");
          form.append("topicTitle", dailyPrompt(challengeDay));
          form.append("languageCode", loadPrefs().preferredLanguage || DEFAULT_SPEECH_LANGUAGE);
          form.append("practiceMode", "daily");
          form.append("focus", FOCUS_GUIDES[challengeFocus]);
          form.append("acoustic", JSON.stringify(acoustic));
          const response = await fetch("/api/character-feedback", { method: "POST", body: form });
          const data = await response.json() as CharacterFeedbackResponse & { error?: string };
          if (!response.ok || !data.scorecard) throw new Error(data.error || "Analysis failed.");
          if (!data.hasClearSpeech) throw new Error("No clear speech was detected. Check your microphone and try again.");
          if (!mounted.current) return;
          saveScorecard(data.scorecard);
          saveHabitTake(data.scorecard, challengeDay, dailyPrompt(challengeDay), challengeFocus);
          setResult(data.scorecard);
          setStatus("done");
        } catch (err) {
          if (mounted.current) {
            setError(err instanceof Error ? err.message : "Analysis failed. Please try again.");
            setStatus("idle");
          }
        } finally { busy.current = false; }
      };
      media.start();
      setSeconds(0);
      setStatus("recording");
      const started = Date.now();
      timer.current = window.setInterval(() => {
        const elapsed = Math.floor((Date.now() - started) / 1000);
        setSeconds(Math.min(60, elapsed));
        if (elapsed >= 60 && media.state === "recording") media.stop();
      }, 250);
    } catch (err) {
      tracker.current?.stop();
      tracker.current = null;
      stream.current?.getTracks().forEach((t) => t.stop());
      stream.current = null;
      busy.current = false;
      setStatus("idle");
      setError(err instanceof Error && err.message.includes("supported browser") ? err.message : "Could not access the microphone. Check your browser permissions.");
    }
  }

  const streak = day ? habitStreak(takes, day) : 0;
  const snapshot = habitSnapshot(takes);
  const completed = takes.some((take) => take.day === day);

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />
      <main className="mx-auto w-full max-w-3xl px-4 py-8 space-y-5">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-[var(--ink-muted)]">Daily practice {day && `· ${day}`}</p>
          <h1 className="font-display text-3xl font-bold text-[var(--ink-primary)]">Your daily challenge</h1>
        </div>
        {day && <PaperCard variant="kraft" className="space-y-4">
          <div className="flex items-center gap-2 font-bold text-[var(--ink-primary)]"><Flame className="h-5 w-5 text-[#D95D39]" /> {streak} day streak</div>
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">{dailyPrompt(day)}</h2>
          <p className="text-sm text-[var(--ink-body)]">Speak for up to 60 seconds. Your prompt stays the same for today.</p>
          <div className="rounded-xl bg-[var(--paper-card)] p-3 text-sm text-[var(--ink-body)]">
            <p className="flex items-center gap-2 font-bold text-[var(--ink-primary)]"><Target className="h-4 w-4" /> Focus · {FOCUS_LABELS[focus]}</p>
            <p>{FOCUS_GUIDES[focus]}</p>
          </div>
          {status === "recording" ?
            <button className="paper-btn inline-flex items-center gap-2 rounded-full bg-[#D95D39] px-5 py-3 font-bold text-white" onClick={() => recorder.current?.stop()}><Square className="h-4 w-4" /> Stop · {seconds}s / 60s</button> :
            <button disabled={status === "analyzing"} className="paper-btn inline-flex items-center gap-2 rounded-full bg-[#D95D39] px-5 py-3 font-bold text-white disabled:opacity-60" onClick={start}><Mic className="h-4 w-4" /> {status === "analyzing" ? "Analyzing…" : completed ? "Practice again" : "Start recording"}</button>}
          {completed && <p className="text-sm font-bold text-[#3A7D5C]">Today’s challenge completed.</p>}
          {error && <p role="alert" className="text-sm text-[#D95D39]">{error}</p>}
        </PaperCard>}
        {result && <PaperCard className="space-y-2">
          <h2 className="font-display text-xl font-bold">Today’s feedback</h2>
          <p className="text-sm text-[var(--ink-body)]">{result.coachSummaryText}</p>
          <Link className="inline-flex items-center gap-1 font-bold text-[#D95D39]" href={`/report/${result.id}`}>View full report <ArrowRight className="h-4 w-4" /></Link>
        </PaperCard>}
        <PaperCard className="space-y-2">
          <h2 className="font-display text-xl font-bold text-[var(--ink-primary)]">Progress snapshot</h2>
          {snapshot.days ? <>
            <p className="text-sm text-[var(--ink-body)]">{snapshot.days} practice {snapshot.days === 1 ? "day" : "days"} · First score {snapshot.firstScore}/100 · Latest {snapshot.latestScore}/100</p>
            {takes.length > 1 && <p className="font-bold text-[var(--ink-primary)]">Change since first take · {(snapshot.change ?? 0) > 0 ? "+" : ""}{snapshot.change} points</p>}
          </> : <p className="text-sm text-[var(--ink-body)]">Complete your first challenge to start tracking progress.</p>}
          <Link href="/history" className="text-sm font-bold text-[#D95D39]">View speaking history</Link>
        </PaperCard>
      </main>
    </div>
  );
}
