import { AnalysisScorecard, DomainId, DomainInfo } from "./types";

export const DOMAINS: DomainInfo[] = [
  {
    id: "tech",
    label: "Tech & System Design",
    shortLabel: "Tech & Systems",
    accentColor: "#3D5A80",
    description: "Architecture, distributed systems, APIs, and engineering tradeoffs.",
  },
  {
    id: "finance",
    label: "Finance & Economics",
    shortLabel: "Finance",
    accentColor: "#3A7D5C",
    description: "Markets, unit economics, inflation, compounding, and macro trends.",
  },
  {
    id: "product",
    label: "Product & Business",
    shortLabel: "Product",
    accentColor: "#D95D39",
    description: "Growth loops, prioritization, retention, and go-to-market strategy.",
  },
  {
    id: "leadership",
    label: "Communication & Leadership",
    shortLabel: "Leadership",
    accentColor: "#E09F3E",
    description: "Stakeholder alignment, difficult feedback, storytelling, and persuasion.",
  },
  {
    id: "science",
    label: "Science & Everyday Concepts",
    shortLabel: "Science",
    accentColor: "#3D5A80",
    description: "Explain complex natural, physics, or AI phenomena simply.",
  },
  {
    id: "custom",
    label: "Custom Topic",
    shortLabel: "Custom",
    accentColor: "#1E1B18",
    description: "Type any topic, interview question, or pitch you want to practice.",
  },
];

const OUTLINE_STOPWORDS = new Set([
  "a", "an", "the", "and", "or", "of", "to", "in", "on", "for", "with",
  "by", "as", "is", "are", "be", "been", "from", "that", "this", "it",
  "its", "at", "into", "over", "so", "than", "not", "only", "when", "if",
  "via", "your", "how", "why", "what", "who", "also", "about", "like",
  "vs", "can", "will", "should", "must",
]);

