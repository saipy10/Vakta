import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { SarvamAIClient } from "sarvamai";
import { CHARACTER_ORDER, CHARACTERS } from "../lib/characters.ts";
import { SPEECH_LANGUAGES } from "../lib/languages.ts";

const STATIC_VOICE_KEYS = [
  "preview",
  "intro",
  "welcomeBack",
  "askCategory",
  "askAudience",
  "readFallbackCue",
  "noSpeech",
];

const STATIC_VOICE_LANGUAGES = SPEECH_LANGUAGES.map((l) => l.code);

const apiKey = process.env.SARVAM_API_KEY;
if (!apiKey) {
  throw new Error("SARVAM_API_KEY is missing from environment variables.");
}

const force = process.argv.includes("--force");
const outRoot = path.resolve(process.cwd(), "public", "audio", "static");

const client = new SarvamAIClient({
  apiSubscriptionKey: apiKey,
});

async function fileExistsNonEmpty(filePath) {
  try {
    const info = await stat(filePath);
    return info.isFile() && info.size > 0;
  } catch {
    return false;
  }
}

async function synthesizeWithRetry(params, attempts = 3) {
  let lastErr;
  for (let i = 1; i <= attempts; i++) {
    try {
      const res = await client.textToSpeech.convert(params);
      const b64 = res.audios?.[0];
      if (!b64) {
        throw new Error("No audio returned by Sarvam Bulbul");
      }
      return Buffer.from(b64, "base64");
    } catch (err) {
      lastErr = err;
      if (i < attempts) {
        await new Promise((r) => setTimeout(r, 800 * i));
      }
    }
  }
  throw lastErr;
}

const jobs = [];
for (const characterId of CHARACTER_ORDER) {
  const persona = CHARACTERS[characterId];
  for (const languageCode of STATIC_VOICE_LANGUAGES) {
    const copy = persona.copy[languageCode];
    for (const key of STATIC_VOICE_KEYS) {
      const text = copy[key]?.trim();
      if (!text) continue;
      jobs.push({
        characterId,
        languageCode,
        key,
        text,
        speaker: persona.sarvamSpeaker,
        pace: persona.voice.pace,
        temperature: persona.voice.temperature,
        outPath: path.join(outRoot, characterId, languageCode, `${key}.mp3`),
      });
    }
  }
}

console.log(
  `Found ${jobs.length} static TTS clips (${force ? "force overwrite" : "skip existing"}).`
);

let generated = 0;
let skipped = 0;
let failed = 0;
let totalBytes = 0;

// Bounded concurrency to stay polite to Sarvam API rate limits
const CONCURRENCY = 4;
let cursor = 0;

async function worker() {
  while (cursor < jobs.length) {
    const idx = cursor++;
    const job = jobs[idx];

    if (!force && (await fileExistsNonEmpty(job.outPath))) {
      skipped++;
      continue;
    }

    try {
      const audioBuf = await synthesizeWithRetry({
        text: job.text,
        language_code: job.languageCode,
        model: "bulbul:v3",
        speaker: job.speaker,
        pace: job.pace,
        temperature: job.temperature,
        enable_preprocessing: true,
        output_audio_codec: "mp3",
      });

      await mkdir(path.dirname(job.outPath), { recursive: true });
      await writeFile(job.outPath, audioBuf);
      generated++;
      totalBytes += audioBuf.length;
      console.log(
        `[${generated + skipped}/${jobs.length}] OK ${job.characterId}/${job.languageCode}/${job.key}.mp3 (${Math.round(audioBuf.length / 1024)} KB)`
      );
    } catch (err) {
      failed++;
      console.error(
        `[FAIL] ${job.characterId}/${job.languageCode}/${job.key}:`,
        err instanceof Error ? err.message : err
      );
    }
  }
}

await Promise.all(Array.from({ length: CONCURRENCY }, () => worker()));

console.log(
  `\nDone. Generated: ${generated} (${(totalBytes / 1024 / 1024).toFixed(2)} MB), Skipped: ${skipped}, Failed: ${failed}`
);

if (failed > 0) {
  process.exitCode = 1;
}
