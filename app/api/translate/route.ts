import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  getSarvamClient,
  normalizeSpeechLanguage,
  translateTextChunked,
} from "@/lib/sarvam";
import { SpeechLanguage } from "@/lib/types";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.translate);
  if (limited) return limited;

  try {
    const body = await req.json();
    const targetLanguage: SpeechLanguage = normalizeSpeechLanguage(
      typeof body.targetLanguage === "string" ? body.targetLanguage : undefined
    );
    const rawSource =
      typeof body.sourceLanguage === "string" ? body.sourceLanguage : "auto";
    const sourceLanguage: SpeechLanguage | "auto" =
      rawSource === "en-IN" || rawSource === "hi-IN" || rawSource === "mr-IN"
        ? rawSource
        : "auto";

    const client = getSarvamClient();

    if (Array.isArray(body.texts)) {
      const inputs = body.texts.map((t: unknown) => String(t ?? "")).slice(0, 40);
      const translations = await Promise.all(
        inputs.map((item: string) =>
          translateTextChunked(client, item, targetLanguage, sourceLanguage)
        )
      );
      return NextResponse.json({
        translations,
        targetLanguage,
        model: "mayura:v1",
      });
    }

    const text = String(body.text || "").trim();
    if (!text) {
      return NextResponse.json(
        { error: "Provide text or texts[] to translate." },
        { status: 400 }
      );
    }

    const translatedText = await translateTextChunked(
      client,
      text,
      targetLanguage,
      sourceLanguage
    );

    return NextResponse.json({
      translatedText,
      targetLanguage,
      model: "mayura:v1",
    });
  } catch (err) {
    console.error("[/api/translate] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to translate text with Mayura.",
      },
      { status: 500 }
    );
  }
}
