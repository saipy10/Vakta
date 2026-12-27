import { NextRequest, NextResponse } from "next/server";
import { enforceRateLimit } from "@/lib/rate-limit";

const TOKEN_FACTORY_ENDPOINT = "https://api.sarvam.ai/v2/chat/completions";
const DEFAULT_MODEL = "sarvam-105b-conversations";

const TIP_RATE_LIMIT = {
  route: "token-factory-tip",
  limit: 20,
  windowMs: 60_000,
};

interface TokenFactoryChoice {
  message?: {
    content?: string;
  };
}

interface TokenFactoryResponse {
  choices?: TokenFactoryChoice[];
  model?: string;
  error?: { message?: string } | string;
}

/**
 * Independent, minimal endpoint powered by Sarvam Token Factory (OpenAI-compatible v2 API).
 * Returns a single concise public-speaking tip without affecting any other Vakta feature.
 */
export async function POST(req: NextRequest) {
  const limited = enforceRateLimit(req, TIP_RATE_LIMIT);
  if (limited) return limited;

  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    return NextResponse.json(
      { error: "SARVAM_API_KEY is missing from environment variables." },
      { status: 500 }
    );
  }

  const model = process.env.SARVAM_TOKEN_FACTORY_MODEL || DEFAULT_MODEL;

  try {
    const res = await fetch(TOKEN_FACTORY_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model,
        messages: [
          {
            role: "user",
            content:
              "Give me one fresh, practical public-speaking tip in one short sentence. No quotes, no intro, no markdown.",
          },
        ],
        temperature: 0.9,
        max_tokens: 120,
      }),
    });

    const data = (await res.json().catch(() => ({}))) as TokenFactoryResponse;

    if (!res.ok) {
      const errMsg =
        typeof data.error === "string"
          ? data.error
          : data.error?.message || `Sarvam Token Factory error (${res.status}).`;
      return NextResponse.json({ error: errMsg }, { status: res.status });
    }

    const tip = data.choices?.[0]?.message?.content?.trim();
    if (!tip) {
      return NextResponse.json(
        { error: "Sarvam Token Factory returned an empty tip." },
        { status: 502 }
      );
    }

    return NextResponse.json({
      tip,
      model: data.model || model,
      provider: "sarvam-token-factory",
    });
  } catch (err) {
    console.error("[/api/token-factory-tip] Error:", err);
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Failed to reach Sarvam Token Factory.",
      },
      { status: 502 }
    );
  }
}
