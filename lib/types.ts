export type DomainId =
  | "tech"
  | "finance"
  | "product"
  | "leadership"
  | "science"
  | "custom";

export type SpeechLanguage =
  | "en-IN"
  | "hi-IN"
  | "mr-IN"
  | "bn-IN"
  | "gu-IN"
  | "kn-IN"
  | "ml-IN"
  | "od-IN"
  | "pa-IN"
  | "ta-IN"
  | "te-IN";

export type CharacterId = "kabir" | "ritu" | "vikram" | "kavya";

export interface DomainInfo {
  id: DomainId;
  label: string;
  shortLabel: string;
  accentColor: string;
  description: string;
}

export interface StudyBrief {
  coreConcept: string;
  keySubTopics: string[];
  analogy: string;
  readingAngles: string[];
}

export interface WordTimestampCue {
  text: string;
  start: number | null;
  end: number | null;
}

export type ScriptBeat = "hook" | "context" | "point" | "example" | "close";

export interface StudioScriptLine {
  id: string;
  text: string;
  beat?: ScriptBeat;
  cue?: string;
  estimatedSeconds?: number;
  startSec?: number | null;
  endSec?: number | null;
  audioBase64?: string;
  audioMimeType?: string;
  voiceLabel?: string;
}

export type CoworkStepStatus = "pending" | "running" | "done" | "refined" | "warning" | "error";

export interface CoworkStep {
  id: string;
  label: string;
  model: string;
  status: CoworkStepStatus;
  detail?: string;
  durationMs?: number;
}

export interface CoworkPrismCheck {
  hookStrength: number; // 0-100
  clarity: number; // 0-100
  audienceFit: number; // 0-100
  wastedOpening: boolean;
  confidence: number; // 0-1
  selfCorrected: boolean;
  revisionNote?: string;
}

export interface CoworkPrepArtifact {
  id: string;
  title: string;
  prompt: string;
  throughline: string;
  audience: string;
  domain: DomainId;
  language: SpeechLanguage;
  lines: StudioScriptLine[];
  expectedKeyPoints: string[];
  outlinePoints: string[];
  keyterms: string[];
  prismCheck?: CoworkPrismCheck;
  steps: CoworkStep[];
  sourceDocumentName?: string;
  translationSource?: "mayura:v1";
  createdAt: string;
}

export interface SavedVoiceSummary {
  id: string;
  name: string;
  language: string;
  gender?: string;
  descriptor?: string;
  status: string;
  source: string;
  createdAt: string;
  sampleDurationSeconds?: number;
}

export interface DubbingExportArtifact {
  id: string;
  exportType: string;
  targetLanguage: string;
  status: string;
  isStale: boolean;
  downloadUrl?: string;
}

export interface DubbingJobRecord {
  jobId: string;
  jobName: string;
  srcLang: string;
  targetLangs: string[];
  register: string;
  voiceCloning: boolean;
  exportOptions: string[];
  status: string;
  progress: number;
  currentStepLabel?: string;
  errorMessage?: string;
  exports: DubbingExportArtifact[];
  createdAt: string;
}

export interface PronunciationDictSummary {
  id: string;
  pronunciations: Record<string, Record<string, string>>;
  wordCount: number;
}

export interface TopicItem {
  id: string;
  domain: DomainId;
  title: string;
  prompt: string;
  estimatedMinutes: number;
  expectedKeyPoints: string[];
  outlinePoints?: string[];
  studyBrief?: StudyBrief;
  language?: SpeechLanguage;
  sourceDocumentName?: string;
  sourceDocumentPages?: number;
  translationSource?: "mayura:v1";
  scriptLines?: StudioScriptLine[];
  keyterms?: string[];
  audience?: string;
  throughline?: string;
}

export type ScreenMode = "mobile" | "laptop";

export type RecordingTemplateId =
  | "pip"
  | "cue-card"
  | "split"
  | "minimal"
  | "cinema-letterbox"
  | "gradient-aura"
  | "retro-camcorder"
  | "kraft-paper"
  | "custom-polaroid";

