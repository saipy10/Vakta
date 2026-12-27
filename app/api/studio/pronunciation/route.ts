import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";
import { formatSarvamError, getSarvamClient } from "@/lib/sarvam";
import type { PronunciationDictSummary } from "@/lib/types";

function countWords(pronunciations: Record<string, Record<string, string>>): number {
  return Object.values(pronunciations).reduce(
    (sum, langMap) => sum + Object.keys(langMap || {}).length,
    0
  );
}

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.pronunciation);
  if (limited) return limited;

  try {
    const client = getSarvamClient();
    const listRes = await client.pronunciationDictionary.list();
    const ids = listRes.dictionaries || [];

    const details = await Promise.all(
      ids.slice(0, 10).map(async (id): Promise<PronunciationDictSummary> => {
        try {
          const data = await client.pronunciationDictionary.get(id);
          const pronunciations = data.pronunciations || {};
          return {
            id,
            pronunciations,
            wordCount: countWords(pronunciations),
          };
        } catch {
          return { id, pronunciations: {}, wordCount: 0 };
        }
      })
    );

    return NextResponse.json({
      dictionaries: details,
      count: listRes.dictionary_count ?? details.length,
    });
  } catch (err) {
    console.error("[GET /api/studio/pronunciation] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Could not load pronunciation dictionaries."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}

export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.pronunciation);
  if (limited) return limited;

  try {
    const body = (await req.json()) as {
      pronunciations?: Record<string, Record<string, string>>;
    };
    const pronunciations = body.pronunciations;
    if (!pronunciations || typeof pronunciations !== "object") {
      return NextResponse.json(
        { error: "Provide a pronunciations mapping object." },
        { status: 400 }
      );
    }

    const total = countWords(pronunciations);
    if (total === 0) {
      return NextResponse.json(
        { error: "Add at least one word-to-pronunciation entry." },
        { status: 400 }
      );
    }
    if (total > 100) {
      return NextResponse.json(
        { error: "Maximum 100 words per pronunciation dictionary." },
        { status: 400 }
      );
    }

    const client = getSarvamClient();
    const jsonBuffer = Buffer.from(JSON.stringify({ pronunciations }), "utf-8");
    const created = await client.pronunciationDictionary.create({
      file: {
        data: jsonBuffer,
        filename: "pronunciations.json",
        contentType: "application/json",
      },
    });

    return NextResponse.json({
      id: created.dictionary_id,
      pronunciations,
      wordCount: total,
    } satisfies PronunciationDictSummary);
  } catch (err) {
    console.error("[POST /api/studio/pronunciation] Error:", err);
    const formatted = formatSarvamError(
      err,
      "Could not create pronunciation dictionary."
    );
    return NextResponse.json(
      { error: formatted.message },
      { status: formatted.status }
    );
  }
}
