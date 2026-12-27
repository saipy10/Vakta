import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import {
  formatSarvamError,
  getSarvamClient,
  normalizeAudioContentType,
} from "@/lib/sarvam";

const MAX_BYTES = 10 * 1024 * 1024;

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.watermark);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    if (!file || file.size === 0) {
      return NextResponse.json(
        { error: "Upload an audio file to inspect." },
        { status: 400 }
      );
    }
    if (file.size > MAX_BYTES) {
      return NextResponse.json(
        { error: "Audio file must be 10 MB or smaller." },
        { status: 413 }
      );
    }

    const buffer = Buffer.from(await file.arrayBuffer());
    const client = getSarvamClient();
    const res = await client.voiceCloning.detectWatermark({
      file: {
        data: buffer,
        filename: file.name || "check.wav",
        contentType: normalizeAudioContentType(file.type || "audio/wav"),
      },
    });

    return NextResponse.json(res.data);
  } catch (err) {
    console.error("[POST /api/studio/voices/watermark] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Watermark detection failed."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
