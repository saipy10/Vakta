import { NextRequest, NextResponse } from "next/server";
import type { SarvamAI } from "sarvamai";
import { API_LIMITS, enforceRateLimit, safeJsonParse } from "@/lib/rate-limit";
import {
  formatSarvamError,
  getSarvamClient,
  toDubbingLanguageCode,
  toDubbingSourceLanguage,
} from "@/lib/sarvam";
import type { DubbingJobRecord } from "@/lib/types";

export const maxDuration = 60;
const MAX_MEDIA_BYTES = 50 * 1024 * 1024;

const VALID_REGISTERS = new Set<SarvamAI.DubbingRegister>([
  "formal",
  "common-indic",
  "classic-colloquial",
  "modern-colloquial",
  "academic",
  "auto",
]);

const VALID_EXPORTS = new Set<SarvamAI.DubbingExportOption>([
  "video",
  "audio",
  "srt",
]);

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.dub);
  if (limited) return limited;

  try {
    const formData = await req.formData();
    const mediaFile = formData.get("file") as File | null;
    const srcLangRaw = String(formData.get("srcLang") || "auto");
    const targetLangsRaw = safeJsonParse<unknown>(
      String(formData.get("targetLangs") || '["hi-IN"]'),
      ["hi-IN"]
    );
    const exportOptionsRaw = safeJsonParse<unknown>(
      String(formData.get("exportOptions") || '["video","audio","srt"]'),
      ["video", "audio", "srt"]
    );
    const registerRaw = String(formData.get("register") || "modern-colloquial");
    const voiceCloning = String(formData.get("voiceCloning") ?? "true") !== "false";
    const jobName =
      String(formData.get("jobName") || mediaFile?.name || "vakta-studio-dub")
        .trim()
        .slice(0, 80) || "vakta-studio-dub";

    if (!mediaFile || mediaFile.size === 0) {
      return NextResponse.json(
        { error: "Provide a recorded video/audio take or upload a media file." },
        { status: 400 }
      );
    }

    if (mediaFile.size > MAX_MEDIA_BYTES) {
      return NextResponse.json(
        { error: "Media file must be 50 MB or smaller for Studio dubbing." },
        { status: 413 }
      );
    }

    const targetLangs = Array.from(
      new Set(
        (Array.isArray(targetLangsRaw) ? targetLangsRaw : ["hi-IN"]).map((l) =>
          toDubbingLanguageCode(String(l))
        )
      )
    ).slice(0, 5);

    if (targetLangs.length === 0) {
      return NextResponse.json(
        { error: "Select at least one target Indian language." },
        { status: 400 }
      );
    }

    const exportOptions = (Array.isArray(exportOptionsRaw)
      ? exportOptionsRaw
      : ["video", "audio", "srt"]
    )
      .map(String)
      .filter((o): o is SarvamAI.DubbingExportOption =>
        VALID_EXPORTS.has(o as SarvamAI.DubbingExportOption)
      );

    const register: SarvamAI.DubbingRegister = VALID_REGISTERS.has(
      registerRaw as SarvamAI.DubbingRegister
    )
      ? (registerRaw as SarvamAI.DubbingRegister)
      : "modern-colloquial";

    const srcLang = toDubbingSourceLanguage(srcLangRaw);
    const contentType =
      (mediaFile.type || "").split(";")[0].trim() ||
      (mediaFile.name.endsWith(".mp4") ? "video/mp4" : "video/webm");

    const client = getSarvamClient();

    // Step 1: Create Sarvam Content Studio Dubbing Job
    const created = await client.dubbing.create({
      src_lang: srcLang,
      target_langs: targetLangs,
      export_options:
        exportOptions.length > 0 ? exportOptions : ["video", "audio", "srt"],
      voice_cloning: voiceCloning,
      num_speakers: 1,
      disable_watermark: true,
      register,
      editor_flow: false,
      job_name: jobName,
    });

    const jobId = created.data.job_id;
    const uploadUrl = created.data.upload_url;
    if (!jobId || !uploadUrl) {
      throw new Error("Sarvam Dubbing did not return a job ID or upload URL.");
    }

    // Step 2: Upload raw media bytes to Sarvam's signed blob URL
    const buffer = Buffer.from(await mediaFile.arrayBuffer());
    const uploadRes = await fetch(uploadUrl, {
      method: "PUT",
      body: new Uint8Array(buffer),
      headers: {
        "Content-Type": contentType,
        "x-ms-blob-type": "BlockBlob",
      },
    });
    if (!uploadRes.ok) {
      throw new Error(
        `Dubbing media upload failed (${uploadRes.status} ${uploadRes.statusText}).`
      );
    }

    // Step 3: Kick off the pipeline
    await client.dubbing.start(jobId);

    const record: DubbingJobRecord = {
      jobId,
      jobName,
      srcLang,
      targetLangs,
      register,
      voiceCloning,
      exportOptions: exportOptions.length > 0 ? exportOptions : ["video", "audio", "srt"],
      status: "queued",
      progress: 5,
      currentStepLabel: "Queued in Sarvam Dubbing pipeline",
      exports: [],
      createdAt: new Date().toISOString(),
    };

    return NextResponse.json(record);
  } catch (err) {
    console.error("[POST /api/studio/dub] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Failed to start Sarvam Dubbing job."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
