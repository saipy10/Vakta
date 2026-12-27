import { AcousticMetrics, ToastmastersBand } from "./types";

export interface AcousticSample {
  rms: number;
  pitchHz: number;
  isSilent: boolean;
}

export class LiveAcousticTracker {
  private audioCtx: AudioContext | null = null;
  private analyser: AnalyserNode | null = null;
  private source: MediaStreamAudioSourceNode | null = null;
  private samples: AcousticSample[] = [];
  private timer: number | null = null;
  private startTime = 0;

  start(micStream: MediaStream, onSample?: (rms: number, pitchHz: number) => void) {
    this.stop();
    this.samples = [];
    this.startTime = performance.now();

    const AudioContextCtor =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext })
        .webkitAudioContext;
    this.audioCtx = new AudioContextCtor();
    this.analyser = this.audioCtx.createAnalyser();
    this.analyser.fftSize = 1024;

    this.source = this.audioCtx.createMediaStreamSource(micStream);
    this.source.connect(this.analyser);

    const buffer = new Float32Array(this.analyser.fftSize);

    this.timer = window.setInterval(() => {
      if (!this.analyser || !this.audioCtx) return;
      this.analyser.getFloatTimeDomainData(buffer);

      let sumSq = 0;
      for (let i = 0; i < buffer.length; i++) {
        sumSq += buffer[i] * buffer[i];
      }
      const rms = Math.sqrt(sumSq / buffer.length);
      const isSilent = rms < 0.014;
      const pitchHz = isSilent ? 0 : estimatePitch(buffer, this.audioCtx.sampleRate);

      this.samples.push({ rms, pitchHz, isSilent });
      onSample?.(rms, pitchHz);
    }, 100);
  }

  stop(): AcousticMetrics {
    if (this.timer !== null) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.source?.disconnect();
    this.analyser?.disconnect();
    if (this.audioCtx && this.audioCtx.state !== "closed") {
      this.audioCtx.close().catch(() => {});
    }
    this.source = null;
    this.analyser = null;
    this.audioCtx = null;

    const durationSeconds = Math.max(
      1,
      Math.round((performance.now() - this.startTime) / 1000)
    );
    return computeAcousticMetrics(this.samples, durationSeconds);
  }
}

function estimatePitch(buffer: Float32Array, sampleRate: number): number {
  const minLag = Math.floor(sampleRate / 350); // 350 Hz max
  const maxLag = Math.floor(sampleRate / 75); // 75 Hz min
  let bestLag = -1;
  let bestCorr = 0;

  for (let lag = minLag; lag <= maxLag && lag < buffer.length / 2; lag++) {
    let corr = 0;
    for (let i = 0; i < buffer.length / 2; i++) {
      corr += buffer[i] * buffer[i + lag];
    }
    if (corr > bestCorr) {
      bestCorr = corr;
      bestLag = lag;
    }
  }
  if (bestLag <= 0 || bestCorr < 0.01) return 0;
  return Math.round(sampleRate / bestLag);
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.min(
    sorted.length - 1,
    Math.max(0, Math.floor((p / 100) * (sorted.length - 1)))
  );
  return sorted[idx];
}

function hzToSemitones(hz: number): number {
  return 12 * Math.log2(hz / 55);
}

