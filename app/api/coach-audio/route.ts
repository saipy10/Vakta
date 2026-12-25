import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { getSarvamClient, normalizeSpeechLanguage } from "@/lib/sarvam";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.coachAudio);
  if (limited) return limited;

  try {
    const body = await req.json();
    const text = String(body.text || "").trim().slice(0, 1000);
    const languageCode = normalizeSpeechLanguage(
      typeof body.languageCode === "string" ? body.languageCode : undefined
    );
    if (!text) {
      return NextResponse.json({ error: "Missing text for TTS" }, { status: 400 });
    }

    const client = getSarvamClient();
    const ttsRes = await client.textToSpeech.convert({
      text,
      language_code: languageCode,
      model: "bulbul:v3",
      speaker: "shubh",
      pace: 1.0,
    });

    const audioBase64 = ttsRes.audios?.[0];
    if (!audioBase64) {
      return NextResponse.json({ error: "No audio returned by Bulbul" }, { status: 502 });
    }

    return NextResponse.json({
      audioBase64,
      mimeType: "audio/wav",
      languageCode,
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
