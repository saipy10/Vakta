import { NextRequest, NextResponse } from "next/server";
import {
  computeTranscriptMetrics,
  getToastmastersBand,
} from "@/lib/audio-metrics";
import { getCharacter } from "@/lib/characters";
import { API_LIMITS, enforceRateLimit, safeJsonParse } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  getSarvamClient,
  mapPrismScoreToHundred,
  normalizeSpeechLanguage,
  transcribeAudioWithBatchFallback,
  translateTextChunked,
} from "@/lib/sarvam";
import {
  AcousticMetrics,
  AnalysisScorecard,
  DomainId,
  SpeechLanguage,
} from "@/lib/types";

export interface CharacterFeedbackResponse {
  scorecard: AnalysisScorecard;
  spokenVerdict: string;
  headline: string;
  whatsLacking: string[];
  improveNext: string[];
  strengths: string[];
  scriptMatch: number; // 0-100
  hasClearSpeech: boolean;
}

interface RawFeedbackPayload {
  scores?: {
    voiceModulation?: number;
    topicsCovered?: number;
    pointFraming?: number;
    grammarAndClarity?: number;
    overallReadiness?: number;
  };
  scriptMatch?: number;
  headline?: string;
  spokenVerdict?: string;
  whatsLacking?: string[];
  improveNext?: string[];
  strengths?: string[];
  pointFraming?: {
    introHook?: string;
    logicalFlow?: string;
    examplesUsed?: string;
    conclusion?: string;
  };
  grammarAndClarity?: {
    fillerWordCount?: number;
    fillerWordsFound?: string[];
    rewrites?: { youSaid: string; betterPhrasing: string; reason: string }[];
  };
  prismRubric?: {
    dimension: string;
    score: number;
    confidence: number;
    rationale: string;
  }[];
}

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

