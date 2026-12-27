import { NextRequest, NextResponse } from "next/server";
import type { SarvamAI } from "sarvamai";
import { getCharacter } from "@/lib/characters";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  formatSarvamError,
  getSarvamClient,
  normalizeSpeechLanguage,
} from "@/lib/sarvam";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.voiceSynthesize);
  if (limited) return limited;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const text = String(body.text || "").trim().slice(0, 1000);
    const languageCode = normalizeSpeechLanguage(
      typeof body.languageCode === "string" ? body.languageCode : undefined
    );
    const voiceId = String(body.voiceId || "").trim() || undefined;
    const characterId = String(body.characterId || "kabir");
    const dictId =
      typeof body.dictId === "string" && /^p_[a-f0-9]{8}$/i.test(body.dictId.trim())
        ? body.dictId.trim()
        : undefined;
    const paceRaw = Number(body.pace);
    const pace = Number.isFinite(paceRaw)
      ? Math.max(0.5, Math.min(2.0, paceRaw))
      : 1.0;

    if (!text) {
      return NextResponse.json(
        { error: "Provide text to synthesize." },
        { status: 400 }
      );
    }

    const client = getSarvamClient();

    if (voiceId) {
      const res = await client.voiceCloning.convert({
        voice_id: voiceId,
        text,
        language_code: languageCode as SarvamAI.VoiceCloningLanguage,
        pace,
        output_audio_codec: "wav",
        enable_text_normalization: true,
      });

      const audioBase64 = res.audio_b64 || res.audio;
      if (!audioBase64) {
        return NextResponse.json(
          { error: "Sarvam Voice Cloning returned no audio." },
          { status: 502 }
        );
      }

      return NextResponse.json({
        audioBase64,
        mimeType: "audio/wav",
        source: "voice-cloning",
        voiceId,
        languageCode,
        audioDuration: res.audio_duration,
      });
    }

    const character = getCharacter(characterId);
    const res = await client.textToSpeech.convert({
      text,
      language_code: languageCode,
      model: "bulbul:v3",
      speaker: character.sarvamSpeaker,
      pace: pace || character.voice.pace,
      temperature: character.voice.temperature,
      enable_preprocessing: true,
      ...(dictId ? { dict_id: dictId } : {}),
    });

    const audioBase64 = res.audios?.[0];
    if (!audioBase64) {
      return NextResponse.json(
        { error: "Bulbul v3 returned no audio." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      audioBase64,
      mimeType: "audio/wav",
      source: "bulbul:v3",
      speaker: character.sarvamSpeaker,
      languageCode,
      ...(dictId ? { dictId } : {}),
    });
  } catch (err) {
    console.error("[POST /api/studio/voices/synthesize] Error:", err);
    const formatted = formatSarvamError(err, "Speech synthesis failed.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
