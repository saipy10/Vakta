import {
  clampScore,
  computeOverallReadiness,
  computeTranscriptMetrics,
  getToastmastersBand,
} from "./audio-metrics";
import {
  buildSrtFromWords,
  extractJsonBlock,
  extractKeyterms,
  getSarvamClient,
  mapPrismScoreToHundred,
  transcribeAudioWithBatchFallback,
  translateTextChunked,
} from "./sarvam";
import { toThreeWordOutline } from "./topics";
import type {
  AcousticMetrics,
  AnalysisScorecard,
  ClosingAnalysis,
  ClosingType,
  CoworkPrepArtifact,
  CoworkPrismCheck,
  CoworkStep,
  DomainId,
  HookAnalysis,
  HookType,
  RecordingTemplateId,
  RhetoricMetrics,
  ScreenMode,
  ScriptBeat,
  SpeechLanguage,
  StructureAnalysis,
  StructureFramework,
  StudioScriptLine,
  ThroughlineAnalysis,
  TopicEvaluation,
  WordTimestampCue,
} from "./types";

export type CoworkStreamEvent =
  | { type: "plan"; steps: CoworkStep[] }
  | { type: "step"; step: CoworkStep }
  | { type: "artifact"; artifact: CoworkPrepArtifact }
  | { type: "scorecard"; scorecard: AnalysisScorecard }
  | { type: "done" }
  | { type: "error"; error: string };

export type CoworkEmitter = (event: CoworkStreamEvent) => void;

const VALID_BEATS = new Set<ScriptBeat>([
  "hook",
  "context",
  "point",
  "example",
  "close",
]);

function normalizeBeat(raw?: string): ScriptBeat {
  const lower = (raw || "").trim().toLowerCase() as ScriptBeat;
  return VALID_BEATS.has(lower) ? lower : "point";
}

function estimateLineSeconds(text: string): number {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(3, Math.round((words / 135) * 60));
}

function createStepTracker(
  initial: CoworkStep[],
  emit?: CoworkEmitter
) {
  const steps = initial.map((s) => ({ ...s }));
  const starts = new Map<string, number>();

  emit?.({ type: "plan", steps: steps.map((s) => ({ ...s })) });

  return {
    steps,
    start(id: string, detail?: string) {
      const s = steps.find((x) => x.id === id);
      if (!s) return;
      starts.set(id, Date.now());
      s.status = "running";
      if (detail !== undefined) s.detail = detail;
      emit?.({ type: "step", step: { ...s } });
    },
    finish(
      id: string,
      status: CoworkStep["status"],
      detail?: string
    ) {
      const s = steps.find((x) => x.id === id);
      if (!s) return;
      const started = starts.get(id);
      if (started) s.durationMs = Date.now() - started;
      s.status = status;
      if (detail !== undefined) s.detail = detail;
      emit?.({ type: "step", step: { ...s } });
    },
  };
}

export interface CoworkPrepInput {
  goal: string;
  domain: DomainId;
  audience: string;
  language: SpeechLanguage;
  targetMinutes?: number;
  expectedKeyPoints?: string[];
  documentText?: string;
  documentName?: string;
}

interface RawDraftPayload {
  title?: string;
  prompt?: string;
  throughline?: string;
  expectedKeyPoints?: string[];
  keyterms?: string[];
  lines?: { beat?: string; cue?: string; text?: string }[];
}

interface RawRefinedPayload {
  revisionNote?: string;
  throughline?: string;
  lines?: { beat?: string; cue?: string; text?: string }[];
}

/**
 * Sarvam Cowork Prep Agent:
 * Plans -> Grounds keyterms -> Drafts line-by-line script (105B) ->
 * Audits draft (Sarvam Prism) -> Self-corrects weak lines (105B) ->
 * Localizes (Mayura v1).
 */
