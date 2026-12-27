import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { formatSarvamError, getSarvamClient } from "@/lib/sarvam";
import type { DubbingExportArtifact } from "@/lib/types";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ jobId: string }> }
) {
  const limited = enforceRateLimit(req, API_LIMITS.dubStatus);
  if (limited) return limited;

  try {
    const { jobId } = await context.params;
    const cleanId = jobId.trim();
    if (!cleanId) {
      return NextResponse.json({ error: "Missing job ID." }, { status: 400 });
    }

    const client = getSarvamClient();
    const [liveRes, exportRes] = await Promise.all([
      client.dubbing.getLiveStatus(cleanId),
      client.dubbing
        .getExportStatus(cleanId, { limit: 30 })
        .catch(() => null),
    ]);

    const live = liveRes.data;
    const exports: DubbingExportArtifact[] = (exportRes?.data?.exports || []).map(
      (item) => ({
        id: item.id,
        exportType: item.export_type,
        targetLanguage: item.target_language,
        status: item.status,
        isStale: item.is_stale,
        downloadUrl: item.download_url,
      })
    );

    return NextResponse.json({
      jobId: live.job_id,
      jobName: live.job_name,
      status: live.status,
      progress: live.progress ?? 0,
      currentStep: live.current_step,
      currentStepLabel: live.current_step_label,
      errorMessage: live.error_message,
      exports,
    });
  } catch (err) {
    console.error("[GET /api/studio/dub/[jobId]] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Could not fetch dubbing job status."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
