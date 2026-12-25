import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  getSarvamClient,
  normalizeAudioContentType,
} from "@/lib/sarvam";
import type { SarvamAI } from "sarvamai";

const MAX_AUDIO_BYTES = 10_000_000;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.dictate);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const audioFile = formData.get("audio") as File | null;
    const rawLang = String(formData.get("languageCode") || "auto");

    if (!audioFile || audioFile.size === 0) {
      return NextResponse.json(
        { error: "No audio clip received for dictation." },
        { status: 400 }
      );
    }

    if (audioFile.size > MAX_AUDIO_BYTES) {
      return NextResponse.json(
        { error: "Dictation audio must be 10 MB or smaller (under 30 seconds)." },
        { status: 413 }
      );
    }

    const languageCode: SarvamAI.DictateLanguageCode =
      rawLang === "en-IN" || rawLang === "hi-IN" || rawLang === "mr-IN"
        ? rawLang
        : "auto";

    const arrayBuf = await audioFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuf);
    const client = getSarvamClient();

    const result = await client.dictate.transcribe({
      file: {
        data: buffer,
        filename: audioFile.name || "dictate.webm",
        contentType: normalizeAudioContentType(audioFile.type),
      },
      language_code: languageCode,
      mode: languageCode === "en-IN" ? "transcribe" : "codemix",
      style: {
        preset: "clean",
      },
    });

    return NextResponse.json({
      text: result.text?.trim() || result.transcript?.trim() || "",
      transcript: result.transcript?.trim() || "",
      languageCode: result.language_code ?? languageCode,
      model: result.model,
      degraded: result.degraded ?? null,
    });
  } catch (err) {
    console.error("[/api/dictate] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to transcribe dictation with Sarvam Dictate.",
      },
      { status: 500 }
    );
  }
}