export async function runCoworkPrepPipeline(
  input: CoworkPrepInput,
  emit?: CoworkEmitter
): Promise<CoworkPrepArtifact> {
  const client = getSarvamClient();
  const targetMinutes = Math.max(1, Math.min(5, input.targetMinutes ?? 2));
  const targetWords = Math.round(targetMinutes * 130);
  const audience = input.audience.trim() || "General Audience";
  const needsTranslation = input.language !== "en-IN";

  const initialSteps: CoworkStep[] = [
    {
      id: "plan",
      label: "Plan speaking goal & beat arc",
      model: "cowork-planner",
      status: "pending",
    },
    {
      id: "draft",
      label: "Draft beat-by-beat script & keyterms",
      model: "sarvam-105b",
      status: "pending",
    },
    {
      id: "critique",
      label: "Audit hook, clarity & audience fit",
      model: "sarvam-prism",
      status: "pending",
    },
    {
      id: "refine",
      label: "Self-correct weak lines",
      model: "sarvam-105b",
      status: "pending",
    },
    ...(needsTranslation
      ? [
          {
            id: "localize",
            label: `Localize script to ${input.language}`,
            model: "mayura:v1",
            status: "pending" as const,
          },
        ]
      : []),
  ];

  const tracker = createStepTracker(initialSteps, emit);

  // Step 1: Plan
  tracker.start("plan", `Mapping a ${targetMinutes}-min talk for ${audience}`);
  const goalText = input.goal.trim();
  const docSnippet = (input.documentText || "").trim().slice(0, 6000);
  const seedPoints = (input.expectedKeyPoints || []).filter(Boolean).slice(0, 6);
  const seedKeyterms = extractKeyterms(
    [goalText, ...seedPoints, docSnippet.slice(0, 1200)],
    18
  );
  tracker.finish(
    "plan",
    "done",
    `Target ~${targetWords} words · ${seedKeyterms.length} seed terms`
  );

  // Step 2: Draft with Sarvam 105B
  tracker.start("draft", "Writing speakable beats with hook & callback");
  const draftPrompt = `You are Sarvam Cowork, the AI Executive Producer inside Vakta Studio.
Build a tight, speakable ${targetMinutes}-minute script (~${targetWords} words total) for a speaker.

GOAL / TOPIC: "${goalText || `Fresh high-impact ${input.domain} talk`}"
DOMAIN: "${input.domain}"
TARGET AUDIENCE: "${audience}"
${seedPoints.length > 0 ? `POINTS TO INCLUDE:\n${seedPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}` : ""}
${docSnippet ? `SOURCE DOCUMENT CONTEXT (ground facts here):\n"""\n${docSnippet}\n"""` : ""}

SCRIPT RULES:
1. Write 5 to 7 crisp lines tailored for the EAR (natural spoken rhythm, zero robotic filler).
2. Line 1 ("hook"): Open with tension, a striking number, a question, or a bold claim — NEVER "Today I'm going to talk about...".
3. Include "context", "point", "example" (vivid concrete analogy or number), and finish with a punchy "close" (callback or CTA).
4. Each line needs a 2-4 word "cue" for the Studio Teleprompter.
5. Extract 6 to 12 domain-specific "keyterms" (acronyms, names, technical terms) that Saaras v4 STT should listen for.

Return ONLY valid JSON:
{
  "title": "Compelling talk title (max 10 words)",
  "prompt": "1 sentence coaching cue for how to deliver this",
  "throughline": "Single central message (max 15 words)",
  "expectedKeyPoints": ["4 to 5 substantive points the speaker must hit"],
  "keyterms": ["term1", "term2"],
  "lines": [
    { "beat": "hook|context|point|example|close", "cue": "2-4 word cue", "text": "Spoken line text" }
  ]
}`;

  const draftRes = await client.chat.completions({
    model: "sarvam-105b",
    messages: [{ role: "user", content: draftPrompt }],
    temperature: 0.65,
    reasoning_effort: "low",
    max_tokens: 2400,
    response_format: { type: "json_object" },
  });

  const draftRaw = draftRes.choices[0]?.message?.content ?? "";
  const draft = extractJsonBlock<RawDraftPayload>(draftRaw);

  let title = (draft.title || goalText || "Studio Speaking Session").trim();
  let prompt = (
    draft.prompt ||
    `Deliver this clearly as if speaking directly to ${audience}.`
  ).trim();
  let throughline = (draft.throughline || title).trim();
  let expectedKeyPoints = Array.isArray(draft.expectedKeyPoints)
    ? draft.expectedKeyPoints.map(String).map((s) => s.trim()).filter(Boolean).slice(0, 5)
    : seedPoints;
  let lines: StudioScriptLine[] = Array.isArray(draft.lines)
    ? draft.lines
        .map((l, idx) => {
          const text = String(l.text || "").trim();
          if (!text) return null;
          return {
            id: `cw-${Date.now()}-${idx + 1}`,
            beat: normalizeBeat(l.beat),
            cue: String(l.cue || toThreeWordOutline(text)).trim(),
            text,
            estimatedSeconds: estimateLineSeconds(text),
          } as StudioScriptLine;
        })
        .filter((x): x is StudioScriptLine => Boolean(x))
    : [];

  if (lines.length === 0) {
    throw new Error("Sarvam Cowork could not draft script lines.");
  }

  const mergedKeyterms = extractKeyterms(
    [
      ...(Array.isArray(draft.keyterms) ? draft.keyterms.map(String) : []),
      ...seedKeyterms,
      title,
      ...expectedKeyPoints,
    ],
    20
  );

  tracker.finish(
    "draft",
    "done",
    `${lines.length} beats drafted · ${mergedKeyterms.length} keyterms`
  );

  // Step 3: Self-Critique Gate with Sarvam Prism
  tracker.start("critique", "Scoring hook, clarity & audience resonance");
  const scriptJoined = lines
    .map((l, i) => `${i + 1}. [${l.beat}] ${l.text}`)
    .join("\n");

  const rubricLabels = [
    "Poor: weak, flat, or generic",
    "Developing: clear flaws need rewrite",
    "Competent: usable baseline",
    "Strong: crisp and engaging",
    "Exemplary: memorable and audience-ready",
  ];

  let prismCheck: CoworkPrismCheck = {
    hookStrength: 75,
    clarity: 78,
    audienceFit: 76,
    wastedOpening: false,
    confidence: 0.7,
    selfCorrected: false,
  };

  try {
    const prismRes = await client.decisions.create({
      model: "sarvam-prism",
      state: {
        audience,
        domain: input.domain,
        title,
        throughline,
        script: scriptJoined,
      },
      questions: {
        hookStrength: {
          type: "score",
          instructions: "Rate the opening line's ability to immediately hook the target audience.",
          criteria: rubricLabels,
        },
        clarity: {
          type: "score",
          instructions: "Rate spoken clarity, conciseness, and ease of reading aloud.",
          criteria: rubricLabels,
        },
        audienceFit: {
          type: "score",
          instructions: `Rate how specifically this script speaks to "${audience}".`,
          criteria: rubricLabels,
        },
        wastedOpening: {
          type: "noul",
          instructions: "Does line 1 contain throat-clearing filler like 'Today I will talk about'?",
        },
      },
    });

    const a = prismRes.answers;
    const hookScore =
      a.hookStrength?.type === "score"
        ? mapPrismScoreToHundred(a.hookStrength.score, rubricLabels.length - 1)
        : 75;
    const clarityScore =
      a.clarity?.type === "score"
        ? mapPrismScoreToHundred(a.clarity.score, rubricLabels.length - 1)
        : 78;
    const fitScore =
      a.audienceFit?.type === "score"
        ? mapPrismScoreToHundred(a.audienceFit.score, rubricLabels.length - 1)
        : 76;
    const wasted =
      a.wastedOpening?.type === "noul" ? a.wastedOpening.noul >= 0.5 : false;
    const confs = [
      a.hookStrength?.type === "score" ? a.hookStrength.confidence : 0.7,
      a.clarity?.type === "score" ? a.clarity.confidence : 0.7,
      a.audienceFit?.type === "score" ? a.audienceFit.confidence : 0.7,
    ];
    prismCheck = {
      hookStrength: hookScore,
      clarity: clarityScore,
      audienceFit: fitScore,
      wastedOpening: wasted,
      confidence: Number((confs.reduce((s, c) => s + c, 0) / confs.length).toFixed(2)),
      selfCorrected: false,
    };
    tracker.finish(
      "critique",
      wasted || hookScore < 70 || clarityScore < 70 || fitScore < 70
        ? "warning"
        : "done",
      `Hook ${hookScore} · Clarity ${clarityScore} · Fit ${fitScore}`
    );
  } catch (err) {
    console.warn("[cowork-prep] Prism self-critique skipped:", err);
    tracker.finish("critique", "warning", "Prism skipped — keeping 105B draft");
  }

  // Step 4: Autonomous Self-Correction Loop
  const shouldRefine =
    prismCheck.wastedOpening ||
    prismCheck.hookStrength < 72 ||
    prismCheck.clarity < 72 ||
    prismCheck.audienceFit < 72;

  if (shouldRefine) {
    tracker.start("refine", "Rewriting weak beats flagged by Sarvam Prism");
    try {
      const weaknesses: string[] = [];
      if (prismCheck.wastedOpening) weaknesses.push("Line 1 wastes words with throat-clearing");
      if (prismCheck.hookStrength < 72) weaknesses.push(`Hook scored ${prismCheck.hookStrength}/100`);
      if (prismCheck.clarity < 72) weaknesses.push(`Clarity scored ${prismCheck.clarity}/100`);
      if (prismCheck.audienceFit < 72) weaknesses.push(`Audience fit for "${audience}" scored ${prismCheck.audienceFit}/100`);

      const refinePrompt = `You are Sarvam Cowork performing a self-correction pass.
Sarvam Prism flagged these weaknesses in your draft for "${audience}":
- ${weaknesses.join("\n- ")}

CURRENT SCRIPT:
${scriptJoined}

Rewrite ONLY the weak lines (keeping the same beat count and factual core) so the opening hooks immediately, sentences are crisper aloud, and examples resonate directly with "${audience}".

Return ONLY valid JSON:
{
  "revisionNote": "1 crisp sentence explaining what you tightened",
  "throughline": "Sharpened central message (max 15 words)",
  "lines": [
    { "beat": "hook|context|point|example|close", "cue": "2-4 word cue", "text": "Refined line text" }
  ]
}`;

      const refineRes = await client.chat.completions({
        model: "sarvam-105b",
        messages: [{ role: "user", content: refinePrompt }],
        temperature: 0.45,
        reasoning_effort: "low",
        max_tokens: 2048,
        response_format: { type: "json_object" },
      });
      const refined = extractJsonBlock<RawRefinedPayload>(
        refineRes.choices[0]?.message?.content ?? ""
      );
      if (Array.isArray(refined.lines) && refined.lines.length >= 3) {
        lines = refined.lines
          .map((l, idx) => {
            const text = String(l.text || "").trim();
            if (!text) return null;
            return {
              id: `cw-${Date.now()}-${idx + 1}`,
              beat: normalizeBeat(l.beat),
              cue: String(l.cue || toThreeWordOutline(text)).trim(),
              text,
              estimatedSeconds: estimateLineSeconds(text),
            } as StudioScriptLine;
          })
          .filter((x): x is StudioScriptLine => Boolean(x));
        if (refined.throughline?.trim()) {
          throughline = refined.throughline.trim();
        }
        prismCheck.selfCorrected = true;
        prismCheck.revisionNote =
          refined.revisionNote?.trim() || "Tightened hook and audience phrasing.";
        tracker.finish("refine", "refined", prismCheck.revisionNote);
      } else {
        tracker.finish("refine", "done", "Draft retained after review");
      }
    } catch (refErr) {
      console.warn("[cowork-prep] Self-correction skipped:", refErr);
      tracker.finish("refine", "warning", "Refinement skipped; using draft");
    }
  } else {
    tracker.start("refine", "Verifying final beat pacing");
    prismCheck.revisionNote = "Passed Prism audit on first draft — no rewrite needed.";
    tracker.finish("refine", "done", "Passed Prism audit on first pass");
  }

  let outlinePoints = lines.slice(0, 5).map((l) => l.cue || toThreeWordOutline(l.text));
  let translationSource: "mayura:v1" | undefined;

  // Step 5: Optional Mayura Localization
  if (needsTranslation) {
    tracker.start("localize", `Translating ${lines.length} beats via Mayura v1`);
    try {
      const [tTitle, tPrompt, tThroughline, tKeys, tLinesText, tCues] =
        await Promise.all([
          translateTextChunked(client, title, input.language, "en-IN"),
          translateTextChunked(client, prompt, input.language, "en-IN"),
          translateTextChunked(client, throughline, input.language, "en-IN"),
          Promise.all(
            expectedKeyPoints.map((kp) =>
              translateTextChunked(client, kp, input.language, "en-IN")
            )
          ),
          Promise.all(
            lines.map((l) =>
              translateTextChunked(client, l.text, input.language, "en-IN")
            )
          ),
          Promise.all(
            lines.map((l) =>
              translateTextChunked(
                client,
                l.cue || toThreeWordOutline(l.text),
                input.language,
                "en-IN"
              )
            )
          ),
        ]);

      title = tTitle;
      prompt = tPrompt;
      throughline = tThroughline;
      expectedKeyPoints = tKeys;
      lines = lines.map((l, i) => ({
        ...l,
        text: tLinesText[i] || l.text,
        cue: tCues[i] || l.cue,
      }));
      outlinePoints = tCues.slice(0, 5);
      translationSource = "mayura:v1";
      tracker.finish("localize", "done", `Localized to ${input.language}`);
    } catch (trErr) {
      console.warn("[cowork-prep] Mayura translation skipped:", trErr);
      tracker.finish("localize", "warning", "Translation skipped — kept English");
    }
  }

  const artifact: CoworkPrepArtifact = {
    id: `cowork-${Date.now()}`,
    title,
    prompt,
    throughline,
    audience,
    domain: input.domain,
    language: input.language,
    lines,
    expectedKeyPoints,
    outlinePoints,
    keyterms: mergedKeyterms,
    prismCheck,
    steps: tracker.steps.map((s) => ({ ...s })),
    ...(input.documentName ? { sourceDocumentName: input.documentName } : {}),
    ...(translationSource ? { translationSource } : {}),
    createdAt: new Date().toISOString(),
  };

  emit?.({ type: "artifact", artifact });
  emit?.({ type: "done" });
  return artifact;
}