function clampScore(value: unknown, fallback = 50): number {
  const n = Number(value);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(100, Math.round(n)));
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.characterFeedback);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json(
        { error: "Please record your reading first." },
        { status: 400 }
      );
    }
    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be 25 MB or smaller." },
        { status: 413 }
      );
    }

    const character = getCharacter(String(formData.get("characterId") || "kabir"));
    const domain = String(formData.get("domain") || "tech").slice(0, 40) as DomainId;
    const audience = String(formData.get("audience") || "General Public")
      .trim()
      .slice(0, 100);
    const topicTitle = String(formData.get("topicTitle") || "Speaking Practice")
      .trim()
      .slice(0, 180);
    const languageCode: SpeechLanguage = normalizeSpeechLanguage(
      String(formData.get("languageCode") || "en-IN")
    );

    const scriptLinesRaw = safeJsonParse<unknown>(
      String(formData.get("scriptLines") || "[]"),
      []
    );
    const scriptLines = Array.isArray(scriptLinesRaw)
      ? scriptLinesRaw.map((l) => String(l).trim()).filter(Boolean).slice(0, 8)
      : [];
    const expectedKeyPointsRaw = safeJsonParse<unknown>(
      String(formData.get("expectedKeyPoints") || "[]"),
      []
    );
    const expectedKeyPoints = Array.isArray(expectedKeyPointsRaw)
      ? expectedKeyPointsRaw.map(String).slice(0, 8)
      : [];
    const parsedAcoustic = safeJsonParse<Partial<AcousticMetrics>>(
      String(formData.get("acoustic") || "{}"),
      {}
    );

    const acoustic: AcousticMetrics = {
      durationSeconds: 30,
      wpm: 130,
      pauseRatio: 0.15,
      volumeVariance: 55,
      pitchModulation: 55,
      averageRms: 0.12,
      silenceCount: 2,
      ...parsedAcoustic,
    };

    const client = getSarvamClient();

    // Step 1: Sarvam Saaras v4 verbatim STT (auto-switches to Batch API if > 30s)
    const buffer = Buffer.from(await audioFile.arrayBuffer());
    const sttRes = await transcribeAudioWithBatchFallback(client, {
      buffer,
      filename: audioFile.name || "reading.webm",
      contentType: audioFile.type,
      durationSeconds: acoustic.durationSeconds,
      model: "saaras:v4",
      mode: "verbatim",
      languageCode: "unknown",
    });

    const rawTranscript = sttRes.transcript?.trim() || "";
    const detectedLanguage = sttRes.language_code ?? undefined;
    const detectedLanguageConfidence =
      typeof sttRes.language_probability === "number"
        ? sttRes.language_probability
        : undefined;

    const hasClearSpeech = rawTranscript.length > 0;
    const transcript = hasClearSpeech
      ? rawTranscript
      : "No clear speech was detected in the recording.";

    const ling = computeTranscriptMetrics(transcript, acoustic.durationSeconds);
    const wordCount = hasClearSpeech ? ling.wordCount : 0;
    if (acoustic.durationSeconds > 0 && wordCount > 2) {
      acoustic.wpm = Math.round((wordCount / acoustic.durationSeconds) * 60);
    }
    acoustic.fillerRatePerMin = hasClearSpeech ? ling.fillerRatePerMin : 0;
    acoustic.fillerPercentage = hasClearSpeech ? ling.fillerPercentage : 0;

    // Early return if silent so the character responds warmly & honestly
    if (!hasClearSpeech || wordCount < 3) {
      const noSpeechVerdict = character.copy[languageCode].noSpeech;
      const silentScorecard: AnalysisScorecard = {
        id: `char-${Date.now()}`,
        createdAt: new Date().toISOString(),
        domain,
        topicTitle,
        template: "minimal",
        languageCode,
        detectedLanguage,
        detectedLanguageConfidence,
        prismSource: "sarvam-105b",
        characterId: character.id,
        audience,
        scriptLines,
        whatsLacking: ["No clear speech captured"],
        transcript,
        acoustic,
        scores: {
          voiceModulation: 0,
          topicsCovered: 0,
          pointFraming: 0,
          grammarAndClarity: 0,
          overallReadiness: 0,
        },
        toastmastersBand: "Developing",
        topicsCovered: { covered: [], missed: expectedKeyPoints },
        pointFraming: {
          introHook: "No speech detected.",
          logicalFlow: "Record again so I can evaluate your flow.",
          examplesUsed: "—",
          conclusion: "—",
        },
        grammarAndClarity: {
          fillerWordCount: 0,
          fillerWordsFound: [],
          rewrites: [],
        },
        actionableImprovements: [
          "Check your microphone input level.",
          "Speak slightly closer to the mic in a quiet room.",
        ],
        prismRubric: [],
        coachSummaryText: noSpeechVerdict,
      };
      return NextResponse.json({
        scorecard: silentScorecard,
        spokenVerdict: noSpeechVerdict,
        headline: "Couldn't hear you",
        whatsLacking: ["No clear speech captured"],
        improveNext: [
          "Check your microphone input.",
          "Try reading line 1 loudly to test levels.",
        ],
        strengths: [],
        scriptMatch: 0,
        hasClearSpeech: false,
      } satisfies CharacterFeedbackResponse);
    }

    // Step 2: Sarvam 105B evaluation in the chosen character's voice
    const isDaily = formData.get("practiceMode") === "daily";
    const dailyFocus = String(formData.get("focus") || "").slice(0, 240);
    const evalPrompt = `${character.personalityPrompt}

${isDaily
  ? `You are evaluating a spontaneous 60-second speaking challenge for "${audience}". Topic: "${topicTitle}". Today's coaching focus: ${dailyFocus}. Evaluate relevance, structure, clarity and delivery. Give feedback on the focus where supported by the transcript.`
  : `You just listened to a speaker read the following practice lines AS IF speaking to "${audience}" (Category: ${domain}, Topic: "${topicTitle}").`}

${isDaily ? "This is an unscripted response." : `LINES THEY WERE ASKED TO READ:
${scriptLines.map((l, i) => `${i + 1}. ${l}`).join("\n")}`}

WHAT THEY ACTUALLY SAID (Saaras verbatim transcript):
"""
${transcript}
"""