export function computeAcousticMetrics(
  samples: AcousticSample[],
  durationSeconds: number
): AcousticMetrics {
  if (samples.length === 0) {
    return {
      durationSeconds,
      wpm: 0,
      pauseRatio: 0,
      volumeVariance: 50,
      pitchModulation: 50,
      averageRms: 0,
      silenceCount: 0,
      pitchRangeSemitones: 0,
      pitchStdSemitones: 0,
      volumeRangeDb: 0,
      microPauseCount: 0,
      macroPauseCount: 0,
      awkwardPauseCount: 0,
      uptalkRatio: 0,
      paceSwingRatio: 0,
    };
  }

  const silentSamples = samples.filter((s) => s.isSilent).length;
  const pauseRatio = Number((silentSamples / samples.length).toFixed(2));

  // Bucket silence intervals (each sample = 100ms)
  let silenceCount = 0; // >= 0.4s
  let microPauseCount = 0; // 0.2s - 0.5s
  let macroPauseCount = 0; // 1.0s - 2.0s
  let awkwardPauseCount = 0; // > 2.5s

  let run = 0;
  const flushRun = (len: number) => {
    if (len >= 2 && len <= 5) microPauseCount++;
    if (len >= 4) silenceCount++;
    if (len >= 10 && len <= 20) macroPauseCount++;
    if (len >= 26) awkwardPauseCount++;
  };

  // Detect uptalk (rising terminal pitch before >= 0.4s pauses)
  let utteranceEndings = 0;
  let risingEndings = 0;

  for (let i = 0; i < samples.length; i++) {
    if (samples[i].isSilent) {
      run++;
      if (run === 4) {
        // Look at voiced pitch immediately preceding this pause
        const endIdx = i - 4;
        const recentPitches: number[] = [];
        for (let k = endIdx; k >= 0 && recentPitches.length < 8; k--) {
          const p = samples[k].pitchHz;
          if (!samples[k].isSilent && p >= 75 && p <= 350) {
            recentPitches.unshift(hzToSemitones(p));
          }
        }
        if (recentPitches.length >= 6) {
          utteranceEndings++;
          const early = recentPitches.slice(0, 3);
          const late = recentPitches.slice(-3);
          const earlyAvg = early.reduce((a, b) => a + b, 0) / early.length;
          const lateAvg = late.reduce((a, b) => a + b, 0) / late.length;
          if (lateAvg - earlyAvg >= 2.5) {
            risingEndings++;
          }
        }
      }
    } else {
      if (run > 0) flushRun(run);
      run = 0;
    }
  }
  if (run > 0 && run < samples.length) flushRun(run);

  const uptalkRatio =
    utteranceEndings > 0
      ? Number((risingEndings / utteranceEndings).toFixed(2))
      : 0;

  const voiced = samples.filter((s) => !s.isSilent);
  const avgRms =
    voiced.length > 0
      ? voiced.reduce((acc, s) => acc + s.rms, 0) / voiced.length
      : 0;

  const rmsStd =
    voiced.length > 1
      ? Math.sqrt(
          voiced.reduce((acc, s) => acc + Math.pow(s.rms - avgRms, 2), 0) /
            voiced.length
        )
      : 0;
  const volumeVariance = Math.min(
    100,
    Math.max(15, Math.round((rmsStd / (avgRms + 0.01)) * 110))
  );

  // Dynamic volume range in dB (p90 vs p10 of voiced RMS)
  let volumeRangeDb = 0;
  if (voiced.length >= 5) {
    const sortedRms = voiced.map((s) => s.rms).sort((a, b) => a - b);
    const p10 = Math.max(0.005, percentile(sortedRms, 10));
    const p90 = Math.max(p10, percentile(sortedRms, 90));
    volumeRangeDb = Math.min(30, Number((20 * Math.log10(p90 / p10)).toFixed(1)));
  }

  // Semitone-normalized pitch variation (fair across male/female vocal registers)
  const pitchSemitones = voiced
    .map((s) => s.pitchHz)
    .filter((p) => p >= 75 && p <= 350)
    .map(hzToSemitones);

  let pitchRangeSemitones = 0;
  let pitchStdSemitones = 0;
  let pitchModulation = 50;

  if (pitchSemitones.length > 1) {
    const avgSt =
      pitchSemitones.reduce((a, b) => a + b, 0) / pitchSemitones.length;
    pitchStdSemitones = Number(
      Math.sqrt(
        pitchSemitones.reduce((acc, p) => acc + Math.pow(p - avgSt, 2), 0) /
          pitchSemitones.length
      ).toFixed(1)
    );
    const sortedSt = [...pitchSemitones].sort((a, b) => a - b);
    // Use p95 - p5 to reject isolated octave-tracking spikes
    pitchRangeSemitones = Number(
      (percentile(sortedSt, 95) - percentile(sortedSt, 5)).toFixed(1)
    );
    // ~5.0 semitones std dev = expressive, dynamic speaking
    pitchModulation = Math.min(
      100,
      Math.max(15, Math.round((pitchStdSemitones / 5.0) * 100))
    );
  }

  // Windowed cadence / energy swing (2-second windows)
  const windowSize = 20;
  const windowSpeechRatios: number[] = [];
  for (let i = 0; i + windowSize <= samples.length; i += windowSize) {
    const slice = samples.slice(i, i + windowSize);
    const activeCount = slice.filter((s) => !s.isSilent).length;
    windowSpeechRatios.push(activeCount / windowSize);
  }
  let paceSwingRatio = 0;
  if (windowSpeechRatios.length >= 2) {
    const meanRatio =
      windowSpeechRatios.reduce((a, b) => a + b, 0) / windowSpeechRatios.length;
    const stdRatio = Math.sqrt(
      windowSpeechRatios.reduce((a, b) => a + Math.pow(b - meanRatio, 2), 0) /
        windowSpeechRatios.length
    );
    paceSwingRatio = Math.min(100, Math.round((stdRatio / 0.25) * 100));
  }

  // Rough initial WPM estimate; refined on server once transcript word count is known
  const estimatedWpm = Math.round((1 - pauseRatio) * 145);

  return {
    durationSeconds,
    wpm: estimatedWpm,
    pauseRatio,
    volumeVariance,
    pitchModulation,
    averageRms: Number(avgRms.toFixed(3)),
    silenceCount,
    pitchRangeSemitones,
    pitchStdSemitones,
    volumeRangeDb,
    microPauseCount,
    macroPauseCount,
    awkwardPauseCount,
    uptalkRatio,
    paceSwingRatio,
  };
}

