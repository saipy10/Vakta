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
  | "tech-blueprint"
  | "tech-terminal"
  | "finance-ticker"
  | "finance-ledger"
  | "product-launch"
  | "product-wireframe"
  | "leadership-spotlight"
  | "leadership-editorial"
  | "science-lab"
  | "science-orbit"
  | "custom-studio"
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
}