export interface StudioAnalysisInput {
  audioBuffer?: Buffer;
  filename?: string;
  contentType?: string;
  topicTitle: string;
  topicPrompt: string;
  domain: DomainId;
  template: RecordingTemplateId;
  screenMode: ScreenMode;
  languageCode: SpeechLanguage;
  expectedKeyPoints: string[];
  keyterms?: string[];
  acoustic: AcousticMetrics;
}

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

/**
 * Unified Sarvam Analysis Pipeline powering BOTH `/api/analyze` and
 * `/api/studio/analyze-stream` (SSE).
 */
export async function runStudioAnalysisPipeline(
  input: StudioAnalysisInput,
  emit?: CoworkEmitter
): Promise<AnalysisScorecard> {
  const client = getSarvamClient();
  const acoustic: AcousticMetrics = { ...input.acoustic };
  const keytermsUsed = extractKeyterms(
    [
      ...(input.keyterms || []),
      input.topicTitle,
      ...input.expectedKeyPoints,
      input.topicPrompt,
    ],
    24
  );

  const initialSteps: CoworkStep[] = [
    {
      id: "stt",
      label: "Verbatim transcription & word timestamps",
      model: "saaras:v4",
      status: "pending",
    },
    {
      id: "metrics",
      label: "Acoustic prosody & caption sync",
      model: "vakta-dsp",
      status: "pending",
    },
    {
      id: "critic",
      label: "Rhetoric, structure & evidence audit",
      model: "sarvam-105b",
      status: "pending",
    },
    {
      id: "prism",
      label: "Calibrated rubric & hook classification",
      model: "sarvam-prism",
      status: "pending",
    },
    {
      id: "directors_cut",
      label: "Generate Director's Cut script",
      model: "sarvam-105b",
      status: "pending",
    },
  ];

  const tracker = createStepTracker(initialSteps, emit);

  // Step 1: Saaras v4 STT with keyterms + word-level timestamps
  tracker.start(
    "stt",
    keytermsUsed.length > 0
      ? `Biased with ${keytermsUsed.length} topic keyterms`
      : "Transcribing verbatim speech"
  );

  let transcript = "";
  let detectedLanguage: string | undefined;
  let detectedLanguageConfidence: number | undefined;
  let wordTimestamps: WordTimestampCue[] | undefined;

  if (input.audioBuffer && input.audioBuffer.length > 0) {
    const sttRes = await transcribeAudioWithBatchFallback(client, {
      buffer: input.audioBuffer,
      filename: input.filename || "vakta-recording.webm",
      contentType: input.contentType,
      durationSeconds: acoustic.durationSeconds,
      model: "saaras:v4",
      mode: "verbatim",
      languageCode: "unknown",
      keyterms: keytermsUsed,
      timestampGranularity: "word",
    });

    transcript = sttRes.transcript?.trim() || "";
    detectedLanguage = sttRes.language_code ?? undefined;
    detectedLanguageConfidence =
      typeof sttRes.language_probability === "number"
        ? sttRes.language_probability
        : undefined;
    if (Array.isArray(sttRes.words) && sttRes.words.length > 0) {
      wordTimestamps = sttRes.words.map((w) => ({
        text: w.text,
        start: typeof w.start === "number" ? w.start : null,
        end: typeof w.end === "number" ? w.end : null,
      }));
    }
  }

  const hasClearSpeech = transcript.length > 0;
  if (!hasClearSpeech) {
    transcript =
      "No clear speech was detected in the recording. Please check your microphone input and try again.";
  }

  tracker.finish(
    "stt",
    hasClearSpeech ? "done" : "warning",
    hasClearSpeech
      ? `${detectedLanguage ?? "auto"}${wordTimestamps ? ` · ${wordTimestamps.length} timed words` : ""}`
      : "No clear speech detected"
  );

  // Step 2: Acoustic & linguistic metrics + word-synced SRT captions
  tracker.start("metrics", "Computing WPM, fillers, pauses & SRT captions");
  const ling = computeTranscriptMetrics(transcript, acoustic.durationSeconds);
  const wordCount = hasClearSpeech ? ling.wordCount : 0;
  if (acoustic.durationSeconds > 0 && wordCount > 2) {
    acoustic.wpm = Math.round((wordCount / acoustic.durationSeconds) * 60);
  }
  acoustic.fillerRatePerMin = hasClearSpeech ? ling.fillerRatePerMin : 0;
  acoustic.fillerPercentage = hasClearSpeech ? ling.fillerPercentage : 0;

  const captionsSrt = hasClearSpeech
    ? buildSrtFromWords(wordTimestamps, transcript, acoustic.durationSeconds)
    : "";

  tracker.finish(
    "metrics",
    "done",
    `${acoustic.wpm} WPM · ${ling.fillerCount} fillers${captionsSrt ? " · SRT ready" : ""}`
  );

  // Step 3: Sarvam 105B Craft Critic
  tracker.start("critic", "Evaluating throughline, hook, structure & depth");
  const evalPrompt = `You are Vakta's master speaking coach and calibrated rubric evaluator (Sarvam 105B + Prism), trained on TED curation (Chris Anderson), Nancy Duarte's Sparkline, Toastmasters Pathways, and psycholinguistic prosody research.

TOPIC: "${input.topicTitle}" (Domain: ${input.domain})
${input.topicPrompt ? `PROMPT GIVEN TO SPEAKER:\n${input.topicPrompt}\n` : ""}EXPECTED KEY POINTS (CONCEPTS TO CONVEY, NOT EXACT KEYWORDS):
${input.expectedKeyPoints.map((p, i) => `${i + 1}. ${p}`).join("\n")}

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

CRITICAL EVALUATION RULES:
1. STRICT SUBSTANCE BAR FOR TICKING KEY POINTS: Only tick a key point in "topicsCovered.covered" if the speaker provided ENOUGH RELEVANT SUBSTANCE (what it is, how it works, or why it matters).
2. DO NOT TICK PASSING MENTIONS OR BUZZWORDS.
3. REQUIRE EVIDENCE FOR EVERY TICKED POINT in "topicsCovered.coveredEvidence".
4. OFF-TOPIC OR EMPTY SPEECH: Keep "covered" empty ([]) and score honestly low (0-25).
5. THROUGHLINE (TED Rule): Extract implied central spine (ideal ≤ 15 words).
6. HOOK: Classify among ["curiosity-gap","statistic","story","question","bold-claim","what-if","throat-clearing","none"].
7. STRUCTURE: Classify among ["PREP","Pyramid / BLUF","Rule of Three","What–So What–Now What","Sparkline","Unstructured"].
8. CLOSING: Classify among ["callback","call-to-action","quotable-line","summary","trail-off","abrupt"].
9. RHETORIC: Score concreteness (0-100), list devices used, and Ethos/Pathos/Logos balance.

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
    "onTopicVerdict": "Short verdict",
    "semanticDepthScore": 0-100,
    "conceptualAccuracy": "1-2 sentences evaluating the 'why' and 'how'.",
    "offTopicOrBuzzwordWarning": "Optional 1 sentence warning or empty string."
  },
  "throughline": {
    "statement": "Speaker's implied central spine in one crisp sentence",
    "wordCount": integer,
    "isFocused": true/false,
    "tangentNote": "Optional 1 sentence note if speaker drifted off-spine"
  },
  "hookAnalysis": {
    "type": "curiosity-gap|statistic|story|question|bold-claim|what-if|throat-clearing|none",
    "verdict": "Short verdict",
    "openLoopClosed": true/false,
    "wastedOpeningWords": true/false,
    "feedback": "1 concise sentence evaluating the first 15-30 seconds."
  },
  "structureAnalysis": {
    "frameworkDetected": "PREP|Pyramid / BLUF|Rule of Three|What–So What–Now What|Sparkline|Unstructured",
    "signpostCount": integer,
    "signpostsFound": ["First", "However"],
    "sparklineContrast": "1 sentence on 'What Is' vs 'What Could Be' tension.",
    "flowFeedback": "1 concise sentence on transitions and logical progression."
  },
  "closingAnalysis": {
    "type": "callback|call-to-action|quotable-line|summary|trail-off|abrupt",
    "verdict": "Short verdict",
    "feedback": "1 concise sentence evaluating the final 15-20 seconds."
  },
  "rhetoric": {
    "concretenessScore": 0-100,
    "hedgingWordCount": integer,
    "hedgingWordsFound": ["basically"],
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
    "fillerWordsFound": ["um", "like"],
    "rewrites": [
      { "youSaid": "exact short quote", "betterPhrasing": "crisper phrasing", "reason": "brief reason" }
    ]
  },
  "actionableImprovements": ["fix #1", "fix #2", "fix #3"],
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

  // Guard against ticking key points without evidence or speech
  if (!hasClearSpeech || wordCount < 10) {
    evalData.topicsCovered = {
      covered: [],
      missed: input.expectedKeyPoints,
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

  tracker.finish(
    "critic",
    "done",
    `${evalData.topicsCovered.covered.length}/${input.expectedKeyPoints.length || evalData.topicsCovered.covered.length} points verified`
  );

  // Step 4: Sarvam Prism calibrated rubric
  tracker.start("prism", "Calibrating 4 rubric dimensions & narrative craft");
  const rubricLabels = [
    "Poor: unclear, off-topic, or severely lacking",
    "Developing: major gaps and weak execution",
    "Competent: solid baseline with noticeable flaws",
    "Strong: clear, well-executed, and substantive",
    "Exemplary: crisp, engaging, and highly effective",
  ];

  let prismSource: "sarvam-prism" | "sarvam-105b" = "sarvam-105b";
  if (hasClearSpeech && wordCount >= 10) {
    try {
      const prismRes = await client.decisions.create({
        model: "sarvam-prism",
        state: {
          topicTitle: input.topicTitle,
          domain: input.domain,
          expectedKeyPoints: input.expectedKeyPoints,
          acoustic: {
            durationSeconds: acoustic.durationSeconds,
            wpm: acoustic.wpm,
            pauseRatio: Number(acoustic.pauseRatio.toFixed(2)),
            pitchModulation: acoustic.pitchModulation,
            fillerRatePerMin: acoustic.fillerRatePerMin ?? 0,
          },
          transcript,
        },
        questions: {
          onTopic: {
            type: "noul",
            instructions:
              "Is the speaker genuinely on-topic with meaningful substance rather than vague buzzwords or off-topic remarks?",
          },
          hookType: {
            type: "choice",
            instructions:
              "Which opening hook type best describes the first 15-30 seconds of the transcript?",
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
      if (answers.hookType?.type === "choice" && evalData.hookAnalysis) {
        evalData.hookAnalysis.type = answers.hookType.choice as HookType;
      }
      if (answers.wastedOpening?.type === "noul" && evalData.hookAnalysis) {
        evalData.hookAnalysis.wastedOpeningWords = answers.wastedOpening.noul >= 0.5;
      }
      if (answers.closingType?.type === "choice" && evalData.closingAnalysis) {
        evalData.closingAnalysis.type = answers.closingType.choice as ClosingType;
      }
      if (answers.framework?.type === "choice" && structureAnalysis) {
        structureAnalysis.frameworkDetected = answers.framework.choice as StructureFramework;
      }
      if (answers.onTopic?.type === "noul" && evalData.topicEvaluation) {
        if (answers.onTopic.noul < 0.35 && !evalData.topicEvaluation.offTopicOrBuzzwordWarning) {
          evalData.topicEvaluation.offTopicOrBuzzwordWarning = `Sarvam Prism flagged low on-topic confidence (${Math.round(answers.onTopic.noul * 100)}%). Add concrete explanations tied directly to the prompt.`;
        }
      }

      const dimensionMap = [
        { key: "rubricClarity", dimension: "Clarity" },
        { key: "rubricStructure", dimension: "Structure" },
        { key: "rubricTopicDepth", dimension: "Topic Depth" },
        { key: "rubricDelivery", dimension: "Delivery" },
      ];
      const existingByDim = new Map(
        (evalData.prismRubric || []).map((r) => [r.dimension.toLowerCase(), r])
      );
      evalData.prismRubric = dimensionMap.map(({ key, dimension }) => {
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
      prismSource = "sarvam-prism";
      tracker.finish("prism", "done", "Calibrated by sarvam-prism");
    } catch (prismErr) {
      console.warn("[sarvam-cowork] Prism calibration skipped:", prismErr);
      tracker.finish("prism", "warning", "Prism skipped — using 105B rubric");
    }
  } else {
    tracker.finish("prism", "warning", "Skipped (insufficient speech)");
  }

  // Step 5: Director's Cut Line-by-Line Upgrade for Content Studio Line Editor
  let directorsCutLines: StudioScriptLine[] | undefined;
  if (hasClearSpeech && wordCount >= 12) {
    tracker.start("directors_cut", "Building upgraded lines for Content Studio");
    try {
      const dcPrompt = `You are Sarvam Cowork producing a "Director's Cut" upgrade of a speaker's take so they can polish & re-record line-by-line in Vakta Content Studio.

TOPIC: "${input.topicTitle}"
ORIGINAL TRANSCRIPT:
"""
${transcript.slice(0, 2600)}
"""
MISSED POINTS TO WEAVE IN:
${(evalData.topicsCovered.missed || []).slice(0, 3).map((m) => `- ${m}`).join("\n") || "- None"}
TOP FIXES:
${(evalData.actionableImprovements || []).slice(0, 3).map((t) => `- ${t}`).join("\n")}

Write 4 to 6 upgraded, natural spoken lines (same language as the transcript: ${input.languageCode}) that keep the speaker's authentic ideas while fixing the hook, cutting fillers, weaving in missed points, and ending on a memorable line.

Return ONLY valid JSON:
{
  "lines": [
    { "beat": "hook|context|point|example|close", "cue": "2-4 word cue", "text": "Upgraded spoken line" }
  ]
}`;

      const dcRes = await client.chat.completions({
        model: "sarvam-105b",
        messages: [{ role: "user", content: dcPrompt }],
        temperature: 0.5,
        reasoning_effort: "low",
        max_tokens: 1800,
        response_format: { type: "json_object" },
      });
      const parsedDc = extractJsonBlock<{
        lines?: { beat?: string; cue?: string; text?: string }[];
      }>(dcRes.choices[0]?.message?.content ?? "");
      if (Array.isArray(parsedDc.lines) && parsedDc.lines.length > 0) {
        directorsCutLines = parsedDc.lines
          .map((l, idx) => {
            const text = String(l.text || "").trim();
            if (!text) return null;
            return {
              id: `dc-${Date.now()}-${idx + 1}`,
              beat: normalizeBeat(l.beat),
              cue: String(l.cue || toThreeWordOutline(text)).trim(),
              text,
              estimatedSeconds: estimateLineSeconds(text),
            } as StudioScriptLine;
          })
          .filter((x): x is StudioScriptLine => Boolean(x))
          .slice(0, 7);
      }
      tracker.finish(
        "directors_cut",
        "done",
        directorsCutLines
          ? `${directorsCutLines.length} upgraded beats ready`
          : "Skipped"
      );
    } catch (dcErr) {
      console.warn("[sarvam-cowork] Director's Cut skipped:", dcErr);
      tracker.finish("directors_cut", "warning", "Director's Cut skipped");
    }
  } else {
    tracker.start("directors_cut", "Skipping (insufficient speech)");
    tracker.finish("directors_cut", "warning", "Skipped (record a longer take)");
  }

  // Deterministic score reconciliation
  const totalExpectedPoints =
    input.expectedKeyPoints.length > 0
      ? input.expectedKeyPoints.length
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
    domain: input.domain,
    topicTitle: input.topicTitle,
    template: input.template,
    screenMode: input.screenMode,
    languageCode: input.languageCode,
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
    ...(wordTimestamps ? { wordTimestamps } : {}),
    ...(captionsSrt ? { captionsSrt } : {}),
    ...(keytermsUsed.length > 0 ? { keytermsUsed } : {}),
    ...(directorsCutLines && directorsCutLines.length > 0
      ? { directorsCutLines }
      : {}),
    coworkSteps: tracker.steps.map((s) => ({ ...s })),
  };

  emit?.({ type: "scorecard", scorecard });
  emit?.({ type: "done" });
  return scorecard;
}
