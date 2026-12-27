import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { formatSarvamError, getSarvamClient } from "@/lib/sarvam";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, API_LIMITS.pronunciation);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const client = getSarvamClient();
    const data = await client.pronunciationDictionary.get(id.trim());
    return NextResponse.json({ id: id.trim(), pronunciations: data.pronunciations });
  } catch (err) {
    console.error("[GET /api/studio/pronunciation/[id]] Error:", err);
    const formatted = formatSarvamError(err, "Dictionary not found.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const limited = enforceRateLimit(req, API_LIMITS.pronunciation);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const body = (await req.json()) as {
      pronunciations?: Record<string, Record<string, string>>;
    };
    if (!body.pronunciations || typeof body.pronunciations !== "object") {
      return NextResponse.json(
        { error: "Provide pronunciations mapping to update." },
        { status: 400 }
      );
    }

    const client = getSarvamClient();
    const jsonBuffer = Buffer.from(
      JSON.stringify({ pronunciations: body.pronunciations }),
      "utf-8"
    );
    const updated = await client.pronunciationDictionary.update({
      dict_id: id.trim(),
      file: {
        data: jsonBuffer,
        filename: "pronunciations.json",
        contentType: "application/json",
      },
    });
    return NextResponse.json(updated);
  } catch (err) {
    console.error("[PATCH /api/studio/pronunciation/[id]] Error:", err);
    const formatted = formatSarvamError(err, "Could not update dictionary.");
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
  const limited = enforceRateLimit(req, API_LIMITS.pronunciation);
  if (limited) return limited;

  try {
    const { id } = await context.params;
    const client = getSarvamClient();
    await client.pronunciationDictionary.delete({ dict_id: id.trim() });
    return NextResponse.json({ deleted: true, id: id.trim() });
  } catch (err) {
    console.error("[DELETE /api/studio/pronunciation/[id]] Error:", err);
    const formatted = formatSarvamError(err, "Could not delete dictionary.");
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
