import { NextRequest } from "next/server";
import { API_LIMITS, enforceRateLimit, safeJsonParse } from "@/lib/rate-limit";
import { formatSarvamError, normalizeSpeechLanguage } from "@/lib/sarvam";
import {
  type CoworkStreamEvent,
  runStudioAnalysisPipeline,
} from "@/lib/sarvam-cowork";
import type {
  AcousticMetrics,
  DomainId,
  RecordingTemplateId,
  ScreenMode,
  SpeechLanguage,
} from "@/lib/types";

export const maxDuration = 120;
const MAX_AUDIO_BYTES = 25 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.studioAnalyzeStream);
  if (limited) return limited;

  let formData: FormData;
  try {
    formData = await req.formData();
  } catch {
    return new Response(JSON.stringify({ error: "Invalid multipart form data." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const audioFile = formData.get("audio") as File | null;
  if (audioFile && audioFile.size > MAX_AUDIO_BYTES) {
    return new Response(
      JSON.stringify({ error: "Audio recording must be 25 MB or smaller." }),
      {
        status: 413,
        headers: { "Content-Type": "application/json" },
      }
    );
  }

  const topicTitle = String(formData.get("topicTitle") || "Daily Practice Topic").slice(0, 200);
  const topicPrompt = String(formData.get("topicPrompt") || "").slice(0, 2000);
  const domain = String(formData.get("domain") || "tech") as DomainId;
  const template = String(formData.get("template") || "minimal") as RecordingTemplateId;
  const screenModeRaw = String(formData.get("screenMode") || "mobile");
  const screenMode: ScreenMode = screenModeRaw === "laptop" ? "laptop" : "mobile";
  const languageCode: SpeechLanguage = normalizeSpeechLanguage(
    String(formData.get("languageCode") || "en-IN")
  );
  const parsedKeyPoints = safeJsonParse<unknown>(
    String(formData.get("expectedKeyPoints") || "[]"),
    []
  );
  const expectedKeyPoints: string[] = Array.isArray(parsedKeyPoints)
    ? parsedKeyPoints.map(String).slice(0, 10)
    : [];
  const parsedKeyterms = safeJsonParse<unknown>(
    String(formData.get("keyterms") || "[]"),
    []
  );
  const keyterms: string[] = Array.isArray(parsedKeyterms)
    ? parsedKeyterms.map(String).slice(0, 30)
    : [];
  const parsedAcoustic = safeJsonParse<Partial<AcousticMetrics>>(
    String(formData.get("acoustic") || "{}"),
    {}
  );
  const acoustic: AcousticMetrics = {
    durationSeconds: 30,
    wpm: 130,
    pauseRatio: 0.15,
    volumeVariance: 65,
    pitchModulation: 65,
    averageRms: 0.12,
    silenceCount: 3,
    ...parsedAcoustic,
  };

  const audioBuffer =
    audioFile && audioFile.size > 0
      ? Buffer.from(await audioFile.arrayBuffer())
      : undefined;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CoworkStreamEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // disconnected
        }
      };

      try {
        await runStudioAnalysisPipeline(
          {
            audioBuffer,
            filename: audioFile?.name || "vakta-recording.webm",
            contentType: audioFile?.type,
            topicTitle,
            topicPrompt,
            domain,
            template,
            screenMode,
            languageCode,
            expectedKeyPoints,
            keyterms,
            acoustic,
          },
          send
        );
      } catch (err) {
        console.error("[/api/studio/analyze-stream] Error:", err);
        const formatted = formatSarvamError(
          err,
          "Failed to analyze recording with Sarvam AI."
        );
        send({ type: "error", error: formatted.message });
      } finally {
        try {
          controller.close();
        } catch {
          // already closed
        }
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