OBJECTIVE ACOUSTIC & DELIVERY SIGNALS:
- Duration: ${acoustic.durationSeconds}s | Words spoken: ${wordCount}
- Pace: ${acoustic.wpm} WPM (sweet spot: 120–155 WPM)
- Pitch modulation (0–100): ${acoustic.pitchModulation} | Range: ${acoustic.pitchRangeSemitones ?? 0} semitones
- Volume dynamic variance (0–100): ${acoustic.volumeVariance} | Range: ${acoustic.volumeRangeDb ?? 0} dB
- Pause ratio: ${Math.round(acoustic.pauseRatio * 100)}% (sweet spot: 14–24%)
- Pauses: micro=${acoustic.microPauseCount ?? 0}, macro=${acoustic.macroPauseCount ?? 0}, awkward(>2.5s)=${acoustic.awkwardPauseCount ?? 0}
- Uptalk (rising declarative endings): ${Math.round((acoustic.uptalkRatio ?? 0) * 100)}%
- Fillers detected: ${ling.fillerCount} (${ling.fillerRatePerMin}/min) [${ling.fillerWordsFound.join(", ")}]

EVALUATE HONESTLY (no sugar-coating, no vague praise):
- ${isDaily ? `Did they address "${audience}" and stay on topic?` : `Did they sound like they were truly talking to "${audience}", or just reading words off a screen?`}
- Check pace, energy/monotony, pauses, pitch variation, clarity, fillers, and ${isDaily ? "topic relevance" : "script fidelity"}.
- Keep EVERYTHING ultra-concise and high-signal so it reads cleanly on a minimal screen.

"spokenVerdict": 2–3 natural spoken sentences (max 50 words) written directly AS ${character.name} talking to the speaker. Mention what worked briefly, clearly name what's lacking, and give the #1 fix for the next take. NO markdown, NO bullets, NO emojis.