export function toThreeWordOutline(point: string): string {
  const trimmed = point.trim().replace(/[.,;:]+$/, "");
  const rawWords = trimmed.split(/\s+/).filter(Boolean);
  if (rawWords.length <= 3) {
    return rawWords.join(" ");
  }

  const stripParens = trimmed.replace(/\([^)]*\)/g, " ");
  const extract = (text: string): string[] =>
    text
      .replace(/[/\\|—–:,;."'`?!]/g, " ")
      .split(/\s+/)
      .map((w) => w.replace(/^[^a-zA-Z0-9]+|[^a-zA-Z0-9]+$/g, ""))
      .filter((w) => w.length > 0 && !OUTLINE_STOPWORDS.has(w.toLowerCase()));

  let words = extract(stripParens);
  if (words.length < 3) {
    words = extract(trimmed);
  }
  if (words.length === 0) {
    words = rawWords;
  }

  return words
    .slice(0, 3)
    .map((w, idx) => (idx === 0 ? w.charAt(0).toUpperCase() + w.slice(1) : w))
    .join(" ");
}

export function getOutlinePoints(topic: {
  expectedKeyPoints?: string[];
  outlinePoints?: string[];
}): string[] {
  if (Array.isArray(topic.outlinePoints) && topic.outlinePoints.length > 0) {
    return topic.outlinePoints.slice(0, 5).map(toThreeWordOutline);
  }
  if (Array.isArray(topic.expectedKeyPoints) && topic.expectedKeyPoints.length > 0) {
    return topic.expectedKeyPoints.slice(0, 5).map(toThreeWordOutline);
  }
  return [];
}

export function createDemoScorecard(): AnalysisScorecard {
  return {
    id: "demo-rate-limiter-01",
    createdAt: new Date().toISOString(),
    domain: "tech",
    topicTitle: "How Rate Limiting Protects APIs (Token Bucket vs. Sliding Window)",
    template: "pip",
    isDemo: true,
    transcript:
      "So today I want to explain why APIs need rate limiting. Basically, if one user or a bot sends thousands of requests per second, it can crash the whole server for everyone else. That's called the noisy-neighbor problem, and also DDoS protection. Um, there are two popular algorithms. First is Token Bucket, where you have a bucket of tokens that refills at a steady rate, so short bursts are allowed as long as tokens are available. Second is Sliding Window, which tracks timestamps in a rolling window so you don't get that weird boundary spike at the end of a minute. In distributed systems with multiple servers, we usually store counters in Redis using atomic scripts so all servers agree on the count, and when a limit is hit we return HTTP 429.",
    acoustic: {
      durationSeconds: 58,
      wpm: 142,
      pauseRatio: 0.16,
      volumeVariance: 74,
      pitchModulation: 78,
      averageRms: 0.18,
      silenceCount: 5,
      pitchRangeSemitones: 14.2,
      pitchStdSemitones: 4.1,
      volumeRangeDb: 8.6,
      microPauseCount: 6,
      macroPauseCount: 2,
      awkwardPauseCount: 0,
      uptalkRatio: 0.1,
      paceSwingRatio: 64,
      fillerRatePerMin: 2.1,
      fillerPercentage: 1.5,
    },
    scores: {
      voiceModulation: 79,
      topicsCovered: 92,
      pointFraming: 84,
      grammarAndClarity: 81,
      overallReadiness: 84,
    },
    toastmastersBand: "Excels",
    topicsCovered: {
      covered: [
        "Preventing abuse, DDoS, and noisy-neighbor exhaustion",
        "Token Bucket allows controlled bursts with steady refill",
        "Sliding Window avoids boundary spikes of fixed windows",
        "Distributed state using Redis atomic operations",
        "Returning HTTP 429 Too Many Requests",
      ],
      missed: ["Mentioning the Retry-After response header for polite client backoff"],
      coveredEvidence: [
        {
          point: "Preventing abuse, DDoS, and noisy-neighbor exhaustion",
          evidence: "Explained how one user or bot sending thousands of requests crashes servers for everyone.",
        },
        {
          point: "Token Bucket allows controlled bursts with steady refill",
          evidence: "Described steady token refill allowing short bursts while tokens remain.",
        },
        {
          point: "Sliding Window avoids boundary spikes of fixed windows",
          evidence: "Contrasted rolling timestamps against fixed-minute boundary spikes.",
        },
        {
          point: "Distributed state using Redis atomic operations",
          evidence: "Explained shared counters in Redis using atomic scripts across servers.",
        },
        {
          point: "Returning HTTP 429 Too Many Requests",
          evidence: "Explicitly noted returning HTTP 429 when limits are exceeded.",
        },
      ],
    },
    topicEvaluation: {
      onTopicVerdict: "On-topic with strong conceptual depth",
      semanticDepthScore: 90,
      conceptualAccuracy:
        "You explained the core mechanics of both algorithms in plain language, contrasted burst handling vs. boundary spikes, and connected distributed state to Redis atomicity.",
    },
    throughline: {
      statement: "Rate limiting protects shared APIs by balancing burst tolerance and strict accuracy.",
      wordCount: 12,
      isFocused: true,
      tangentNote: "",
    },
    hookAnalysis: {
      type: "bold-claim",
      verdict: "Clear problem-first opening with minor throat-clearing",
      openLoopClosed: true,
      wastedOpeningWords: true,
      feedback: "Good stakes immediately after 'Basically', though dropping the intro filler makes the first 5 seconds sharper.",
    },
    structureAnalysis: {
      frameworkDetected: "PREP",
      signpostCount: 4,
      signpostsFound: ["First", "Second", "In distributed systems", "when a limit is hit"],
      sparklineContrast: "Contrasts single-bot overload ('What Is') with smooth distributed Redis rate limiting ('What Could Be').",
      flowFeedback: "Smooth progression from problem to two algorithms, Redis scaling, and HTTP 429 response.",
    },
    closingAnalysis: {
      type: "abrupt",
      verdict: "Ended abruptly on implementation detail",
      feedback: "Add a crisp 1-sentence wrap-up contrasting when to choose Token Bucket over Sliding Window.",
    },
    rhetoric: {
      concretenessScore: 82,
      lexicalDiversity: 76,
      avgSentenceLength: 19.4,
      hedgingWordCount: 2,
      hedgingWordsFound: ["basically", "usually"],
      hedgingPercentage: 1.5,
      devicesFound: ["Contrast", "Analogy", "Concrete numbers"],
      ethosPathosLogos: {
        ethos: 78,
        pathos: 54,
        logos: 91,
        note: "Strong logical engineering explanation (Logos); add a brief real outage stake to heighten urgency (Pathos).",
      },
    },
    pointFraming: {
      introHook: "Clear problem-first hook explaining server overload and noisy neighbors.",
      logicalFlow: "Smooth progression: Problem → Two Algorithms → Distributed Redis → HTTP status.",
      examplesUsed: "Strong contrast between burst-friendly Token Bucket and boundary-safe Sliding Window.",
      conclusion: "Ended abruptly after HTTP 429 — add a 1-sentence wrap-up on tradeoff choice.",
    },
    grammarAndClarity: {
      fillerWordCount: 3,
      fillerWordsFound: ["Basically", "Um", "weird"],
      rewrites: [
        {
          youSaid: "Basically, if one user or a bot sends thousands of requests...",
          betterPhrasing: "Without rate limiting, a single abusive client or bot can...",
          reason: "Drop 'Basically' to sound more authoritative in your opening hook.",
        },
        {
          youSaid: "...so you don't get that weird boundary spike at the end of a minute.",
          betterPhrasing: "...eliminating the double-burst boundary spike at fixed minute edges.",
          reason: "Replace informal 'weird' with precise systems terminology.",
        },
      ],
    },
    actionableImprovements: [
      "Add a crisp 1-sentence closing summary comparing when to pick Token Bucket vs. Sliding Window.",
      "Mention the `Retry-After` HTTP header alongside `429` so clients know when to back off.",
      "Pause for 0.5s before introducing each algorithm instead of bridging with 'Um'.",
    ],
    prismRubric: [
      {
        dimension: "Clarity",
        score: 85,
        confidence: 0.91,
        rationale: "Plain-English explanations of technical mechanisms with minimal jargon.",
      },
      {
        dimension: "Structure",
        score: 84,
        confidence: 0.88,
        rationale: "Logical problem-to-solution arc; only missing a deliberate closing takeaway.",
      },
      {
        dimension: "Topic Depth",
        score: 90,
        confidence: 0.93,
        rationale: "Covered algorithms, distributed Redis atomicity, and HTTP 429 response.",
      },
      {
        dimension: "Delivery",
        score: 79,
        confidence: 0.86,
        rationale: "Steady 142 WPM pace with good pitch variation; minor filler words.",
      },
    ],
    coachSummaryText:
      "Great technical depth and steady pacing at 142 words per minute. For your next take, add a crisp closing sentence summarizing when to choose Token Bucket over Sliding Window, and mention the Retry-After header.",
  };
}
