import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { formatSarvamError, getSarvamClient } from "@/lib/sarvam";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, API_LIMITS.voices);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const cleanId = id.trim();
    if (!cleanId) {
      return NextResponse.json({ error: "Missing voice ID." }, { status: 400 });
    }
    const client = getSarvamClient();
    const res = await client.voiceCloning.getVoice(cleanId);
    return NextResponse.json(res.data);
  } catch (err) {
    console.error("[GET /api/studio/voices/[id]] Error:", err);
    const formatted = formatSarvamError(err, "Could not fetch voice details.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, API_LIMITS.voices);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const cleanId = id.trim();
    if (!cleanId) {
      return NextResponse.json({ error: "Missing voice ID." }, { status: 400 });
    }
    const client = getSarvamClient();
    await client.voiceCloning.deleteVoice(cleanId);
    return NextResponse.json({ deleted: true, id: cleanId });
  } catch (err) {
    console.error("[DELETE /api/studio/voices/[id]] Error:", err);
    const formatted = formatSarvamError(err, "Could not delete cloned voice.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
