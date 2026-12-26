import { SarvamAIClient } from "sarvamai";
import { DEFAULT_SPEECH_LANGUAGE, isSpeechLanguage } from "./languages";
import type { SpeechLanguage } from "./types";

let cachedClient: SarvamAIClient | null = null;
let cachedApiKey: string | null = null;

export function getSarvamClient(): SarvamAIClient {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is missing from environment variables.");
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new SarvamAIClient({
      apiSubscriptionKey: apiKey,
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function normalizeSpeechLanguage(raw?: string | null): SpeechLanguage {
  if (isSpeechLanguage(raw)) {
    return raw;
  }
  return DEFAULT_SPEECH_LANGUAGE;
}

export function normalizeAudioContentType(rawType?: string | null): string {
  const base = (rawType || "").split(";")[0].trim().toLowerCase();
  return base || "audio/webm";
}

export function extractJsonBlock<T>(rawText: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Model returned an empty response (expected JSON).");
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    throw new Error(
      `No valid JSON object found in model response: ${candidate.slice(0, 160)}`
    );
  }
  const jsonStr = candidate.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonStr) as T;
}

const MAYURA_MAX_CHARS = 900;

function splitTextForTranslation(text: string, maxLen = MAYURA_MAX_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let splitIdx = Math.max(
      slice.lastIndexOf("\n"),
      slice.lastIndexOf(". "),
      slice.lastIndexOf("। "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("! ")
    );
    if (splitIdx < maxLen * 0.4) {
      splitIdx = slice.lastIndexOf(" ");
    }
    if (splitIdx <= 0) {
      splitIdx = maxLen;
    } else if (slice[splitIdx] === "." || slice[splitIdx] === "।" || slice[splitIdx] === "?" || slice[splitIdx] === "!") {
      splitIdx += 1;
    }
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

export async function translateTextChunked(
  client: SarvamAIClient,
  text: string,
  targetLanguage: SpeechLanguage,
  sourceLanguage: SpeechLanguage | "auto" = "auto"
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (sourceLanguage !== "auto" && sourceLanguage === targetLanguage) {
    return trimmed;
  }

  const chunks = splitTextForTranslation(trimmed);
  const translatedChunks: string[] = [];

  for (const chunk of chunks) {
    const res = await client.text.translate({
      input: chunk,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      model: "mayura:v1",
      mode: "modern-colloquial",
    });
    translatedChunks.push(res.translated_text?.trim() || chunk);
  }

  return translatedChunks.join(" ");
}

export function mapPrismScoreToHundred(
  expectedScore: number,
  maxLevelIndex: number
): number {
  if (!Number.isFinite(expectedScore) || maxLevelIndex <= 0) return 50;
  return Math.max(0, Math.min(100, Math.round((expectedScore / maxLevelIndex) * 100)));
}
