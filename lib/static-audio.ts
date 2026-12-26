import {
  CHARACTER_ORDER,
  CHARACTERS,
  type CharacterId,
  type CharacterScriptCopy,
} from "./characters";
import { SPEECH_LANGUAGES } from "./languages";
import type { SpeechLanguage } from "./types";

/**
 * Static character copy keys that are spoken aloud via TTS.
 * All combinations of (character × language × key) are pre-recorded once
 * into `public/audio/static/<characterId>/<languageCode>/<key>.mp3`
 * by `npm run generate:audio`.
 */
export const STATIC_VOICE_KEYS = [
  "preview",
  "intro",
  "welcomeBack",
  "askCategory",
  "askAudience",
  "readFallbackCue",
  "noSpeech",
] as const satisfies readonly (keyof CharacterScriptCopy)[];

export type StaticVoiceKey = (typeof STATIC_VOICE_KEYS)[number];

export const STATIC_VOICE_LANGUAGES: readonly SpeechLanguage[] =
  SPEECH_LANGUAGES.map((l) => l.code);

export function buildStaticVoiceUrl(
  characterId: CharacterId,
  languageCode: SpeechLanguage,
  key: StaticVoiceKey
): string {
  return `/audio/static/${characterId}/${languageCode}/${key}.mp3`;
}

// Fast lookup: `${characterId}::${languageCode}::${trimmedText}` -> `/audio/static/...mp3`
const STATIC_VOICE_LOOKUP = new Map<string, string>();

for (const characterId of CHARACTER_ORDER) {
  const persona = CHARACTERS[characterId];
  for (const lang of STATIC_VOICE_LANGUAGES) {
    const copy = persona.copy[lang];
    for (const key of STATIC_VOICE_KEYS) {
      const text = copy[key]?.trim();
      if (text) {
        STATIC_VOICE_LOOKUP.set(
          `${characterId}::${lang}::${text}`,
          buildStaticVoiceUrl(characterId, lang, key)
        );
      }
    }
  }
}

/**
 * Returns the pre-recorded public audio URL if the given text matches a static
 * character line, or `null` for dynamically generated TTS text.
 */
export function getStaticVoiceUrl(
  characterId: CharacterId,
  languageCode: SpeechLanguage,
  text: string
): string | null {
  const cleaned = text.trim();
  if (!cleaned) return null;
  return STATIC_VOICE_LOOKUP.get(`${characterId}::${languageCode}::${cleaned}`) ?? null;
}
