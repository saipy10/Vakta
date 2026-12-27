import { NextRequest, NextResponse } from "next/server";
import {
  clampScore,
  computeTranscriptMetrics,
  getToastmastersBand,
} from "@/lib/audio-metrics";
import { API_LIMITS, enforceRateLimit, safeJsonParse } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  getSarvamClient,
  transcribeAudioWithBatchFallback,
} from "@/lib/sarvam";
import { AcousticMetrics, ToastmastersBand } from "@/lib/types";

export interface SpeechTestDimension {
  label: string;
  status: "strong" | "needs-work" | "critical";
  score: number;
  headline: string;
  detail: string;
}

export interface SpeechTestResult {
  overallScore: number;
  band: ToastmastersBand;
  audience: string;
  transcript: string;
  acoustic: AcousticMetrics;
  summaryVerdict: string;
  audienceFitNote: string;
  isMonotonous: boolean;
  needsBetterHook: boolean;
  needsThroughline: boolean;
  needsModulation: boolean;
  dimensions: {
    monotony: SpeechTestDimension;
    hooks: SpeechTestDimension;
    throughline: SpeechTestDimension;
    modulation: SpeechTestDimension;
  };
  actionableTips: string[];
  habitRecommendation: string;
}

interface LlmTestPayload {
  overallScore: number;
  summaryVerdict: string;
  audienceFitNote: string;
  isMonotonous: boolean;
  needsBetterHook: boolean;
  needsThroughline: boolean;
  needsModulation: boolean;
  dimensions: {
    monotony: SpeechTestDimension;
    hooks: SpeechTestDimension;
    throughline: SpeechTestDimension;
    modulation: SpeechTestDimension;
  };
  actionableTips: string[];
  habitRecommendation: string;
}

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.testSpeech);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const audience = String(formData.get("audience") || "General Public")
      .trim()
      .slice(0, 120);
    const acousticRaw = String(formData.get("acoustic") || "{}");

    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json(
        { error: "Please provide an audio recording or upload an audio file." },
        { status: 400 }
      );
    }

    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be 25 MB or smaller." },
        { status: 413 }
      );
    }

    const parsedAcoustic = safeJsonParse<Partial<AcousticMetrics>>(acousticRaw, {});
    const acoustic: AcousticMetrics = {
      durationSeconds: 30,
      wpm: 130,
      pauseRatio: 0.15,
      volumeVariance: 55,
      pitchModulation: 55,
      averageRms: 0.1,
      silenceCount: 2,
      ...parsedAcoustic,
    };

    const client = getSarvamClient();

    // Step 1: Transcribe via Sarvam Saaras STT (auto-switches to Batch API if > 30s)
    const arrayBuf = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const sttRes = await transcribeAudioWithBatchFallback(client, {
      buffer,
      filename: audioFile.name || "test-speech.webm",
      contentType: audioFile.type,
      durationSeconds: acoustic.durationSeconds,
      model: "saaras:v4",
      mode: "verbatim",
      languageCode: "unknown",
    });

    const rawTranscript = sttRes.transcript?.trim() || "";
    const hasClearSpeech = rawTranscript.length > 0;
    const transcript = hasClearSpeech
      ? rawTranscript
      : "No clear speech was detected in the audio. Please try recording in a quieter spot or uploading a clearer clip.";

    const ling = computeTranscriptMetrics(transcript, acoustic.durationSeconds);
    const wordCount = hasClearSpeech ? ling.wordCount : 0;
    if (acoustic.durationSeconds > 0 && wordCount > 2) {
      acoustic.wpm = Math.round((wordCount / acoustic.durationSeconds) * 60);
    }
    acoustic.fillerRatePerMin = hasClearSpeech ? ling.fillerRatePerMin : 0;
    acoustic.fillerPercentage = hasClearSpeech ? ling.fillerPercentage : 0;

    // Step 2: Evaluate speech specifically for the selected audience
    const prompt = `You are Vakta's diagnostic speaking coach. Rate this short speech clip specifically for the target audience below.

TARGET AUDIENCE: "${audience}"

OBJECTIVE ACOUSTIC & LINGUISTIC METRICS:
- Duration: ${acoustic.durationSeconds}s | Words: ${wordCount}
- Pace: ${acoustic.wpm} WPM (ideal: 120-150 WPM)
- Pause ratio: ${Math.round(acoustic.pauseRatio * 100)}% (ideal: 15-25%)
- Pitch modulation (0-100): ${acoustic.pitchModulation} | Pitch range: ${acoustic.pitchRangeSemitones ?? 0} semitones
- Volume variance (0-100): ${acoustic.volumeVariance} | Range: ${acoustic.volumeRangeDb ?? 0} dB
- Fillers detected: ${ling.fillerCount} (${ling.fillerRatePerMin}/min) — [${ling.fillerWordsFound.join(", ")}]
- Hedging detected: ${ling.hedgingCount} — [${ling.hedgingWordsFound.join(", ")}]
- Signposts detected: ${ling.signpostCount} — [${ling.signpostsFound.join(", ")}]

VERBATIM TRANSCRIPT:
"""
${transcript}
"""

Evaluate HONESTLY for the "${audience}" audience and explicitly diagnose these 4 areas:
1. Monotony ("monotony"): Is the delivery monotonous/flat or lively and varied?
2. Hooks ("hooks"): Does the opening immediately hook "${audience}", or does it need a better hook (e.g. avoid throat-clearing)?
3. Throughline ("throughline"): Is there a clear, crisp central throughline/spine that "${audience}" can follow, or does it wander?
4. Voice Modulation ("modulation"): How well do pitch, pace, pauses, and energy emphasize key points?

If there is no clear speech, score honestly low (0-25) and flag needs-work/critical.

Return ONLY valid JSON matching this exact schema:
{
  "overallScore": 0-100,
  "summaryVerdict": "One punchy sentence summarizing how this lands for ${audience}.",
  "audienceFitNote": "1-2 sentences specifically tailored to what ${audience} expects.",
  "isMonotonous": true/false,
  "needsBetterHook": true/false,
  "needsThroughline": true/false,
  "needsModulation": true/false,
  "dimensions": {
    "monotony": {
      "label": "Energy & Monotony",
      "status": "strong|needs-work|critical",
      "score": 0-100,
      "headline": "Short verdict (e.g. 'Sounds slightly monotonous' or 'Engaging vocal variety')",
      "detail": "1-2 concrete sentences referencing the delivery/metrics."
    },
    "hooks": {
      "label": "Opening Hook",
      "status": "strong|needs-work|critical",
      "score": 0-100,
      "headline": "Short verdict (e.g. 'Needs a sharper hook' or 'Strong curiosity opener')",
      "detail": "1-2 concrete sentences referencing the opening."
    },
    "throughline": {
      "label": "Throughline",
      "status": "strong|needs-work|critical",
      "score": 0-100,
      "headline": "Short verdict (e.g. 'Clear central spine' or 'Throughline feels scattered')",
      "detail": "1-2 concrete sentences on the central message and flow."
    },
    "modulation": {
      "label": "Voice Modulation",
      "status": "strong|needs-work|critical",
      "score": 0-100,
      "headline": "Short verdict (e.g. 'Good pace, add pitch peaks' or 'Needs more modulation')",
      "detail": "1-2 concrete sentences on pitch, pauses, and emphasis."
    }
  },
  "actionableTips": [
    "Concrete tip #1 tailored to ${audience}",
    "Concrete tip #2",
    "Concrete tip #3"
  ],
  "habitRecommendation": "1 motivating sentence connecting this diagnosis to starting a daily Vakta practice habit."
}`;

    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.3,
      reasoning_effort: "low",
      max_tokens: 2048,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    if (!raw.trim()) {
      throw new Error("Sarvam 105B returned an empty response.");
    }

    const parsed = extractJsonBlock<LlmTestPayload>(raw);
    const dims = parsed.dimensions;
    const dimScores = [
      clampScore(dims.monotony.score),
      clampScore(dims.hooks.score),
      clampScore(dims.throughline.score),
      clampScore(dims.modulation.score),
    ];
    const overallScore = clampScore(
      dimScores.reduce((sum, s) => sum + s, 0) / dimScores.length
    );

    const result: SpeechTestResult = {
      overallScore,
      band: getToastmastersBand(overallScore),
      audience,
      transcript,
      acoustic,
      summaryVerdict: parsed.summaryVerdict,
      audienceFitNote: parsed.audienceFitNote,
      isMonotonous: Boolean(parsed.isMonotonous),
      needsBetterHook: Boolean(parsed.needsBetterHook),
      needsThroughline: Boolean(parsed.needsThroughline),
      needsModulation: Boolean(parsed.needsModulation),
      dimensions: {
        monotony: { ...dims.monotony, score: dimScores[0] },
        hooks: { ...dims.hooks, score: dimScores[1] },
        throughline: { ...dims.throughline, score: dimScores[2] },
        modulation: { ...dims.modulation, score: dimScores[3] },
      },
      actionableTips: parsed.actionableTips || [],
      habitRecommendation:
        parsed.habitRecommendation ||
        "Practice for 2 minutes a day on Vakta to turn these insights into confident speaking habits.",
    };

    return NextResponse.json(result);
  } catch (err) {
    console.error("[/api/test-speech] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to analyze your speech test.",
      },
      { status: 500 }
    );
  }
}
