import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  extractJsonBlock,
  getSarvamClient,
  normalizeSpeechLanguage,
  translateTextChunked,
} from "@/lib/sarvam";
import { toThreeWordOutline } from "@/lib/topics";
import { SpeechLanguage, StudyBrief } from "@/lib/types";

interface TopicApiResponse {
  title?: string;
  prompt?: string;
  studyBrief?: StudyBrief;
  expectedKeyPoints: string[];
  outlinePoints: string[];
  source: "sarvam-105b";
  language: SpeechLanguage;
  translationSource?: "mayura:v1";
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.topic);
  if (limited) return limited;

  let topicTitle = "";
  let domain = "tech";
  let mode: "resources" | "keypoints" | "generate" = "resources";
  let excludeTitles: string[] = [];
  let language: SpeechLanguage = "en-IN";

  try {
    const body = await req.json();
    topicTitle = String(body.topicTitle || "").trim().slice(0, 200);
    domain = String(body.domain || domain);
    language = normalizeSpeechLanguage(
      typeof body.language === "string" ? body.language : undefined
    );
    mode =
      body.mode === "keypoints"
        ? "keypoints"
        : body.mode === "generate"
        ? "generate"
        : "resources";
    excludeTitles = Array.isArray(body.excludeTitles)
      ? body.excludeTitles.map(String)
      : [];

    if (mode !== "generate" && !topicTitle) {
      return NextResponse.json(
        { error: "topicTitle is required" },
        { status: 400 }
      );
    }

    const client = getSarvamClient();

    if (mode === "generate") {
      const avoidClause =
        excludeTitles.length > 0
          ? `Avoid repeating these recent topics: ${excludeTitles.slice(-5).join("; ")}.`
          : "";

      const genPrompt = `You are an expert speaking coach for Vakta.
Generate 1 fresh, interesting, and practical 3-minute speaking topic in the "${domain}" category.
${avoidClause}

Return ONLY valid JSON with this exact schema:
{
  "title": "Concise, compelling topic title (max 12 words)",
  "prompt": "1-2 sentence instruction telling the speaker what to explain and compare",
  "expectedKeyPoints": ["4 to 5 specific key points the speaker should cover"],
  "outlinePoints": ["Matching concise 3-word cue for each key point"]
}`;

      const completion = await client.chat.completions({
        model: "sarvam-105b",
        messages: [{ role: "user", content: genPrompt }],
        temperature: 0.9,
        reasoning_effort: "low",
        max_tokens: 2048,
        response_format: { type: "json_object" },
      });

      const content = completion.choices[0]?.message?.content ?? "";
      const parsed = extractJsonBlock<{
        title?: string;
        prompt?: string;
        expectedKeyPoints?: string[];
        outlinePoints?: string[];
      }>(content);

      const keyPoints = Array.isArray(parsed.expectedKeyPoints)
        ? parsed.expectedKeyPoints.slice(0, 5).filter((p) => typeof p === "string" && p.trim())
        : [];

      if (!parsed.title?.trim() || !parsed.prompt?.trim() || keyPoints.length === 0) {
        throw new Error("Incomplete generated topic from Sarvam 105B");
      }

      const rawOutlinePoints =
        Array.isArray(parsed.outlinePoints) && parsed.outlinePoints.length > 0
          ? parsed.outlinePoints.slice(0, 5).map(toThreeWordOutline)
          : keyPoints.map(toThreeWordOutline);

      let finalTitle = parsed.title.trim();
      let finalPrompt = parsed.prompt.trim();
      let finalKeyPoints = keyPoints;
      let finalOutlinePoints = rawOutlinePoints;
      let translationSource: "mayura:v1" | undefined;

      if (language !== "en-IN") {
        try {
          const [tTitle, tPrompt, tKeys, tOutlines] = await Promise.all([
            translateTextChunked(client, finalTitle, language, "en-IN"),
            translateTextChunked(client, finalPrompt, language, "en-IN"),
            Promise.all(
              finalKeyPoints.map((kp) =>
                translateTextChunked(client, kp, language, "en-IN")
              )
            ),
            Promise.all(
              finalOutlinePoints.map((op) =>
                translateTextChunked(client, op, language, "en-IN")
              )
            ),
          ]);
          finalTitle = tTitle;
          finalPrompt = tPrompt;
          finalKeyPoints = tKeys;
          finalOutlinePoints = tOutlines;
          translationSource = "mayura:v1";
        } catch (trErr) {
          console.warn("[/api/topic] Mayura translation skipped:", trErr);
        }
      }

      const payload: TopicApiResponse = {
        title: finalTitle,
        prompt: finalPrompt,
        expectedKeyPoints: finalKeyPoints,
        outlinePoints: finalOutlinePoints,
        source: "sarvam-105b",
        language,
        ...(translationSource ? { translationSource } : {}),
      };

      return NextResponse.json(payload);
    }

    const prompt =
      mode === "resources"
        ? `You are an expert speaking coach for Vakta.
Create a concise 3-minute study brief for a speaker about to explain: "${topicTitle}" (domain: ${domain}).

Return ONLY valid JSON with this exact schema:
{
  "coreConcept": "2-3 sentence crisp summary of the core idea",
  "keySubTopics": ["4 to 5 specific sub-topics the speaker should cover"],
  "outlinePoints": ["Matching concise 3-word cue for each sub-topic"],
  "analogy": "1 memorable real-world analogy",
  "readingAngles": ["2 to 3 recommended search or reading angles"]
}`
        : `You are an expert speaking coach for Vakta.
List 4 to 5 essential key points a speaker should cover when explaining: "${topicTitle}" (domain: ${domain}).

Return ONLY valid JSON with this exact schema:
{
  "keySubTopics": ["point 1", "point 2", "point 3", "point 4"],
  "outlinePoints": ["3-word cue 1", "3-word cue 2", "3-word cue 3", "3-word cue 4"]
}`;

    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: prompt }],
      temperature: 0.4,
      reasoning_effort: "low",
      max_tokens: 2048,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content ?? "";
    const parsed = extractJsonBlock<{
      coreConcept?: string;
      keySubTopics?: string[];
      outlinePoints?: string[];
      analogy?: string;
      readingAngles?: string[];
    }>(content);

    const keyPoints = Array.isArray(parsed.keySubTopics)
      ? parsed.keySubTopics.slice(0, 5).filter((p) => typeof p === "string" && p.trim())
      : [];

    if (keyPoints.length === 0) {
      throw new Error("Sarvam 105B returned no key points");
    }

    if (
      mode === "resources" &&
      (!parsed.coreConcept?.trim() || !parsed.analogy?.trim())
    ) {
      throw new Error("Sarvam 105B returned an incomplete study brief");
    }

    let finalKeyPoints = keyPoints;
    let finalOutlinePoints =
      Array.isArray(parsed.outlinePoints) && parsed.outlinePoints.length > 0
        ? parsed.outlinePoints.slice(0, 5).map(toThreeWordOutline)
        : keyPoints.map(toThreeWordOutline);
    let studyBrief: StudyBrief | undefined =
      mode === "resources"
        ? {
            coreConcept: parsed.coreConcept!.trim(),
            keySubTopics: keyPoints,
            analogy: parsed.analogy!.trim(),
            readingAngles: Array.isArray(parsed.readingAngles)
              ? parsed.readingAngles.slice(0, 3)
              : [],
          }
        : undefined;
    let translationSource: "mayura:v1" | undefined;

    if (language !== "en-IN") {
      try {
        const [tKeys, tOutlines] = await Promise.all([
          Promise.all(
            finalKeyPoints.map((kp) =>
              translateTextChunked(client, kp, language, "en-IN")
            )
          ),
          Promise.all(
            finalOutlinePoints.map((op) =>
              translateTextChunked(client, op, language, "en-IN")
            )
          ),
        ]);
        finalKeyPoints = tKeys;
        finalOutlinePoints = tOutlines;

        if (studyBrief) {
          const [tCore, tAnalogy, tAngles] = await Promise.all([
            translateTextChunked(client, studyBrief.coreConcept, language, "en-IN"),
            translateTextChunked(client, studyBrief.analogy, language, "en-IN"),
            Promise.all(
              studyBrief.readingAngles.map((a) =>
                translateTextChunked(client, a, language, "en-IN")
              )
            ),
          ]);
          studyBrief = {
            coreConcept: tCore,
            keySubTopics: tKeys,
            analogy: tAnalogy,
            readingAngles: tAngles,
          };
        }
        translationSource = "mayura:v1";
      } catch (trErr) {
        console.warn("[/api/topic] Mayura translation skipped:", trErr);
      }
    }

    const payload: TopicApiResponse = {
      expectedKeyPoints: finalKeyPoints,
      outlinePoints: finalOutlinePoints,
      source: "sarvam-105b",
      language,
      ...(translationSource ? { translationSource } : {}),
      ...(studyBrief ? { studyBrief } : {}),
    };

    return NextResponse.json(payload);
  } catch (err) {
    console.error("[/api/topic] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to generate topic content from Sarvam AI. Please try again.",
      },
      { status: 502 }
    );
  }
}
