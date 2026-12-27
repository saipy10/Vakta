import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  formatSarvamError,
  getSarvamClient,
  normalizeSpeechLanguage,
  translateTextChunked,
} from "@/lib/sarvam";
import { toThreeWordOutline } from "@/lib/topics";
import { getCharacter } from "@/lib/characters";
import type { SarvamAI } from "sarvamai";

type LineEditAction =
  | "sharpen"
  | "hook"
  | "simplify"
  | "shorten"
  | "translate"
  | "custom";

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.lineEdit);
  if (limited) return limited;

  try {
    const body = (await req.json()) as Record<string, unknown>;
    const text = String(body.text || "").trim().slice(0, 1000);
    const context = String(body.context || "").trim().slice(0, 2000);
    const instruction = String(body.instruction || "").trim().slice(0, 300);
    const action = String(body.action || "sharpen") as LineEditAction;
    const language = normalizeSpeechLanguage(
      typeof body.language === "string" ? body.language : undefined
    );
    const synthesize = Boolean(body.synthesize);
    const voiceId = String(body.voiceId || "").trim() || undefined;
    const characterId = String(body.characterId || "kabir");
    const dictId = String(body.dictId || "").trim() || undefined;

    if (!text) {
      return NextResponse.json(
        { error: "Provide a line of text to edit." },
        { status: 400 }
      );
    }

    const client = getSarvamClient();
    let rewritten = text;
    let cue = toThreeWordOutline(text);
    let note = "";

    if (action === "translate") {
      rewritten = await translateTextChunked(client, text, language, "auto");
      cue = toThreeWordOutline(rewritten);
      note = `Translated via Mayura v1 to ${language}.`;
    } else {
      const actionInstructions: Record<Exclude<LineEditAction, "translate">, string> = {
        sharpen:
          "Make this spoken line crisper, more confident, and filler-free while keeping the exact meaning.",
        hook:
          "Transform this into an attention-grabbing opening hook (bold claim, question, contrast, or vivid stake). Zero throat-clearing.",
        simplify:
          "Rewrite in plain, punchy, everyday spoken language that clicks on the first listen.",
        shorten:
          "Tighten this by 25-40% without losing its punch or key idea.",
        custom:
          instruction || "Improve this line for natural spoken delivery.",
      };

      const prompt = `You are Sarvam Content Studio's line-by-line script editor.
Rewrite ONLY the single target line below so it sounds natural spoken aloud.
Keep the same language as the target line (or ${language} if translating).

ACTION: ${actionInstructions[action] ?? actionInstructions.sharpen}
${context ? `SURROUNDING SCRIPT CONTEXT:\n${context}\n` : ""}
TARGET LINE:
"${text}"

Return ONLY valid JSON:
{
  "text": "The single rewritten spoken line",
  "cue": "2-4 word teleprompter cue",
  "note": "Brief 1-sentence reason for the edit"
}`;

      const completion = await client.chat.completions({
        model: "sarvam-105b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.45,
        reasoning_effort: "low",
        max_tokens: 600,
        response_format: { type: "json_object" },
      });

      const parsed = extractJsonBlock<{
        text?: string;
        cue?: string;
        note?: string;
      }>(completion.choices[0]?.message?.content ?? "");
      if (parsed.text?.trim()) {
        rewritten = parsed.text.trim();
      }
      cue = parsed.cue?.trim() || toThreeWordOutline(rewritten);
      note = parsed.note?.trim() || "Refined by Sarvam 105B.";
    }

    let audioBase64: string | undefined;
    let audioMimeType: string | undefined;
    let voiceLabel: string | undefined;

    if (synthesize) {
      if (voiceId) {
        const cloneRes = await client.voiceCloning.convert({
          voice_id: voiceId,
          text: rewritten.slice(0, 1000),
          language_code: language as SarvamAI.VoiceCloningLanguage,
          output_audio_codec: "wav",
          enable_text_normalization: true,
        });
        audioBase64 = cloneRes.audio_b64 || cloneRes.audio;
        audioMimeType = "audio/wav";
        voiceLabel = "Cloned Voice";
      } else {
        const character = getCharacter(characterId);
        const ttsRes = await client.textToSpeech.convert({
          text: rewritten.slice(0, 1200),
          language_code: language,
          model: "bulbul:v3",
          speaker: character.sarvamSpeaker,
          pace: character.voice.pace,
          temperature: character.voice.temperature,
          enable_preprocessing: true,
          ...(dictId ? { dict_id: dictId } : {}),
        });
        audioBase64 = ttsRes.audios?.[0];
        audioMimeType = "audio/wav";
        voiceLabel = `${character.name} (Bulbul v3)`;
      }
    }

    const words = rewritten.split(/\s+/).filter(Boolean).length;
    return NextResponse.json({
      text: rewritten,
      cue,
      note,
      estimatedSeconds: Math.max(2, Math.round((words / 135) * 60)),
      source: action === "translate" ? "mayura:v1" : "sarvam-105b",
      ...(audioBase64 ? { audioBase64, audioMimeType, voiceLabel } : {}),
    });
  } catch (err) {
    console.error("[/api/studio/line-edit] Error:", err);
    const formatted = formatSarvamError(err, "Line edit failed.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
