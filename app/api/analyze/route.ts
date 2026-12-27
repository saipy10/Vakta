import { NextRequest, NextResponse } from "next/server";
import {
  clampScore,
  computeOverallReadiness,
  computeTranscriptMetrics,
  getToastmastersBand,
} from "@/lib/audio-metrics";
import { API_LIMITS, enforceRateLimit, safeJsonParse } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  getSarvamClient,
  mapPrismScoreToHundred,
  normalizeSpeechLanguage,
  transcribeAudioWithBatchFallback,
} from "@/lib/sarvam";
import {
  AcousticMetrics,
  AnalysisScorecard,
  ClosingAnalysis,
  ClosingType,
  DomainId,
  HookAnalysis,
  HookType,
  RecordingTemplateId,
  RhetoricMetrics,
  ScreenMode,
  SpeechLanguage,
  StructureAnalysis,
  StructureFramework,
  ThroughlineAnalysis,
  TopicEvaluation,
} from "@/lib/types";

interface EvalPayload {
  scores: {
    voiceModulation: number;
    topicsCovered: number;
    pointFraming: number;
    grammarAndClarity: number;
    overallReadiness: number;
  };
  topicsCovered: {
    covered: string[];
    missed: string[];
    coveredEvidence?: { point: string; evidence: string }[];
  };
  topicEvaluation: TopicEvaluation;
  pointFraming: {
    introHook: string;
    logicalFlow: string;
    examplesUsed: string;
    conclusion: string;
  };
  throughline?: ThroughlineAnalysis;
  hookAnalysis?: HookAnalysis;
  structureAnalysis?: StructureAnalysis;
  closingAnalysis?: ClosingAnalysis;
  rhetoric?: RhetoricMetrics;
  grammarAndClarity: {
    fillerWordCount: number;
    fillerWordsFound: string[];
    rewrites: { youSaid: string; betterPhrasing: string; reason: string }[];
  };
  actionableImprovements: string[];
  prismRubric: {
    dimension: string;
    score: number;
    confidence: number;
    rationale: string;
  }[];
  coachSummaryText: string;
}

