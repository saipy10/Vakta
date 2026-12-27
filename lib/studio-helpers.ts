import type { StudioScriptLine, WordTimestampCue } from "./types";

const KEYTERM_STOPWORDS = new Set([
  "about", "above", "after", "again", "against", "because", "before", "being",
  "between", "could", "during", "explain", "first", "having", "important",
  "including", "instead", "known", "makes", "matters", "might", "other",
  "people", "point", "points", "rather", "second", "should", "simple",
  "speaker", "speaking", "structure", "system", "their", "there", "these",
  "thing", "things", "think", "those", "three", "through", "today", "topic",
  "using", "where", "which", "while", "without", "would", "minutes", "minute",
  "clear", "clearly", "crisp", "example", "analogy", "opening", "closing",
]);

/**
 * Extracts up to `maxTerms` high-signal technical/domain phrases for Saaras v4
 * `keyterms` biasing so names, acronyms, and jargon transcribe accurately.
 */
export function extractKeyterms(
  sources: (string | undefined | null)[],
  maxTerms = 24
): string[] {
  const seen = new Set<string>();
  const terms: string[] = [];

  const add = (candidate: string) => {
    const cleaned = candidate
      .trim()
      .replace(/^[^a-zA-Z0-9\u0900-\u0DFF]+|[^a-zA-Z0-9\u0900-\u0DFF+\-#.]+$/g, "")
      .trim();
    if (cleaned.length < 2 || cleaned.length > 60) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key) || KEYTERM_STOPWORDS.has(key)) return;
    seen.add(key);
    terms.push(cleaned);
  };

  for (const src of sources) {
    if (!src) continue;
    const techMatches = src.match(
      /\b(?:[A-Z]{2,}[a-z0-9]*|[A-Z][a-z]+[A-Z][A-Za-z0-9]*|[a-zA-Z]+\d+[a-zA-Z0-9]*)\b/g
    );
    if (techMatches) {
      for (const m of techMatches) {
        add(m);
        if (terms.length >= maxTerms) return terms;
      }
    }
    const words = src.split(/[,:;()[\]/|–—]+/);
    for (const seg of words) {
      const cleanedSeg = seg.trim();
      const segWords = cleanedSeg.split(/\s+/).filter(Boolean);
      if (segWords.length >= 1 && segWords.length <= 2) {
        add(cleanedSeg);
      } else {
        for (const w of segWords) {
          if (w.length >= 6 || /^[A-Z]/.test(w)) {
            add(w);
          }
          if (terms.length >= maxTerms) return terms;
        }
      }
      if (terms.length >= maxTerms) return terms;
    }
  }

  return terms.slice(0, maxTerms);
}

function formatSrtTime(sec: number): string {
  const safe = Math.max(0, sec);
  const h = Math.floor(safe / 3600);
  const m = Math.floor((safe % 3600) / 60);
  const s = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")},${String(ms % 1000).padStart(3, "0")}`;
}

/**
 * Generates an SRT subtitle file from real Saaras v4 word timestamps (or falls
 * back to evenly spaced transcript chunks when timestamps are absent).
 */
export function buildSrtFromWords(
  words: WordTimestampCue[] | undefined,
  fallbackTranscript: string,
  durationSeconds = 30
): string {
  const timed = (words || []).filter((w) => w.text && w.text.trim());
  const cues: { start: number; end: number; text: string }[] = [];

  if (timed.some((w) => typeof w.start === "number" && typeof w.end === "number")) {
    const CHUNK = 8;
    let cursor = 0;
    let lastEnd = 0;
    while (cursor < timed.length) {
      const slice = timed.slice(cursor, cursor + CHUNK);
      const firstTimed = slice.find((w) => typeof w.start === "number");
      const lastTimed = [...slice].reverse().find((w) => typeof w.end === "number");
      const start = firstTimed?.start ?? lastEnd;
      const end = Math.max(start + 0.6, lastTimed?.end ?? start + slice.length * 0.4);
      cues.push({
        start,
        end,
        text: slice.map((w) => w.text.trim()).join(" "),
      });
      lastEnd = end;
      cursor += CHUNK;
    }
  } else {
    const allWords = fallbackTranscript.trim().split(/\s+/).filter(Boolean);
    if (allWords.length === 0) return "";
    const CHUNK = 9;
    const totalChunks = Math.ceil(allWords.length / CHUNK);
    const dur = Math.max(2, durationSeconds);
    const perChunk = dur / totalChunks;
    for (let i = 0; i < totalChunks; i++) {
      cues.push({
        start: i * perChunk,
        end: Math.min(dur, (i + 1) * perChunk),
        text: allWords.slice(i * CHUNK, (i + 1) * CHUNK).join(" "),
      });
    }
  }

  return cues
    .map(
      (cue, idx) =>
        `${idx + 1}\n${formatSrtTime(cue.start)} --> ${formatSrtTime(cue.end)}\n${cue.text}`
    )
    .join("\n\n");
}

/**
 * Splits a transcript (and optional Saaras v4 word timestamps) into granular
 * editable lines for the Content Studio Line-by-Line Editor.
 */
export function splitTranscriptIntoLines(
  transcript: string,
  words?: WordTimestampCue[]
): StudioScriptLine[] {
  const clean = transcript.trim();
  if (!clean) return [];

  const rawSentences = clean
    .split(/(?<=[.?!।])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const sentences = rawSentences.length > 0 ? rawSentences : [clean];
  const timedWords = (words || []).filter((w) => w.text?.trim());
  let wordCursor = 0;

  return sentences.slice(0, 24).map((text, idx) => {
    const count = text.split(/\s+/).filter(Boolean).length;
    let startSec: number | null = null;
    let endSec: number | null = null;
    if (timedWords.length > 0 && wordCursor < timedWords.length) {
      const slice = timedWords.slice(wordCursor, wordCursor + count);
      startSec = slice.find((w) => typeof w.start === "number")?.start ?? null;
      endSec =
        [...slice].reverse().find((w) => typeof w.end === "number")?.end ?? null;
      wordCursor += count;
    }
    return {
      id: `line-${idx + 1}`,
      text,
      estimatedSeconds: Math.max(2, Math.round((count / 135) * 60)),
      startSec,
      endSec,
    };
  });
}