export interface TranscriptLinguisticMetrics {
  wordCount: number;
  sentenceCount: number;
  avgSentenceLength: number;
  lexicalDiversity: number; // 0 to 100 (MATTR-25 or TTR)
  fillerCount: number;
  fillerWordsFound: string[];
  fillerRatePerMin: number;
  fillerPercentage: number;
  hedgingCount: number;
  hedgingWordsFound: string[];
  hedgingPercentage: number;
  signpostCount: number;
  signpostsFound: string[];
}

const FILLER_PATTERNS = [
  "you know",
  "i mean",
  "so yeah",
  "okay so",
  "um",
  "uh",
  "uhh",
  "umm",
  "er",
  "ah",
  "hmm",
];

const HEDGING_PATTERNS = [
  "sort of",
  "kind of",
  "kinda",
  "sorta",
  "i think",
  "i guess",
  "i feel like",
  "maybe",
  "perhaps",
  "probably",
  "possibly",
  "somewhat",
  "seems like",
  "might be",
  "a little bit",
  "pretty much",
  "basically",
  "arguably",
];

const SIGNPOST_PATTERNS = [
  "first",
  "second",
  "third",
  "finally",
  "for example",
  "for instance",
  "however",
  "on the other hand",
  "in contrast",
  "instead",
  "therefore",
  "as a result",
  "because of this",
  "more importantly",
  "the key takeaway",
  "in short",
  "to summarize",
  "to wrap up",
  "to recap",
  "moving on",
  "next",
  "specifically",
  "so what",
  "now what",
];

function countPhraseMatches(
  textLower: string,
  patterns: string[]
): { count: number; found: string[] } {
  let count = 0;
  const foundSet = new Set<string>();
  for (const phrase of patterns) {
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`\\b${escaped}\\b`, "gi");
    const matches = textLower.match(regex);
    if (matches && matches.length > 0) {
      count += matches.length;
      foundSet.add(phrase);
    }
  }
  return { count, found: Array.from(foundSet) };
}