const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.analyze);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    if (audioFile && audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Audio recording must be 25 MB or smaller." },
        { status: 413 }
      );
    }
    const topicTitle = String(formData.get("topicTitle") || "Daily Practice Topic").slice(0, 200);
    const topicPrompt = String(formData.get("topicPrompt") || "").slice(0, 2000);
    const domain = String(formData.get("domain") || "tech") as DomainId;
    const template = String(formData.get("template") || "pip") as RecordingTemplateId;
    const screenModeRaw = String(formData.get("screenMode") || "mobile");
    const screenMode: ScreenMode = screenModeRaw === "laptop" ? "laptop" : "mobile";
    const languageCode: SpeechLanguage = normalizeSpeechLanguage(
      String(formData.get("languageCode") || "en-IN")
    );
    const expectedKeyPointsRaw = String(formData.get("expectedKeyPoints") || "[]");
    const acousticRaw = String(formData.get("acoustic") || "{}");

    const parsedKeyPoints = safeJsonParse<unknown>(expectedKeyPointsRaw, []);
    const expectedKeyPoints: string[] = Array.isArray(parsedKeyPoints)
      ? parsedKeyPoints.map(String).slice(0, 10)
      : [];
    const parsedAcoustic = safeJsonParse<Partial<AcousticMetrics>>(acousticRaw, {});
    const acoustic: AcousticMetrics = {
      durationSeconds: 30,
      wpm: 130,
      pauseRatio: 0.15,
      volumeVariance: 65,
      pitchModulation: 65,
      averageRms: 0.12,
      silenceCount: 3,
      ...parsedAcoustic,
    };

    const client = getSarvamClient();

    // Step 1: Saaras STT
    let transcript = "";
    let detectedLanguage: string | undefined;
    let detectedLanguageConfidence: number | undefined;
    if (audioFile && audioFile.size > 0) {
      const arrayBuf = await audioFile.arrayBuffer();
      const buffer = Buffer.from(arrayBuf);
      const sttRes = await transcribeAudioWithBatchFallback(client, {
        buffer,
        filename: audioFile.name || "recording.webm",
        contentType: audioFile.type,
        durationSeconds: acoustic.durationSeconds,
        model: "saaras:v4",
        mode: "verbatim",
        languageCode: "unknown",
      });
      transcript = sttRes.transcript?.trim() || "";
      detectedLanguage = sttRes.language_code ?? undefined;
      detectedLanguageConfidence =
        typeof sttRes.language_probability === "number"
          ? sttRes.language_probability
          : undefined;
    }

    const hasClearSpeech = transcript.length > 0;
    if (!hasClearSpeech) {
      transcript =
        "No clear speech was detected in the recording. Please check your microphone input and try again.";
    }

    // Refine WPM and compute deterministic transcript linguistics
    const ling = computeTranscriptMetrics(transcript, acoustic.durationSeconds);
    const wordCount = hasClearSpeech ? ling.wordCount : 0;
    if (acoustic.durationSeconds > 0 && wordCount > 2) {
      acoustic.wpm = Math.round((wordCount / acoustic.durationSeconds) * 60);
    }
    acoustic.fillerRatePerMin = hasClearSpeech ? ling.fillerRatePerMin : 0;
    acoustic.fillerPercentage = hasClearSpeech ? ling.fillerPercentage : 0;

    // Step 2: Sarvam 105B + Prism-style calibrated rubric evaluation
    const evalPrompt = `You are Vakta's master speaking coach and calibrated rubric evaluator (Sarvam 105B + Prism), trained on TED curation (Chris Anderson), Nancy Duarte's Sparkline, Toastmasters Pathways, and psycholinguistic prosody research.

TOPIC: "${topicTitle}" (Domain: ${domain})
${topicPrompt ? `PROMPT GIVEN TO SPEAKER:\n${topicPrompt}\n` : ""}EXPECTED KEY POINTS (CONCEPTS TO CONVEY, NOT EXACT KEYWORDS):
${expectedKeyPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}

OBJECTIVE ACOUSTIC & LINGUISTIC METRICS:
- Duration: ${acoustic.durationSeconds}s | Words: ${wordCount}
- Pace: ${acoustic.wpm} WPM (ideal presentation: 120-150 WPM; TED avg: ~163 WPM)
- Pace/Energy swing (0-100): ${acoustic.paceSwingRatio ?? 0}
- Pause ratio: ${Math.round(acoustic.pauseRatio * 100)}% (ideal: 15-25%)
- Pauses breakdown: micro(0.2-0.5s)=${acoustic.microPauseCount ?? 0}, macro(1.0-2.0s)=${acoustic.macroPauseCount ?? 0}, awkward(>2.5s)=${acoustic.awkwardPauseCount ?? 0}
- Pitch modulation (0-100, semitone-normalized): ${acoustic.pitchModulation} | Std: ${acoustic.pitchStdSemitones ?? 0} st | Range: ${acoustic.pitchRangeSemitones ?? 0} st (ideal sweep: 12-24 st)
- Volume dynamic range: ${acoustic.volumeRangeDb ?? 0} dB (ideal shift: 5-12 dB) | variance=${acoustic.volumeVariance}/100
- Uptalk ratio (rising declarative endings): ${Math.round((acoustic.uptalkRatio ?? 0) * 100)}%
- Deterministic fillers detected: ${ling.fillerCount} (${ling.fillerRatePerMin}/min, ${ling.fillerPercentage}% of words; ideal ≤ 5/min or ≤ 1.3%) — [${ling.fillerWordsFound.join(", ")}]
- Deterministic hedging phrases detected: ${ling.hedgingCount} (${ling.hedgingPercentage}%) — [${ling.hedgingWordsFound.join(", ")}]
- Deterministic signposts detected: ${ling.signpostCount} — [${ling.signpostsFound.join(", ")}]
- Lexical diversity (MATTR-25): ${ling.lexicalDiversity}% | Avg sentence length: ${ling.avgSentenceLength} words

VERBATIM TRANSCRIPT:
"""
${transcript}
"""

CRITICAL EVALUATION RULES (READ CAREFULLY):
1. STRICT SUBSTANCE BAR FOR TICKING KEY POINTS: Only tick a key point in "topicsCovered.covered" if the speaker provided ENOUGH RELEVANT SUBSTANCE for that point—meaning a clear, accurate explanation of what it is, how it works, or why it matters (with concrete detail, reasoning, or a relevant example).
2. DO NOT TICK PASSING MENTIONS OR BUZZWORDS: If the speaker only names a term, gives a vague 1-phrase nod, repeats the prompt, or lacks meaningful substance on that point, put it in "topicsCovered.missed".
3. REQUIRE EVIDENCE FOR EVERY TICKED POINT: For every point in "topicsCovered.covered", include a matching entry in "topicsCovered.coveredEvidence" summarizing the specific substance from the transcript.
4. CREDIT PARAPHRASING & ANALOGIES WITH SUBSTANCE.
5. OFF-TOPIC OR EMPTY SPEECH: If no clear speech was detected or speech is too brief/off-topic, keep "covered" empty ([]), put all points in "missed", and score honestly low (0-25).
6. THROUGHLINE (TED Rule): Extract the speaker's actual implied central spine. Ideal is unified and ≤ 15 words. Flag tangents honestly.
7. HOOK (First 15-30s): Classify into one of ["curiosity-gap","statistic","story","question","bold-claim","what-if","throat-clearing","none"]. Flag wasted throat-clearing ("So today I'm going to talk about...") and whether any open loop was closed.
8. STRUCTURE & SPARKLINE: Identify the dominant framework among ["PREP","Pyramid / BLUF","Rule of Three","What–So What–Now What","Sparkline","Unstructured"]. Assess "What Is" (status quo/pain) vs "What Could Be" (solution/vision) contrast.
9. CLOSING: Classify into one of ["callback","call-to-action","quotable-line","summary","trail-off","abrupt"].
10. RHETORIC: Rate concreteness/specificity (0-100), list specific rhetorical devices genuinely used (e.g., Contrast, Analogy, Rhetorical question, Anaphora, Rule of Three, Concrete numbers), and score Ethos / Pathos / Logos balance (0-100 each).

Return ONLY valid JSON matching this exact schema:
{
  "scores": {
    "voiceModulation": 0-100,
    "topicsCovered": 0-100,
    "pointFraming": 0-100,
    "grammarAndClarity": 0-100,
    "overallReadiness": 0-100
  },
  "topicsCovered": {
    "covered": ["ONLY key points backed by enough relevant substance in the transcript"],
    "missed": ["key points omitted, off-topic, or lacking enough relevant substance"],
    "coveredEvidence": [
      { "point": "exact string from covered[]", "evidence": "concrete substance from transcript" }
    ]
  },
  "topicEvaluation": {
    "onTopicVerdict": "Short verdict, e.g. 'On-topic with strong conceptual depth'",
    "semanticDepthScore": 0-100,
    "conceptualAccuracy": "1-2 sentences evaluating the 'why' and 'how'.",
    "offTopicOrBuzzwordWarning": "Optional 1 sentence warning or empty string."
  },
  "throughline": {
    "statement": "Speaker's implied central spine in one crisp sentence",
    "wordCount": integer,
    "isFocused": true/false,
    "tangentNote": "Optional 1 sentence note if speaker drifted off-spine (empty string if none)"
  },
  "hookAnalysis": {
    "type": "curiosity-gap|statistic|story|question|bold-claim|what-if|throat-clearing|none",
    "verdict": "Short verdict, e.g. 'Strong problem-first opening'",
    "openLoopClosed": true/false,
    "wastedOpeningWords": true/false,
    "feedback": "1 concise sentence evaluating the first 15-30 seconds."
  },
  "structureAnalysis": {
    "frameworkDetected": "PREP|Pyramid / BLUF|Rule of Three|What–So What–Now What|Sparkline|Unstructured",
    "signpostCount": integer,
    "signpostsFound": ["First", "However", "For example"],
    "sparklineContrast": "1 sentence on 'What Is' vs 'What Could Be' tension.",
    "flowFeedback": "1 concise sentence on transitions and logical progression."
  },
  "closingAnalysis": {
    "type": "callback|call-to-action|quotable-line|summary|trail-off|abrupt",
    "verdict": "Short verdict, e.g. 'Abrupt ending — add a closing callback'",
    "feedback": "1 concise sentence evaluating the final 15-20 seconds."
  },
  "rhetoric": {
    "concretenessScore": 0-100,
    "hedgingWordCount": integer,
    "hedgingWordsFound": ["basically", "sort of"],
    "devicesFound": ["Contrast", "Analogy"],
    "ethosPathosLogos": {
      "ethos": 0-100,
      "pathos": 0-100,
      "logos": 0-100,
      "note": "1 concise sentence on the persuasion balance."
    }
  },
  "pointFraming": {
    "introHook": "1 sentence feedback on opening hook",
    "logicalFlow": "1 sentence feedback on structure & transitions",
    "examplesUsed": "1 sentence feedback on examples or analogies",
    "conclusion": "1 sentence feedback on closing takeaway"
  },
  "grammarAndClarity": {
    "fillerWordCount": integer,
    "fillerWordsFound": ["um", "like", "basically"],
    "rewrites": [
      { "youSaid": "exact short quote", "betterPhrasing": "crisper phrasing", "reason": "brief reason" }
    ]
  },
  "actionableImprovements": [
    "concrete fix #1",
    "concrete fix #2",
    "concrete fix #3"
  ],
  "prismRubric": [
    { "dimension": "Clarity", "score": 0-100, "confidence": 0.0-1.0, "rationale": "1 sentence" },
    { "dimension": "Structure", "score": 0-100, "confidence": 0.0-1.0, "rationale": "1 sentence" },
    { "dimension": "Topic Depth", "score": 0-100, "confidence": 0.0-1.0, "rationale": "1 sentence" },
    { "dimension": "Delivery", "score": 0-100, "confidence": 0.0-1.0, "rationale": "1 sentence" }
  ],
  "coachSummaryText": "A warm, direct 2-sentence (~15 second) spoken coaching tip focusing on the #1 thing to improve on the next take."
}`;

    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: evalPrompt }],
      temperature: 0.3,
      reasoning_effort: "low",
      max_tokens: 4096,
      response_format: { type: "json_object" },
    });

    const choice = completion.choices[0];
    const raw = choice?.message?.content ?? "";
    if (!raw.trim()) {
      throw new Error(
        `Sarvam 105B returned empty content (finish_reason=${choice?.finish_reason ?? "unknown"}).`
      );
    }
    const evalData = extractJsonBlock<EvalPayload>(raw);

    // Guard against ticking key points when there is no clear speech or insufficient substance
    if (!hasClearSpeech || wordCount < 10) {
      evalData.topicsCovered = {
        covered: [],
        missed: expectedKeyPoints,
        coveredEvidence: [],
      };
      evalData.scores.topicsCovered = Math.min(evalData.scores.topicsCovered, 10);
      if (evalData.topicEvaluation) {
        evalData.topicEvaluation.semanticDepthScore = Math.min(
          evalData.topicEvaluation.semanticDepthScore,
          10
        );
      }
      if (evalData.throughline) {
        evalData.throughline.isFocused = false;
      }
      if (evalData.rhetoric) {
        evalData.rhetoric.concretenessScore = Math.min(
          evalData.rhetoric.concretenessScore,
          15
        );
      }
    } else if (Array.isArray(evalData.topicsCovered?.coveredEvidence)) {
      const validPoints = new Set(
        evalData.topicsCovered.coveredEvidence
          .filter((item) => item.point && item.evidence && item.evidence.trim().length >= 10)
          .map((item) => item.point.trim())
      );
      const kept: string[] = [];
      const demoted: string[] = [];
      for (const pt of evalData.topicsCovered.covered || []) {
        if (validPoints.has(pt.trim())) {
          kept.push(pt);
        } else {
          demoted.push(pt);
        }
      }
      if (demoted.length > 0) {
        evalData.topicsCovered.covered = kept;
        evalData.topicsCovered.missed = [
          ...(evalData.topicsCovered.missed || []),
          ...demoted,
        ];
      }
    }

    // Reconcile filler & linguistic metrics with objective deterministic counts
    const llmFillerCount = evalData.grammarAndClarity?.fillerWordCount ?? 0;
    const effectiveFillerCount = hasClearSpeech
      ? Math.max(llmFillerCount, ling.fillerCount)
      : 0;
    const minutes = Math.max(acoustic.durationSeconds / 60, 0.1);
    acoustic.fillerRatePerMin = Number((effectiveFillerCount / minutes).toFixed(1));
    acoustic.fillerPercentage =
      wordCount > 0
        ? Number(((effectiveFillerCount / wordCount) * 100).toFixed(1))
        : 0;

    const mergedFillerWords = Array.from(
      new Set([
        ...(evalData.grammarAndClarity?.fillerWordsFound || []),
        ...ling.fillerWordsFound,
      ])
    );

    const throughline: ThroughlineAnalysis | undefined = evalData.throughline
      ? {
          ...evalData.throughline,
          wordCount: evalData.throughline.statement
            ? evalData.throughline.statement.trim().split(/\s+/).filter(Boolean).length
            : evalData.throughline.wordCount || 0,
        }
      : undefined;

    const structureAnalysis: StructureAnalysis | undefined = evalData.structureAnalysis
      ? {
          ...evalData.structureAnalysis,
          signpostCount: Math.max(
            evalData.structureAnalysis.signpostCount || 0,
            ling.signpostCount
          ),
          signpostsFound: Array.from(
            new Set([
              ...(evalData.structureAnalysis.signpostsFound || []),
              ...ling.signpostsFound,
            ])
          ),
        }
      : undefined;

    const hedgingCount = hasClearSpeech
      ? Math.max(evalData.rhetoric?.hedgingWordCount ?? 0, ling.hedgingCount)
      : 0;
    const rhetoric: RhetoricMetrics | undefined = evalData.rhetoric
      ? {
          ...evalData.rhetoric,
          lexicalDiversity: hasClearSpeech ? ling.lexicalDiversity : 0,
          avgSentenceLength: hasClearSpeech ? ling.avgSentenceLength : 0,
          hedgingWordCount: hedgingCount,
          hedgingWordsFound: Array.from(
            new Set([
              ...(evalData.rhetoric.hedgingWordsFound || []),
              ...ling.hedgingWordsFound,
            ])
          ),
          hedgingPercentage:
            wordCount > 0 ? Number(((hedgingCount / wordCount) * 100).toFixed(1)) : 0,
        }
      : undefined;

    const rubricLabels = [
      "Poor: unclear, off-topic, or severely lacking",
      "Developing: major gaps and weak execution",
      "Competent: solid baseline with noticeable flaws",
      "Strong: clear, well-executed, and substantive",
      "Exemplary: crisp, engaging, and highly effective",
    ];

    // Step 3: Sarvam Prism calibrated scoring & classification
    let prismSource: "sarvam-prism" | "sarvam-105b" = "sarvam-105b";
    if (hasClearSpeech && wordCount >= 10) {
      try {
        const prismState = {
          topicTitle,
          domain,
          expectedKeyPoints,
          acoustic: {
            durationSeconds: acoustic.durationSeconds,
            wpm: acoustic.wpm,
            pauseRatio: Number(acoustic.pauseRatio.toFixed(2)),
            pitchModulation: acoustic.pitchModulation,
            fillerRatePerMin: acoustic.fillerRatePerMin ?? 0,
          },
          transcript,
        };

        const prismRes = await client.decisions.create({
          model: "sarvam-prism",
          state: prismState,
          questions: {
            onTopic: {
              type: "noul",
              instructions:
                "Is the speaker genuinely on-topic with meaningful substance rather than vague buzzwords or off-topic remarks?",
            },
            hookType: {
              type: "choice",
              instructions: "Which opening hook type best describes the first 15-30 seconds of the transcript?",
              criteria: {
                "curiosity-gap": "Opens with an intriguing gap or puzzle to pull the listener in",
                statistic: "Opens with a concrete number, metric, or data point",
                story: "Opens with a brief anecdote, scenario, or narrative",
                question: "Opens with a rhetorical or direct question",
                "bold-claim": "Opens with a strong assertion or counterintuitive statement",
                "what-if": "Opens with a hypothetical scenario",
                "throat-clearing": "Starts with filler like 'Today I am going to talk about...'",
                none: "No discernible opening hook",
              },
            },
            wastedOpening: {
              type: "noul",
              instructions:
                "Does the opening sentence waste time with throat-clearing filler before reaching the point?",
            },
            closingType: {
              type: "choice",
              instructions: "How does the speaker end the talk?",
              criteria: {
                callback: "Circles back to the opening hook or central theme",
                "call-to-action": "Ends with a clear next step or challenge to the listener",
                "quotable-line": "Ends on a crisp, memorable takeaway line",
                summary: "Recaps the main points cleanly",
                "trail-off": "Gradually loses steam without a deliberate ending",
                abrupt: "Stops suddenly mid-thought or right after a detail",
              },
            },
            framework: {
              type: "choice",
              instructions: "Which speaking structure framework best fits the transcript?",
              criteria: {
                PREP: "Point, Reason, Example, Point",
                "Pyramid / BLUF": "Bottom line up front, then supporting points",
                "Rule of Three": "Three distinct parallel points or pillars",
                "What–So What–Now What": "Fact/context, why it matters, and next step",
                Sparkline: "Alternates contrast between current reality and desired future",
                Unstructured: "No clear organizational framework",
              },
            },
            rubricClarity: {
              type: "score",
              instructions: "Rate the clarity of wording, conciseness, and ease of understanding.",
              criteria: rubricLabels,
            },
            rubricStructure: {
              type: "score",
              instructions: "Rate the narrative structure, opening hook, transitions, and closing.",
              criteria: rubricLabels,
            },
            rubricTopicDepth: {
              type: "score",
              instructions: "Rate the conceptual depth, accuracy, and coverage of expectedKeyPoints.",
              criteria: rubricLabels,
            },
            rubricDelivery: {
              type: "score",
              instructions: "Rate overall delivery readiness combining acoustic metrics and low filler rate.",
              criteria: rubricLabels,
            },
          },
        });

        const answers = prismRes.answers;
        const hookChoice = answers.hookType;
        if (hookChoice?.type === "choice" && evalData.hookAnalysis) {
          evalData.hookAnalysis.type = hookChoice.choice as HookType;
        }
        const wasted = answers.wastedOpening;
        if (wasted?.type === "noul" && evalData.hookAnalysis) {
          evalData.hookAnalysis.wastedOpeningWords = wasted.noul >= 0.5;
        }
        const closingChoice = answers.closingType;
        if (closingChoice?.type === "choice" && evalData.closingAnalysis) {
          evalData.closingAnalysis.type = closingChoice.choice as ClosingType;
        }
        const fwChoice = answers.framework;
        if (fwChoice?.type === "choice" && structureAnalysis) {
          structureAnalysis.frameworkDetected = fwChoice.choice as StructureFramework;
        }
        const onTopicAns = answers.onTopic;
        if (onTopicAns?.type === "noul" && evalData.topicEvaluation) {
          if (onTopicAns.noul < 0.35 && !evalData.topicEvaluation.offTopicOrBuzzwordWarning) {
            evalData.topicEvaluation.offTopicOrBuzzwordWarning = `Sarvam Prism flagged low on-topic confidence (${Math.round(onTopicAns.noul * 100)}%). Add concrete explanations tied directly to the prompt.`;
          }
        }

        const dimensionMap: { key: string; dimension: string }[] = [
          { key: "rubricClarity", dimension: "Clarity" },
          { key: "rubricStructure", dimension: "Structure" },
          { key: "rubricTopicDepth", dimension: "Topic Depth" },
          { key: "rubricDelivery", dimension: "Delivery" },
        ];

        const existingByDim = new Map(
          (evalData.prismRubric || []).map((r) => [r.dimension.toLowerCase(), r])
        );

        const calibratedRubric = dimensionMap.map(({ key, dimension }) => {
          const ans = answers[key];
          const existing = existingByDim.get(dimension.toLowerCase());
          if (ans?.type === "score") {
            return {
              dimension,
              score: mapPrismScoreToHundred(ans.score, rubricLabels.length - 1),
              confidence: Number(ans.confidence.toFixed(2)),
              rationale: existing?.rationale || `Calibrated by Sarvam Prism (${dimension}).`,
            };
          }
          return (
            existing ?? {
              dimension,
              score: 50,
              confidence: 0.5,
              rationale: `Evaluated for ${dimension}.`,
            }
          );
        });

        evalData.prismRubric = calibratedRubric;
        prismSource = "sarvam-prism";
      } catch (prismErr) {
        console.warn("[/api/analyze] Sarvam Prism calibration skipped:", prismErr);
      }
    }

    // Reconcile reported scores deterministically so Overall Readiness always
    // matches the 4 dials and Topics Covered reflects verified point coverage.
    const totalExpectedPoints =
      expectedKeyPoints.length > 0
        ? expectedKeyPoints.length
        : (evalData.topicsCovered.covered?.length || 0) +
          (evalData.topicsCovered.missed?.length || 0);
    const coveredCount = evalData.topicsCovered.covered?.length || 0;
    const coverageRatioScore =
      totalExpectedPoints > 0
        ? Math.round((coveredCount / totalExpectedPoints) * 100)
        : clampScore(evalData.scores.topicsCovered);

    const reconciledTopicsCovered =
      !hasClearSpeech || wordCount < 10
        ? Math.min(clampScore(evalData.scores.topicsCovered), 10)
        : totalExpectedPoints > 0
          ? Math.min(
              clampScore(evalData.scores.topicsCovered),
              Math.round(coverageRatioScore * 0.7 + clampScore(evalData.scores.topicsCovered) * 0.3)
            )
          : clampScore(evalData.scores.topicsCovered);

    const reconciledScores = {
      voiceModulation: clampScore(evalData.scores.voiceModulation),
      topicsCovered: reconciledTopicsCovered,
      pointFraming: clampScore(evalData.scores.pointFraming),
      grammarAndClarity: clampScore(evalData.scores.grammarAndClarity),
      overallReadiness: 0,
    };
    reconciledScores.overallReadiness = computeOverallReadiness(reconciledScores);

    const scorecard: AnalysisScorecard = {
      id: `take-${Date.now()}`,
      createdAt: new Date().toISOString(),
      domain,
      topicTitle,
      template,
      screenMode,
      languageCode,
      detectedLanguage,
      detectedLanguageConfidence,
      prismSource,
      transcript,
      acoustic,
      scores: reconciledScores,
      toastmastersBand: getToastmastersBand(reconciledScores.overallReadiness),
      topicsCovered: evalData.topicsCovered,
      topicEvaluation: evalData.topicEvaluation,
      pointFraming: evalData.pointFraming,
      throughline,
      hookAnalysis: evalData.hookAnalysis,
      structureAnalysis,
      closingAnalysis: evalData.closingAnalysis,
      rhetoric,
      grammarAndClarity: {
        ...evalData.grammarAndClarity,
        fillerWordCount: effectiveFillerCount,
        fillerWordsFound: mergedFillerWords,
      },
      actionableImprovements: evalData.actionableImprovements,
      prismRubric: evalData.prismRubric,
      coachSummaryText: evalData.coachSummaryText,
    };

    return NextResponse.json(scorecard);
  } catch (err) {
    console.error("[/api/analyze] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to analyze recording with Sarvam AI.",
      },
      { status: 500 }
    );
  }
}
