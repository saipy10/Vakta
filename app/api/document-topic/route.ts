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

export const maxDuration = 60;

const MAX_DOC_BYTES = 10 * 1024 * 1024;
const ALLOWED_MIME_PREFIXES = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/tiff",
];
const POLL_INTERVAL_MS = 1500;
const MAX_POLL_ATTEMPTS = 30;
const MAX_EXTRACTED_CHARS = 12_000;

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function normalizeDocContentType(rawType?: string | null, filename = ""): string {
  const clean = (rawType || "").split(";")[0].trim().toLowerCase();
  if (clean) return clean;
  const lower = filename.toLowerCase();
  if (lower.endsWith(".pdf")) return "application/pdf";
  if (lower.endsWith(".png")) return "image/png";
  if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) return "image/jpeg";
  if (lower.endsWith(".tif") || lower.endsWith(".tiff")) return "image/tiff";
  return "application/octet-stream";
}

function stripSimpleHtml(text: string): string {
  return text.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").trim();
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.documentTopic);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const docFile = formData.get("file") as File | null;
    const language: SpeechLanguage = normalizeSpeechLanguage(
      String(formData.get("language") || "en-IN")
    );

    if (!docFile || docFile.size === 0) {
      return NextResponse.json(
        { error: "Please upload a PDF or image document." },
        { status: 400 }
      );
    }

    if (docFile.size > MAX_DOC_BYTES) {
      return NextResponse.json(
        { error: "Document must be 10 MB or smaller." },
        { status: 413 }
      );
    }

    const contentType = normalizeDocContentType(docFile.type, docFile.name);
    if (!ALLOWED_MIME_PREFIXES.some((prefix) => contentType.startsWith(prefix))) {
      return NextResponse.json(
        { error: "Unsupported file type. Upload a PDF, PNG, JPEG, or TIFF document." },
        { status: 400 }
      );
    }

    const buffer = Buffer.from(await docFile.arrayBuffer());
    const client = getSarvamClient();

    // Step 1: Parse document using Sarvam Document AI
    const startJob = await client.docAi.parse({
      file: [
        {
          data: buffer,
          filename: docFile.name || "document.pdf",
          contentType,
        },
      ],
      language,
      output_format: "md",
      digital_text: true,
    });

    const jobId = startJob.job_id;
    let status = startJob.status;
    let pageCount = 0;

    for (let attempt = 0; attempt < MAX_POLL_ATTEMPTS; attempt++) {
      if (
        status === "completed" ||
        status === "partially_completed" ||
        status === "failed" ||
        status === "rejected"
      ) {
        break;
      }
      await sleep(POLL_INTERVAL_MS);
      const poll = await client.docAi.getStatus(jobId);
      status = poll.status;
      pageCount = poll.usage?.pages_processed || poll.usage?.pages_total || pageCount;
    }

    if (status !== "completed" && status !== "partially_completed") {
      throw new Error(
        status === "failed" || status === "rejected"
          ? `Document AI could not parse this file (status: ${status}).`
          : "Document AI parsing timed out. Try a shorter PDF or fewer pages."
      );
    }

    const results = await client.docAi.getResults(jobId);
    if (results.type !== "digitise") {
      throw new Error("Unexpected Document AI result format.");
    }

    const textParts: string[] = [];
    for (const doc of results.documents || []) {
      if (typeof doc.page_count === "number" && doc.page_count > pageCount) {
        pageCount = doc.page_count;
      }
      const pages = [...(doc.pages || [])].sort(
        (a, b) => (a.page_num ?? 0) - (b.page_num ?? 0)
      );
      for (const page of pages) {
        const blocks = [...(page.blocks || [])].sort(
          (a, b) => (a.reading_order ?? 0) - (b.reading_order ?? 0)
        );
        for (const block of blocks) {
          const raw = block.text?.trim();
          if (!raw) continue;
          textParts.push(
            block.layout_tag === "table" ? stripSimpleHtml(raw) : raw
          );
        }
      }
    }

    const extractedText = textParts.join("\n").trim().slice(0, MAX_EXTRACTED_CHARS);
    if (!extractedText) {
      throw new Error("No readable text was found in the uploaded document.");
    }

    // Step 2: Turn extracted content into a 3-minute speaking practice capsule
    const capsulePrompt = `You are an expert speaking coach for Vakta.
A speaker just uploaded "${docFile.name}" and wants to practice presenting it in 3 minutes.
Based ONLY on the parsed document text below, create a crisp practice capsule.

PARSED DOCUMENT TEXT:
"""
${extractedText}
"""

Return ONLY valid JSON with this exact schema:
{
  "title": "Concise, compelling talk title (max 12 words)",
  "prompt": "1-2 sentence speaking prompt guiding how to present this document",
  "coreConcept": "2-3 sentence summary of the document's core message",
  "expectedKeyPoints": ["4 to 5 specific points from the document the speaker must cover"],
  "outlinePoints": ["Matching concise 3-word cue for each key point"],
  "analogy": "1 memorable analogy to help explain the document clearly",
  "readingAngles": ["2 to 3 follow-up angles or likely audience questions"]
}`;

    const completion = await client.chat.completions({
      model: "sarvam-105b",
      messages: [{ role: "user", content: capsulePrompt }],
      temperature: 0.4,
      reasoning_effort: "low",
      max_tokens: 2048,
      response_format: { type: "json_object" },
    });

    const content = completion.choices[0]?.message?.content ?? "";
    const parsed = extractJsonBlock<{
      title?: string;
      prompt?: string;
      coreConcept?: string;
      expectedKeyPoints?: string[];
      outlinePoints?: string[];
      analogy?: string;
      readingAngles?: string[];
    }>(content);

    const keyPoints = Array.isArray(parsed.expectedKeyPoints)
      ? parsed.expectedKeyPoints
          .slice(0, 5)
          .filter((p) => typeof p === "string" && p.trim())
      : [];

    if (!parsed.title?.trim() || !parsed.prompt?.trim() || keyPoints.length === 0) {
      throw new Error("Sarvam 105B returned an incomplete capsule for this document.");
    }

    let finalTitle = parsed.title.trim();
    let finalPrompt = parsed.prompt.trim();
    let finalKeyPoints = keyPoints;
    let finalOutlinePoints =
      Array.isArray(parsed.outlinePoints) && parsed.outlinePoints.length > 0
        ? parsed.outlinePoints.slice(0, 5).map(toThreeWordOutline)
        : keyPoints.map(toThreeWordOutline);
    let studyBrief: StudyBrief = {
      coreConcept: parsed.coreConcept?.trim() || finalPrompt,
      keySubTopics: keyPoints,
      analogy: parsed.analogy?.trim() || "",
      readingAngles: Array.isArray(parsed.readingAngles)
        ? parsed.readingAngles.slice(0, 3)
        : [],
    };
    let translationSource: "mayura:v1" | undefined;

    if (language !== "en-IN") {
      try {
        const [tTitle, tPrompt, tCore, tAnalogy, tKeys, tOutlines, tAngles] =
          await Promise.all([
            translateTextChunked(client, finalTitle, language, "auto"),
            translateTextChunked(client, finalPrompt, language, "auto"),
            translateTextChunked(client, studyBrief.coreConcept, language, "auto"),
            studyBrief.analogy
              ? translateTextChunked(client, studyBrief.analogy, language, "auto")
              : Promise.resolve(""),
            Promise.all(
              finalKeyPoints.map((kp) =>
                translateTextChunked(client, kp, language, "auto")
              )
            ),
            Promise.all(
              finalOutlinePoints.map((op) =>
                translateTextChunked(client, op, language, "auto")
              )
            ),
            Promise.all(
              studyBrief.readingAngles.map((a) =>
                translateTextChunked(client, a, language, "auto")
              )
            ),
          ]);

        finalTitle = tTitle;
        finalPrompt = tPrompt;
        finalKeyPoints = tKeys;
        finalOutlinePoints = tOutlines;
        studyBrief = {
          coreConcept: tCore,
          keySubTopics: tKeys,
          analogy: tAnalogy,
          readingAngles: tAngles,
        };
        translationSource = "mayura:v1";
      } catch (trErr) {
        console.warn("[/api/document-topic] Mayura translation skipped:", trErr);
      }
    }

    return NextResponse.json({
      title: finalTitle,
      prompt: finalPrompt,
      expectedKeyPoints: finalKeyPoints,
      outlinePoints: finalOutlinePoints,
      studyBrief,
      documentName: docFile.name,
      pageCount: pageCount || 1,
      language,
      source: "sarvam-doc-ai+105b",
      ...(translationSource ? { translationSource } : {}),
    });
  } catch (err) {
    console.error("[/api/document-topic] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to parse document with Sarvam Document AI.",
      },
      { status: 500 }
    );
  }
}
