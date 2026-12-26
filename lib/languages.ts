import type { SarvamAI } from "sarvamai";
import type { SpeechLanguage } from "./types";

export interface SpeechLanguageOption {
  code: SpeechLanguage;
  label: string;
  nativeLabel: string;
  shortLabel: string;
}

export const DEFAULT_SPEECH_LANGUAGE: SpeechLanguage = "en-IN";

/**
 * English (default) plus the 10 Indian languages supported across
 * Sarvam Bulbul TTS (`textToSpeech.convert`), Mayura Translate (`mayura:v1`),
 * and Dictate/STT (with Odia mapped to `or-IN` for Dictate).
 */
export const SPEECH_LANGUAGES: readonly SpeechLanguageOption[] = [
  { code: "en-IN", label: "English", nativeLabel: "English", shortLabel: "EN" },
  { code: "hi-IN", label: "Hindi", nativeLabel: "हिन्दी", shortLabel: "HI" },
  { code: "mr-IN", label: "Marathi", nativeLabel: "मराठी", shortLabel: "MR" },
  { code: "bn-IN", label: "Bengali", nativeLabel: "বাংলা", shortLabel: "BN" },
  { code: "gu-IN", label: "Gujarati", nativeLabel: "ગુજરાતી", shortLabel: "GU" },
  { code: "kn-IN", label: "Kannada", nativeLabel: "ಕನ್ನಡ", shortLabel: "KN" },
  { code: "ml-IN", label: "Malayalam", nativeLabel: "മലയാളം", shortLabel: "ML" },
  { code: "od-IN", label: "Odia", nativeLabel: "ଓଡ଼ିଆ", shortLabel: "OD" },
  { code: "pa-IN", label: "Punjabi", nativeLabel: "ਪੰਜਾਬੀ", shortLabel: "PA" },
  { code: "ta-IN", label: "Tamil", nativeLabel: "தமிழ்", shortLabel: "TA" },
  { code: "te-IN", label: "Telugu", nativeLabel: "తెలుగు", shortLabel: "TE" },
] as const;

const SPEECH_LANGUAGE_SET = new Set<string>(
  SPEECH_LANGUAGES.map((l) => l.code)
);

export const SPEECH_LANGUAGE_LABEL: Record<SpeechLanguage, string> =
  Object.fromEntries(
    SPEECH_LANGUAGES.map((l) => [l.code, l.shortLabel])
  ) as Record<SpeechLanguage, string>;

export function isSpeechLanguage(raw?: string | null): raw is SpeechLanguage {
  return typeof raw === "string" && SPEECH_LANGUAGE_SET.has(raw);
}

/**
 * Sarvam Dictate uses `or-IN` for Odia, whereas Bulbul TTS and Mayura
 * Translate use `od-IN`.
 */
export function toDictateLanguageCode(
  raw?: string | null
): SarvamAI.DictateLanguageCode {
  if (!isSpeechLanguage(raw)) return "auto";
  if (raw === "od-IN") return "or-IN";
  return raw;
}