Return ONLY valid JSON:
{
  "scores": {
    "voiceModulation": 0-100,
    "topicsCovered": 0-100,
    "pointFraming": 0-100,
    "grammarAndClarity": 0-100,
    "overallReadiness": 0-100
  },
  "scriptMatch": 0-100,
  "headline": "3–5 word verdict (e.g. 'Good pace, flat hook')",
  "spokenVerdict": "2–3 natural sentences directly in ${character.name}'s voice",
  "whatsLacking": ["Short crisp gap #1 (max 10 words)", "Short crisp gap #2 (max 10 words)"],
  "improveNext": ["Concrete action #1 (max 12 words)", "Concrete action #2 (max 12 words)"],
  "strengths": ["One crisp thing done well (max 10 words)"],
  "pointFraming": {
    "introHook": "1 short sentence on how the opening landed for ${audience}",
    "logicalFlow": "1 short sentence on pacing & pauses between lines",
    "examplesUsed": "1 short sentence on vocal emphasis & conviction",
    "conclusion": "1 short sentence on how the final line landed"
  },
  "grammarAndClarity": {
    "fillerWordCount": ${ling.fillerCount},
    "fillerWordsFound": ${JSON.stringify(ling.fillerWordsFound)},
    "rewrites": [
      { "youSaid": "short excerpt if sloppy/unclear", "betterPhrasing": "crisper phrasing", "reason": "brief reason" }
    ]
  },
  "prismRubric": [
    { "dimension": "Delivery & Energy", "score": 0-100, "confidence": 0.85, "rationale": "1 short sentence" },
    { "dimension": "Clarity & Pace", "score": 0-100, "confidence": 0.85, "rationale": "1 short sentence" },
    { "dimension": "Audience Presence", "score": 0-100, "confidence": 0.85, "rationale": "1 short sentence" },
    { "dimension": "${isDaily ? "Topic Relevance" : "Line Fidelity"}", "score": 0-100, "confidence": 0.85, "rationale": "1 short sentence" }
  ]
}`;

    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: evalPrompt }],
      temperature: 0.4,
      reasoning_effort: "low",
      max_tokens: 2400,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = extractJsonBlock<RawFeedbackPayload>(raw);

    const scores = {
      voiceModulation: clampScore(parsed.scores?.voiceModulation, 60),
      topicsCovered: clampScore(
        parsed.scores?.topicsCovered ?? parsed.scriptMatch,
        65
      ),
      pointFraming: clampScore(parsed.scores?.pointFraming, 65),
      grammarAndClarity: clampScore(parsed.scores?.grammarAndClarity, 70),
      overallReadiness: clampScore(parsed.scores?.overallReadiness, 65),
    };

    const scriptMatch = clampScore(parsed.scriptMatch, scores.topicsCovered);
    let headline = (parsed.headline || "Solid take, sharpen energy").trim();
    let spokenVerdict = (
      parsed.spokenVerdict ||
      `Good run for ${audience}. Watch your pacing and pause before your final line.`
    ).trim();
    let whatsLacking = Array.isArray(parsed.whatsLacking)
      ? parsed.whatsLacking.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 3)
      : ["More vocal variety needed"];
    let improveNext = Array.isArray(parsed.improveNext)
      ? parsed.improveNext.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 3)
      : ["Pause briefly before your final line"];
    let strengths = Array.isArray(parsed.strengths)
      ? parsed.strengths.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 2)
      : [];

    let prismRubric =
      Array.isArray(parsed.prismRubric) && parsed.prismRubric.length > 0
        ? parsed.prismRubric
        : [
            {
              dimension: "Delivery & Energy",
              score: scores.voiceModulation,
              confidence: 0.78,
              rationale: "Evaluated from pitch and volume dynamics.",
            },
            {
              dimension: "Clarity & Pace",
              score: scores.grammarAndClarity,
              confidence: 0.8,
              rationale: `Delivered at ${acoustic.wpm} WPM.`,
            },
            {
              dimension: "Audience Presence",
              score: scores.pointFraming,
              confidence: 0.76,
              rationale: `Tailored to ${audience}.`,
            },
            {
              dimension: "Line Fidelity",
              score: scriptMatch,
              confidence: 0.82,
              rationale: "Compared against the practice lines.",
            },
          ];

    // Step 3: Sarvam Prism calibrated rubric scoring
    let prismSource: "sarvam-prism" | "sarvam-105b" = "sarvam-105b";
    const rubricLabels = [
      "Poor: flat, rushed, or hard to follow",
      "Developing: major gaps in energy or clarity",
      "Competent: steady baseline with room to grow",
      "Strong: engaging, clear, audience-ready",
      "Exemplary: commanding, natural, memorable",
    ];

    try {
      const prismRes = await client.decisions.create({
        model: "sarvam-prism",
        state: {
          audience,
          domain,
          topicTitle,
          scriptLines,
          acoustic: {
            durationSeconds: acoustic.durationSeconds,
            wpm: acoustic.wpm,
            pauseRatio: Number(acoustic.pauseRatio.toFixed(2)),
            pitchModulation: acoustic.pitchModulation,
            volumeVariance: acoustic.volumeVariance,
            fillerRatePerMin: acoustic.fillerRatePerMin ?? 0,
          },
          transcript,
        },
        questions: {
          rubricDelivery: {
            type: "score",
            instructions:
              "Rate vocal energy, modulation, and pacing as if speaking live to the audience.",
            criteria: rubricLabels,
          },
          rubricClarity: {
            type: "score",
            instructions:
              "Rate articulation, low filler rate, and ease of understanding.",
            criteria: rubricLabels,
          },
          rubricPresence: {
            type: "score",
            instructions:
              "Rate how convincingly the speaker addressed the target audience rather than reading mechanically.",
            criteria: rubricLabels,
          },
          rubricFidelity: {
            type: "score",
            instructions:
              isDaily ? "Rate how directly and substantively the speaker addressed the topicTitle." :
                "Rate how completely and accurately the speaker conveyed the given scriptLines.",
            criteria: rubricLabels,
          },
        },
      });

      const answers = prismRes.answers;
      const mapping = [
        { key: "rubricDelivery", dimension: "Delivery & Energy" },
        { key: "rubricClarity", dimension: "Clarity & Pace" },
        { key: "rubricPresence", dimension: "Audience Presence" },
        { key: "rubricFidelity", dimension: isDaily ? "Topic Relevance" : "Line Fidelity" },
      ];
      const existingByDim = new Map(
        prismRubric.map((r) => [r.dimension.toLowerCase(), r])
      );
      prismRubric = mapping.map(({ key, dimension }) => {
        const ans = answers[key];
        const prev = existingByDim.get(dimension.toLowerCase());
        if (ans?.type === "score") {
          return {
            dimension,
            score: mapPrismScoreToHundred(ans.score, rubricLabels.length - 1),
            confidence: Number(ans.confidence.toFixed(2)),
            rationale: prev?.rationale || `Calibrated by Sarvam Prism.`,
          };
        }
        return (
          prev ?? {
            dimension,
            score: 60,
            confidence: 0.5,
            rationale: `Evaluated for ${dimension}.`,
          }
        );
      });
      prismSource = "sarvam-prism";
    } catch (prismErr) {
      console.warn("[/api/character-feedback] Prism skipped:", prismErr);
    }

    // Step 4: Optional Mayura localization if user chose Hindi or Marathi
    if (languageCode !== "en-IN") {
      try {
        const [tHeadline, tVerdict, tLacking, tImprove, tStrengths] =
          await Promise.all([
            translateTextChunked(client, headline, languageCode, "en-IN"),
            translateTextChunked(client, spokenVerdict, languageCode, "en-IN"),
            Promise.all(
              whatsLacking.map((x) =>
                translateTextChunked(client, x, languageCode, "en-IN")
              )
            ),
            Promise.all(
              improveNext.map((x) =>
                translateTextChunked(client, x, languageCode, "en-IN")
              )
            ),
            Promise.all(
              strengths.map((x) =>
                translateTextChunked(client, x, languageCode, "en-IN")
              )
            ),
          ]);
        headline = tHeadline;
        spokenVerdict = tVerdict;
        whatsLacking = tLacking;
        improveNext = tImprove;
        strengths = tStrengths;
      } catch (trErr) {
        console.warn("[/api/character-feedback] Mayura skipped:", trErr);
      }
    }

    const effectiveFillerCount = Math.max(
      parsed.grammarAndClarity?.fillerWordCount ?? 0,
      ling.fillerCount
    );
    const mergedFillers = Array.from(
      new Set([
        ...(parsed.grammarAndClarity?.fillerWordsFound || []),
        ...ling.fillerWordsFound,
      ])
    );

    const scorecard: AnalysisScorecard = {
      id: `char-${Date.now()}`,
      createdAt: new Date().toISOString(),
      domain,
      topicTitle,
      template: "minimal",
      languageCode,
      detectedLanguage,
      detectedLanguageConfidence,
      prismSource,
      characterId: character.id,
      audience,
      scriptLines,
      whatsLacking,
      transcript,
      acoustic,
      scores,
      toastmastersBand: getToastmastersBand(scores.overallReadiness),
      topicsCovered: {
        covered: scriptMatch >= 60 ? expectedKeyPoints : expectedKeyPoints.slice(0, 1),
        missed: scriptMatch >= 60 ? [] : expectedKeyPoints.slice(1),
      },
      pointFraming: {
        introHook: parsed.pointFraming?.introHook || "Opening evaluated for your audience.",
        logicalFlow: parsed.pointFraming?.logicalFlow || "Pacing and transitions evaluated.",
        examplesUsed: parsed.pointFraming?.examplesUsed || "Emphasis evaluated.",
        conclusion: parsed.pointFraming?.conclusion || "Closing line evaluated.",
      },
      grammarAndClarity: {
        fillerWordCount: effectiveFillerCount,
        fillerWordsFound: mergedFillers,
        rewrites: Array.isArray(parsed.grammarAndClarity?.rewrites)
          ? parsed.grammarAndClarity.rewrites.slice(0, 3)
          : [],
      },
      actionableImprovements: improveNext,
      prismRubric,
      coachSummaryText: spokenVerdict,
    };

    const response: CharacterFeedbackResponse = {
      scorecard,
      spokenVerdict,
      headline,
      whatsLacking,
      improveNext,
      strengths,
      scriptMatch,
      hasClearSpeech: true,
    };

    return NextResponse.json(response);
  } catch (err) {
    console.error("[/api/character-feedback] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to analyze your speech with Sarvam AI.",
      },
      { status: 500 }
    );
  }
}
