import { NextRequest, NextResponse } from "next/server";
import { getCharacter } from "@/lib/characters";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  getSarvamClient,
  normalizeSpeechLanguage,
  translateTextChunked,
} from "@/lib/sarvam";
import { DomainId, SpeechLanguage } from "@/lib/types";

export interface CharacterScriptResponse {
  title: string;
  cue: string;
  lines: string[];
  deliveryFocus: string[];
  expectedKeyPoints: string[];
  domain: DomainId;
  audience: string;
  characterId: string;
  language: SpeechLanguage;
  translationSource?: "mayura:v1";
}

interface RawScriptPayload {
  title?: string;
  cue?: string;
  lines?: string[];
  deliveryFocus?: string[];
  expectedKeyPoints?: string[];
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.characterScript);
  if (limited) return limited;

  try {
    const body = await req.json();
    const character = getCharacter(
      typeof body.characterId === "string" ? body.characterId : undefined
    );
    const domain = String(body.domain || "tech").slice(0, 40) as DomainId;
    const customTopic = String(body.customTopic || "").trim().slice(0, 180);
    const audience =
      String(body.audience || "General Public").trim().slice(0, 100) ||
      "General Public";
    const language = normalizeSpeechLanguage(
      typeof body.language === "string" ? body.language : undefined
    );
    const avoidTitles: string[] = Array.isArray(body.avoidTitles)
      ? body.avoidTitles.map(String).slice(-6)
      : [];

    const topicInstruction =
      domain === "custom" && customTopic
        ? `TOPIC: "${customTopic}" (user-chosen custom topic)`
        : `CATEGORY: "${domain}"${
            avoidTitles.length > 0
              ? `\nAvoid repeating these recent titles: ${avoidTitles.join("; ")}.`
              : ""
          }`;

    const prompt = `${character.personalityPrompt}

You are crafting a short, speakable practice mini-speech for a user inside Vakta.
${topicInstruction}
TARGET AUDIENCE: "${audience}"

TASK:
1. Pick a sharp, engaging, natural mini-speech angle suited to BOTH the category/topic AND "${audience}".
2. Write EXACTLY 4 to 5 crisp, spoken lines (total 65–105 words, ~30–45 seconds aloud).
   - Line 1 must be a vivid opening hook (NO "Today I will talk about..." throat-clearing).
   - Middle lines build one clear point + a concrete detail/analogy tailored to "${audience}".
   - Final line lands with a punchy takeaway or callback.
   - Write for the EAR: short natural sentences, easy to read aloud with emotion, pauses, and pitch shifts.
3. Write "cue": ONE short sentence (max 18 words) in YOUR voice (${character.name}) asking the user to read these lines as if actually speaking to "${audience}".
4. Write "deliveryFocus": 2 ultra-short cues (3–5 words each), e.g., "Pause after line 2".
5. Write "expectedKeyPoints": 3 concise phrases capturing the core substance of these lines.

Return ONLY valid JSON:
{
  "title": "Short catchy title (max 8 words)",
  "cue": "One short in-character sentence telling the user to read as if talking to ${audience}",
  "lines": ["Line 1 (hook)", "Line 2", "Line 3", "Line 4"],
  "deliveryFocus": ["Cue 1", "Cue 2"],
  "expectedKeyPoints": ["Point 1", "Point 2", "Point 3"]
}`;

    const client = getSarvamClient();
    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.85,
      reasoning_effort: "low",
      max_tokens: 1800,
      response_format: { type: "json_object" },
    });

    const raw = completion.choices[0]?.message?.content ?? "";
    const parsed = extractJsonBlock<RawScriptPayload>(raw);

    let title = (parsed.title || customTopic || "Your Speaking Moment").trim();
    let cue = (
      parsed.cue || character.copy[language].readFallbackCue
    ).trim();
    let lines = Array.isArray(parsed.lines)
      ? parsed.lines
          .map((l) => String(l).trim())
          .filter(Boolean)
          .slice(0, 6)
      : [];
    let deliveryFocus = Array.isArray(parsed.deliveryFocus)
      ? parsed.deliveryFocus
          .map((d) => String(d).trim())
          .filter(Boolean)
          .slice(0, 2)
      : [];
    let expectedKeyPoints = Array.isArray(parsed.expectedKeyPoints)
      ? parsed.expectedKeyPoints
          .map((p) => String(p).trim())
          .filter(Boolean)
          .slice(0, 4)
      : [];

    if (lines.length === 0) {
      throw new Error("Sarvam 105B did not return lines to read.");
    }

    if (expectedKeyPoints.length === 0) {
      expectedKeyPoints = lines.slice(0, 3);
    }

    let translationSource: "mayura:v1" | undefined;
    if (language !== "en-IN") {
      try {
        const [tTitle, tCue, tLines, tFocus, tKeys] = await Promise.all([
          translateTextChunked(client, title, language, "en-IN"),
          translateTextChunked(client, cue, language, "en-IN"),
          Promise.all(
            lines.map((line) =>
              translateTextChunked(client, line, language, "en-IN")
            )
          ),
          Promise.all(
            deliveryFocus.map((f) =>
              translateTextChunked(client, f, language, "en-IN")
            )
          ),
          Promise.all(
            expectedKeyPoints.map((k) =>
              translateTextChunked(client, k, language, "en-IN")
            )
          ),
        ]);
        title = tTitle;
        cue = tCue;
        lines = tLines;
        deliveryFocus = tFocus;
        expectedKeyPoints = tKeys;
        translationSource = "mayura:v1";
      } catch (trErr) {
        console.warn("[/api/character-script] Mayura translation skipped:", trErr);
      }
    }

    const payload: CharacterScriptResponse = {
      title,
      cue,
      lines,
      deliveryFocus,
      expectedKeyPoints,
      domain,
      audience,
      characterId: character.id,
      language,
      ...(translationSource ? { translationSource } : {}),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[/api/character-script] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Could not craft lines with Sarvam AI.",
      },
      { status: 500 }
    );
  }
}