export function computeTranscriptMetrics(
  transcript: string,
  durationSeconds: number
): TranscriptLinguisticMetrics {
  const cleaned = transcript.trim();
  const words = cleaned
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}\u200C\u200D'\s-]/gu, " ")
    .split(/\s+/)
    .filter((w) => /[\p{L}\p{N}]/u.test(w));
  const wordCount = words.length;

  const sentences = cleaned
    .split(/[.!?।॥]+/)
    .map((s) => s.trim())
    .filter((s) => s.length > 0);
  const sentenceCount = Math.max(1, sentences.length);
  const avgSentenceLength =
    wordCount > 0 ? Number((wordCount / sentenceCount).toFixed(1)) : 0;

  // Moving-Average Type-Token Ratio (window=25) for length-independent lexical diversity
  let lexicalDiversity = 0;
  if (wordCount > 0) {
    const win = 25;
    if (wordCount <= win) {
      lexicalDiversity = Math.round((new Set(words).size / wordCount) * 100);
    } else {
      let sum = 0;
      const steps = wordCount - win + 1;
      for (let i = 0; i < steps; i++) {
        sum += new Set(words.slice(i, i + win)).size / win;
      }
      lexicalDiversity = Math.round((sum / steps) * 100);
    }
  }

  const lower = cleaned.toLowerCase();
  const fillers = countPhraseMatches(lower, FILLER_PATTERNS);
  const hedges = countPhraseMatches(lower, HEDGING_PATTERNS);
  const signposts = countPhraseMatches(lower, SIGNPOST_PATTERNS);

  const minutes = Math.max(durationSeconds / 60, 0.1);
  const fillerRatePerMin = Number((fillers.count / minutes).toFixed(1));
  const fillerPercentage =
    wordCount > 0 ? Number(((fillers.count / wordCount) * 100).toFixed(1)) : 0;
  const hedgingPercentage =
    wordCount > 0 ? Number(((hedges.count / wordCount) * 100).toFixed(1)) : 0;

  return {
    wordCount,
    sentenceCount,
    avgSentenceLength,
    lexicalDiversity,
    fillerCount: fillers.count,
    fillerWordsFound: fillers.found,
    fillerRatePerMin,
    fillerPercentage,
    hedgingCount: hedges.count,
    hedgingWordsFound: hedges.found,
    hedgingPercentage,
    signpostCount: signposts.count,
    signpostsFound: signposts.found,
  };
}

export function clampScore(value: number): number {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export const OVERALL_READINESS_WEIGHTS = {
  voiceModulation: 0.25,
  topicsCovered: 0.3,
  pointFraming: 0.25,
  grammarAndClarity: 0.2,
} as const;

/**
 * Deterministic composite score computed directly from the 4 reported sub-scores
 * so Overall Readiness always matches the dials shown on the scorecard.
 */
export function computeOverallReadiness(scores: {
  voiceModulation: number;
  topicsCovered: number;
  pointFraming: number;
  grammarAndClarity: number;
}): number {
  const weighted =
    clampScore(scores.voiceModulation) * OVERALL_READINESS_WEIGHTS.voiceModulation +
    clampScore(scores.topicsCovered) * OVERALL_READINESS_WEIGHTS.topicsCovered +
    clampScore(scores.pointFraming) * OVERALL_READINESS_WEIGHTS.pointFraming +
    clampScore(scores.grammarAndClarity) * OVERALL_READINESS_WEIGHTS.grammarAndClarity;
  return clampScore(weighted);
}

export function getToastmastersBand(overallScore: number): ToastmastersBand {
  if (overallScore >= 90) return "Exemplary";
  if (overallScore >= 75) return "Excels";
  if (overallScore >= 60) return "Accomplished";
  if (overallScore >= 40) return "Emerging";
  return "Developing";
}
