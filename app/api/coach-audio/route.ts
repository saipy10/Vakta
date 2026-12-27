import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/lib/characters";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { getSarvamClient, normalizeSpeechLanguage } from "@/lib/sarvam";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.coachAudio);
  if (limited) return limited;

  try {
    const body = await req.json();
    const text = String(body.text || "").trim().slice(0, 1200);
    const languageCode = normalizeSpeechLanguage(
      typeof body.languageCode === "string" ? body.languageCode : undefined
    );
    const character = getCharacter(
      typeof body.characterId === "string" ? body.characterId : undefined
    );
    const dictId =
      typeof body.dictId === "string" && /^p_[a-f0-9]{8}$/i.test(body.dictId.trim())
        ? body.dictId.trim()
        : undefined;

    if (!text) {
      return NextResponse.json({ error: "Missing text for TTS" }, { status: 400 });
    }

    const client = getSarvamClient();
    const ttsRes = await client.textToSpeech.convert({
      text,
      language_code: languageCode,
      model: "bulbul:v3",
      speaker: character.sarvamSpeaker,
      pace: character.voice.pace,
      temperature: character.voice.temperature,
      enable_preprocessing: true,
      ...(dictId ? { dict_id: dictId } : {}),
    });

    const audioBase64 = ttsRes.audios?.[0];
    if (!audioBase64) {
      return NextResponse.json({ error: "No audio returned by Bulbul" }, { status: 502 });
    }

    return NextResponse.json({
      audioBase64,
      mimeType: "audio/wav",
      languageCode,
      characterId: character.id,
      speaker: character.sarvamSpeaker,
    });
  } catch (err) {
    console.error("[/api/coach-audio] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error ? err.message : "Failed to generate Bulbul coach audio.",
      },
      { status: 500 }
    );
  }
}
