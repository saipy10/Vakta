import { NextRequest } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { formatSarvamError, normalizeSpeechLanguage } from "@/lib/sarvam";
import {
  type CoworkStreamEvent,
  runCoworkPrepPipeline,
} from "@/lib/sarvam-cowork";
import type { DomainId } from "@/lib/types";

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.coworkPrep);
  if (limited) return limited;

  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return new Response(JSON.stringify({ error: "Invalid JSON body." }), {
      status: 400,
      headers: { "Content-Type": "application/json" },
    });
  }

  const goal = String(body.goal || "").trim().slice(0, 400);
  const domain = String(body.domain || "tech").slice(0, 40) as DomainId;
  const audience =
    String(body.audience || "General Audience").trim().slice(0, 120) ||
    "General Audience";
  const language = normalizeSpeechLanguage(
    typeof body.language === "string" ? body.language : undefined
  );
  const targetMinutes = Number(body.targetMinutes || 2);
  const expectedKeyPoints = Array.isArray(body.expectedKeyPoints)
    ? body.expectedKeyPoints.map(String).slice(0, 8)
    : [];
  const documentText = String(body.documentText || "").trim().slice(0, 8000);
  const documentName = String(body.documentName || "").trim().slice(0, 180) || undefined;

  const encoder = new TextEncoder();

  const stream = new ReadableStream({
    async start(controller) {
      const send = (event: CoworkStreamEvent) => {
        try {
          controller.enqueue(
            encoder.encode(`data: ${JSON.stringify(event)}\n\n`)
          );
        } catch {
          // client disconnected
        }
      };

      try {
        await runCoworkPrepPipeline(
          {
            goal,
            domain,
            audience,
            language,
            targetMinutes: Number.isFinite(targetMinutes) ? targetMinutes : 2,
            expectedKeyPoints,
            documentText: documentText || undefined,
            documentName,
          },
          send
        );
      } catch (err) {
        console.error("[/api/studio/cowork/prep] Error:", err);
        const formatted = formatSarvamError(
          err,
          "Sarvam Cowork failed to prepare your studio script."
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
