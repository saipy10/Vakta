import { NextRequest, NextResponse } from "next/server";

interface Bucket {
  count: number;
  resetAt: number;
}

export interface RateLimitConfig {
  /** Logical route bucket name (e.g. "analyze", "topic"). */
  route: string;
  /** Maximum requests allowed per window. */
  limit: number;
  /** Window duration in milliseconds. */
  windowMs: number;
}

export interface RateLimitResult {
  allowed: boolean;
  limit: number;
  remaining: number;
  resetAt: number;
  retryAfterSeconds: number;
}

const MAX_BUCKETS = 2000;
const store = new Map<string, Bucket>();

function getClientKey(req: NextRequest, route: string): string {
  const forwarded = req.headers.get("x-forwarded-for");
  const ip = forwarded
    ? forwarded.split(",")[0].trim()
    : req.headers.get("x-real-ip")?.trim() || "local";
  return `${route}:${ip}`;
}

function pruneExpired(now: number) {
  if (store.size < MAX_BUCKETS) return;
  for (const [key, bucket] of store.entries()) {
    if (bucket.resetAt <= now) {
      store.delete(key);
    }
  }
  // If still full after pruning expired entries, drop oldest inserted entries.
  if (store.size >= MAX_BUCKETS) {
    const excess = store.size - MAX_BUCKETS + 100;
    let removed = 0;
    for (const key of store.keys()) {
      store.delete(key);
      removed += 1;
      if (removed >= excess) break;
    }
  }
}

/**
 * Simple in-memory fixed-window rate limiter.
 * Appropriate for single-instance / hackathon deployments without Redis.
 */
export function checkRateLimit(
  req: NextRequest,
  config: RateLimitConfig
): RateLimitResult {
  const now = Date.now();
  pruneExpired(now);

  const key = getClientKey(req, config.route);
  const existing = store.get(key);

  if (!existing || existing.resetAt <= now) {
    const resetAt = now + config.windowMs;
    store.set(key, { count: 1, resetAt });
    return {
      allowed: true,
      limit: config.limit,
      remaining: Math.max(0, config.limit - 1),
      resetAt,
      retryAfterSeconds: Math.ceil(config.windowMs / 1000),
    };
  }

  existing.count += 1;
  const remaining = Math.max(0, config.limit - existing.count);
  const retryAfterSeconds = Math.max(1, Math.ceil((existing.resetAt - now) / 1000));

  return {
    allowed: existing.count <= config.limit,
    limit: config.limit,
    remaining,
    resetAt: existing.resetAt,
    retryAfterSeconds,
  };
}

export function rateLimitResponse(result: RateLimitResult): NextResponse {
  return NextResponse.json(
    {
      error: `Too many requests. Please try again in ${result.retryAfterSeconds}s.`,
    },
    {
      status: 429,
      headers: {
        "Retry-After": String(result.retryAfterSeconds),
        "X-RateLimit-Limit": String(result.limit),
        "X-RateLimit-Remaining": "0",
        "X-RateLimit-Reset": String(Math.ceil(result.resetAt / 1000)),
      },
    }
  );
}

/**
 * Returns a 429 NextResponse if the request exceeds the configured limit,
 * otherwise returns null so the handler can proceed.
 */
export function enforceRateLimit(
  req: NextRequest,
  config: RateLimitConfig
): NextResponse | null {
  const result = checkRateLimit(req, config);
  return result.allowed ? null : rateLimitResponse(result);
}

export function safeJsonParse<T>(raw: string, fallback: T): T {
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export const API_LIMITS = {
  analyze: { route: "analyze", limit: 10, windowMs: 60_000 },
  testSpeech: { route: "test-speech", limit: 10, windowMs: 60_000 },
  documentTopic: { route: "document-topic", limit: 6, windowMs: 60_000 },
  topic: { route: "topic", limit: 20, windowMs: 60_000 },
  dictate: { route: "dictate", limit: 20, windowMs: 60_000 },
  coachAudio: { route: "coach-audio", limit: 20, windowMs: 60_000 },
  translate: { route: "translate", limit: 30, windowMs: 60_000 },
  characterScript: { route: "character-script", limit: 20, windowMs: 60_000 },
  characterFeedback: { route: "character-feedback", limit: 12, windowMs: 60_000 },
  coworkPrep: { route: "cowork-prep", limit: 12, windowMs: 60_000 },
  studioAnalyzeStream: { route: "studio-analyze-stream", limit: 10, windowMs: 60_000 },
  lineEdit: { route: "line-edit", limit: 30, windowMs: 60_000 },
  voices: { route: "voices", limit: 15, windowMs: 60_000 },
  voiceSynthesize: { route: "voice-synthesize", limit: 25, windowMs: 60_000 },
  watermark: { route: "watermark", limit: 5, windowMs: 60_000 },
  pronunciation: { route: "pronunciation", limit: 20, windowMs: 60_000 },
  dub: { route: "dub", limit: 8, windowMs: 60_000 },
  dubStatus: { route: "dub-status", limit: 60, windowMs: 60_000 },
  studioStatus: { route: "studio-status", limit: 60, windowMs: 60_000 },
} as const satisfies Record<string, RateLimitConfig>;
