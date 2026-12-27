import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  formatSarvamError,
  getSarvamClient,
  normalizeAudioContentType,
  normalizeSpeechLanguage,
} from "@/lib/sarvam";
import type { SavedVoiceSummary } from "@/lib/types";

export const maxDuration = 60;
const MAX_VOICE_BYTES = 25 * 1024 * 1024;

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.voices);
  if (limited) return limited;

  try {
    const client = getSarvamClient();
    const res = await client.voiceCloning.listVoices({ limit: 50, offset: 0 });
    const voices: SavedVoiceSummary[] = (res.data?.voices || [])
      .filter((v) => v.status !== "deleted")
      .map((v) => ({
        id: v.id,
        name: v.name,
        language: v.language,
        gender: v.gender,
        descriptor: v.descriptor,
        status: v.status,
        source: v.source,
        createdAt: v.created_at,
        sampleDurationSeconds: v.sample_duration_seconds,
      }));

    return NextResponse.json({
      voices,
      total: res.data?.total ?? voices.length,
    });
  } catch (err) {
    console.error("[GET /api/studio/voices] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Could not load cloned voices from Sarvam Voice Library."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.voices);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const name = String(formData.get("name") || "").trim().slice(0, 100);
    const language = normalizeSpeechLanguage(
      String(formData.get("language") || "en-IN")
    );
    const consent = String(formData.get("consent") || "") === "true";
    const removeNoise =
      String(formData.get("removeBackgroundNoise") ?? "true") !== "false";
    const styleRaw = String(formData.get("style") || "conversational");
    const validStyles = ["conversational", "audiobooks", "entertainment", "sales"] as const;
    const style = (validStyles.includes(styleRaw as (typeof validStyles)[number])
      ? styleRaw
      : "conversational") as (typeof validStyles)[number];
    const genderRaw = String(formData.get("gender") || "");
    const gender =
      genderRaw === "male" || genderRaw === "female" ? genderRaw : undefined;

    if (!consent) {
      return NextResponse.json(
        {
          error:
            "Explicit consent is required to clone a voice. Confirm you have permission to clone this voice.",
        },
        { status: 400 }
      );
    }

    if (!name) {
      return NextResponse.json(
        { error: "Give your cloned voice a name (e.g. 'My Studio Voice')." },
        { status: 400 }
      );
    }

    if (!file || file.size === 0) {
      return NextResponse.json(
        { error: "Upload or record a 10–15 second voice sample." },
        { status: 400 }
      );
    }

    if (file.size > MAX_VOICE_BYTES) {
      return NextResponse.json(
        { error: "Voice sample must be 25 MB or smaller." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const client = getSarvamClient();
    const created = await client.voiceCloning.createVoice({
      file: {
        data: buffer,
        filename: file.name || "voice-sample.wav",
        contentType: normalizeAudioContentType(file.type || "audio/wav"),
      },
      name,
      language,
      style,
      ...(gender ? { gender } : {}),
      remove_background_noise: removeNoise,
    });

    return NextResponse.json({
      voiceId: created.data.voice_id,
      status: created.data.status,
      referenceText: created.data.reference_text,
      backgroundNoiseRemoved: created.data.background_noise_removed,
    });
  } catch (err) {
    console.error("[POST /api/studio/voices] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Failed to clone voice with Sarvam Voice Cloning."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