export interface AcousticMetrics {
  durationSeconds: number;
  wpm: number;
  pauseRatio: number; // 0 to 1
  volumeVariance: number; // 0 to 100
  pitchModulation: number; // 0 to 100
  averageRms: number;
  silenceCount: number;
  // Research-backed prosody extensions (optional for backward compatibility)
  pitchRangeSemitones?: number;
  pitchStdSemitones?: number;
  volumeRangeDb?: number;
  microPauseCount?: number; // 0.2s - 0.5s
  macroPauseCount?: number; // 1.0s - 2.0s
  awkwardPauseCount?: number; // > 2.5s
  uptalkRatio?: number; // 0 to 1 rising utterance endings
  paceSwingRatio?: number; // 0 to 100 windowed energy/cadence dynamics
  fillerRatePerMin?: number;
  fillerPercentage?: number; // 0 to 100 % of words
}

export interface GrammarRewrite {
  youSaid: string;
  betterPhrasing: string;
  reason: string;
}

export interface PrismRubricDimension {
  dimension: string;
  score: number; // 0 to 100
  confidence: number; // 0 to 1
  rationale: string;
}

export interface TopicEvaluation {
  onTopicVerdict: string;
  semanticDepthScore: number; // 0 to 100
  conceptualAccuracy: string;
  offTopicOrBuzzwordWarning?: string;
}

export type ToastmastersBand =
  | "Developing"
  | "Emerging"
  | "Accomplished"
  | "Excels"
  | "Exemplary";

export type HookType =
  | "curiosity-gap"
  | "statistic"
  | "story"
  | "question"
  | "bold-claim"
  | "what-if"
  | "throat-clearing"
  | "none";

export type StructureFramework =
  | "PREP"
  | "Pyramid / BLUF"
  | "Rule of Three"
  | "What–So What–Now What"
  | "Sparkline"
  | "Unstructured";

export type ClosingType =
  | "callback"
  | "call-to-action"
  | "quotable-line"
  | "summary"
  | "trail-off"
  | "abrupt";

export interface ThroughlineAnalysis {
  statement: string;
  wordCount: number;
  isFocused: boolean;
  tangentNote?: string;
}

export interface HookAnalysis {
  type: HookType;
  verdict: string;
  openLoopClosed: boolean;
  wastedOpeningWords: boolean;
  feedback: string;
}

export interface StructureAnalysis {
  frameworkDetected: StructureFramework;
  signpostCount: number;
  signpostsFound: string[];
  sparklineContrast: string;
  flowFeedback: string;
}

export interface ClosingAnalysis {
  type: ClosingType;
  verdict: string;
  feedback: string;
}

export interface RhetoricMetrics {
  concretenessScore: number; // 0 to 100
  lexicalDiversity?: number; // 0 to 100 (MATTR / TTR)
  avgSentenceLength?: number;
  hedgingWordCount: number;
  hedgingWordsFound: string[];
  hedgingPercentage?: number;
  devicesFound: string[];
  ethosPathosLogos: {
    ethos: number;
    pathos: number;
    logos: number;
    note: string;
  };
}

export interface AnalysisScorecard {
  id: string;
  createdAt: string;
  domain: DomainId;
  topicTitle: string;
  template: RecordingTemplateId;
  screenMode?: ScreenMode;
  languageCode?: SpeechLanguage;
  detectedLanguage?: string;
  detectedLanguageConfidence?: number;
  prismSource?: "sarvam-prism" | "sarvam-105b";
  isDemo?: boolean;
  characterId?: CharacterId;
  audience?: string;
  scriptLines?: string[];
  whatsLacking?: string[];
  transcript: string;
  acoustic: AcousticMetrics;
  scores: {
    voiceModulation: number;
    topicsCovered: number;
    pointFraming: number;
    grammarAndClarity: number;
    overallReadiness: number;
  };
  toastmastersBand?: ToastmastersBand;
  topicsCovered: {
    covered: string[];
    missed: string[];
    coveredEvidence?: { point: string; evidence: string }[];
  };
  topicEvaluation?: TopicEvaluation;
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
    rewrites: GrammarRewrite[];
  };
  actionableImprovements: string[];
  prismRubric: PrismRubricDimension[];
  coachSummaryText: string;
  coachAudioBase64?: string;
  // Enhanced Sarvam Content Studio & Cowork metadata (optional for backward compat)
  wordTimestamps?: WordTimestampCue[];
  captionsSrt?: string;
  keytermsUsed?: string[];
  directorsCutLines?: StudioScriptLine[];
  coworkSteps?: CoworkStep[];
}
