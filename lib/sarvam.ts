import { SarvamAIClient, type SarvamAI } from "sarvamai";
import { DEFAULT_SPEECH_LANGUAGE, isSpeechLanguage } from "./languages";
import type { SpeechLanguage } from "./types";
export {
  buildSrtFromWords,
  extractKeyterms,
  splitTranscriptIntoLines,
} from "./studio-helpers";

let cachedClient: SarvamAIClient | null = null;
let cachedApiKey: string | null = null;

export function getSarvamClient(): SarvamAIClient {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is missing from environment variables.");
  }
  if (!cachedClient || cachedApiKey !== apiKey) {
    cachedClient = new SarvamAIClient({
      apiSubscriptionKey: apiKey,
    });
    cachedApiKey = apiKey;
  }
  return cachedClient;
}

export function normalizeSpeechLanguage(raw?: string | null): SpeechLanguage {
  if (isSpeechLanguage(raw)) {
    return raw;
  }
  return DEFAULT_SPEECH_LANGUAGE;
}

export function normalizeAudioContentType(rawType?: string | null): string {
  const base = (rawType || "").split(";")[0].trim().toLowerCase();
  return base || "audio/webm";
}

export function extractJsonBlock<T>(rawText: string): T {
  const trimmed = rawText.trim();
  if (!trimmed) {
    throw new Error("Model returned an empty response (expected JSON).");
  }
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  const firstBrace = candidate.indexOf("{");
  const lastBrace = candidate.lastIndexOf("}");
  if (firstBrace === -1 || lastBrace <= firstBrace) {
    throw new Error(
      `No valid JSON object found in model response: ${candidate.slice(0, 160)}`
    );
  }
  const jsonStr = candidate.slice(firstBrace, lastBrace + 1);
  return JSON.parse(jsonStr) as T;
}

const MAYURA_MAX_CHARS = 900;

function splitTextForTranslation(text: string, maxLen = MAYURA_MAX_CHARS): string[] {
  const trimmed = text.trim();
  if (!trimmed) return [];
  if (trimmed.length <= maxLen) return [trimmed];

  const chunks: string[] = [];
  let remaining = trimmed;

  while (remaining.length > maxLen) {
    const slice = remaining.slice(0, maxLen);
    let splitIdx = Math.max(
      slice.lastIndexOf("\n"),
      slice.lastIndexOf(". "),
      slice.lastIndexOf("। "),
      slice.lastIndexOf("? "),
      slice.lastIndexOf("! ")
    );
    if (splitIdx < maxLen * 0.4) {
      splitIdx = slice.lastIndexOf(" ");
    }
    if (splitIdx <= 0) {
      splitIdx = maxLen;
    } else if (slice[splitIdx] === "." || slice[splitIdx] === "।" || slice[splitIdx] === "?" || slice[splitIdx] === "!") {
      splitIdx += 1;
    }
    chunks.push(remaining.slice(0, splitIdx).trim());
    remaining = remaining.slice(splitIdx).trim();
  }

  if (remaining) chunks.push(remaining);
  return chunks;
}

export async function translateTextChunked(
  client: SarvamAIClient,
  text: string,
  targetLanguage: SpeechLanguage,
  sourceLanguage: SpeechLanguage | "auto" = "auto"
): Promise<string> {
  const trimmed = text.trim();
  if (!trimmed) return "";
  if (sourceLanguage !== "auto" && sourceLanguage === targetLanguage) {
    return trimmed;
  }

  const chunks = splitTextForTranslation(trimmed);
  const translatedChunks: string[] = [];

  for (const chunk of chunks) {
    const res = await client.text.translate({
      input: chunk,
      source_language_code: sourceLanguage,
      target_language_code: targetLanguage,
      model: "mayura:v1",
      mode: "modern-colloquial",
    });
    translatedChunks.push(res.translated_text?.trim() || chunk);
  }

  return translatedChunks.join(" ");
}

export function mapPrismScoreToHundred(
  expectedScore: number,
  maxLevelIndex: number
): number {
  if (!Number.isFinite(expectedScore) || maxLevelIndex <= 0) return 50;
  return Math.max(0, Math.min(100, Math.round((expectedScore / maxLevelIndex) * 100)));
}

const REALTIME_STT_MAX_SECONDS = 28;
const BATCH_STT_POLL_INTERVAL_MS = 1500;
const BATCH_STT_TIMEOUT_MS = 180_000;

export interface TranscribeAudioOptions {
  buffer: Buffer;
  filename?: string;
  contentType?: string | null;
  durationSeconds?: number;
  languageCode?: SarvamAI.SpeechToTextLanguage;
  mode?: SarvamAI.Mode;
  model?: SarvamAI.SpeechToTextBatchModel;
  /** Up to 50 domain-specific keyterms to bias Saaras v4 recognition. */
  keyterms?: string[];
  /** Request word or segment timestamps from Saaras v4. */
  timestampGranularity?: SarvamAI.TimestampGranularity;
}

export function toDubbingLanguageCode(
  raw?: string | null
): SarvamAI.DubbingLanguage {
  const normalized = normalizeSpeechLanguage(raw);
  if (normalized === "od-IN") return "or-IN";
  return normalized as SarvamAI.DubbingLanguage;
}

export function toDubbingSourceLanguage(
  raw?: string | null
): SarvamAI.DubbingSourceLanguage {
  if (!raw || raw === "auto") return "auto";
  if (raw === "od-IN") return "or-IN";
  if (isSpeechLanguage(raw)) return raw as SarvamAI.DubbingSourceLanguage;
  return "auto";
}

export interface FormattedSarvamError {
  status: number;
  message: string;
}

/**
 * Extracts clean HTTP status and user-safe message from Sarvam SDK errors
 * (including validation/tier/quota errors) without leaking internals.
 */
export function formatSarvamError(
  err: unknown,
  fallbackMessage = "Sarvam AI request failed."
): FormattedSarvamError {
  if (err && typeof err === "object") {
    const statusCode =
      "statusCode" in err && typeof (err as { statusCode?: unknown }).statusCode === "number"
        ? (err as { statusCode: number }).statusCode
        : "status" in err && typeof (err as { status?: unknown }).status === "number"
        ? (err as { status: number }).status
        : 500;
    const rawBody =
      "body" in err ? (err as { body?: unknown }).body : undefined;
    let bodyMessage = "";
    if (rawBody && typeof rawBody === "object") {
      const b = rawBody as Record<string, unknown>;
      const nested =
        b.error && typeof b.error === "object"
          ? (b.error as Record<string, unknown>)
          : undefined;
      const candidate =
        (typeof b.message === "string" && b.message) ||
        (typeof nested?.message === "string" && nested.message) ||
        (typeof b.detail === "string" && b.detail) ||
        "";
      if (candidate) bodyMessage = candidate;
      if (Array.isArray(b.failure_reasons) && b.failure_reasons.length > 0) {
        bodyMessage = `${bodyMessage ? `${bodyMessage}: ` : ""}${b.failure_reasons.map(String).join("; ")}`;
      }
    }
    const rawMsg = err instanceof Error ? err.message : "";
    const message = bodyMessage || rawMsg || fallbackMessage;
    const safeStatus =
      statusCode >= 400 && statusCode <= 599 ? statusCode : 500;
    return { status: safeStatus, message: message.slice(0, 420) };
  }
  return {
    status: 500,
    message: err instanceof Error ? err.message : fallbackMessage,
  };
}

function isSttDurationLimitError(err: unknown): boolean {
  const msg = err instanceof Error ? err.message : String(err);
  const rawBody =
    err && typeof err === "object" && "body" in err
      ? (err as { body?: unknown }).body
      : undefined;
  const bodyStr =
    typeof rawBody === "object" && rawBody !== null
      ? JSON.stringify(rawBody)
      : String(rawBody ?? "");
  const combined = `${msg} ${bodyStr}`.toLowerCase();
  return (
    combined.includes("30 seconds") ||
    combined.includes("batch api") ||
    (combined.includes("duration") && combined.includes("exceeds"))
  );
}

function sanitizeBatchFilename(filename?: string): string {
  const base = (filename || "recording.webm").split(/[/\\]/).pop() || "recording.webm";
  const cleaned = base.replace(/[^a-zA-Z0-9._-]/g, "_");
  return cleaned || "recording.webm";
}

async function transcribeViaBatchJob(
  client: SarvamAIClient,
  options: {
    buffer: Buffer;
    filename: string;
    contentType: string;
    languageCode: SarvamAI.SpeechToTextLanguage;
    mode: SarvamAI.Mode;
    model: SarvamAI.SpeechToTextBatchModel;
    keyterms?: string[];
    timestampGranularity?: SarvamAI.TimestampGranularity;
  }
): Promise<SarvamAI.SpeechToTextResponse> {
  const job = await client.speechToTextJob.createJob({
    model: options.model,
    mode: options.mode,
    languageCode: options.languageCode,
    ...(options.timestampGranularity
      ? { timestampGranularity: options.timestampGranularity }
      : {}),
    ...(options.keyterms && options.keyterms.length > 0
      ? { keyterms: options.keyterms.slice(0, 50) }
      : {}),
  });

  const uploadLinks = await client.speechToTextJob.getUploadLinks({
    job_id: job.jobId,
    files: [options.filename],
  });
  const uploadUrl = uploadLinks.upload_urls?.[options.filename]?.file_url;
  if (!uploadUrl) {
    throw new Error("Sarvam Batch STT did not return an upload URL.");
  }

  const uploadRes = await fetch(uploadUrl, {
    method: "PUT",
    body: new Uint8Array(options.buffer),
    headers: {
      "x-ms-blob-type": "BlockBlob",
      "Content-Type": options.contentType,
    },
  });
  if (!uploadRes.ok) {
    throw new Error(
      `Sarvam Batch STT upload failed (${uploadRes.status} ${uploadRes.statusText}).`
    );
  }

  await job.start();

  const deadline = Date.now() + BATCH_STT_TIMEOUT_MS;
  while (true) {
    const status = await job.getStatus();
    const state = status.job_state.toLowerCase();

    if (state === "failed") {
      const fileError = status.job_details?.find((d) => d.error_message)?.error_message;
      throw new Error(
        status.error_message || fileError || "Sarvam Batch STT job failed."
      );
    }

    if (state === "completed" || state === "partiallycompleted") {
      break;
    }

    if (Date.now() >= deadline) {
      throw new Error(
        `Sarvam Batch STT job ${job.jobId} timed out after ${BATCH_STT_TIMEOUT_MS / 1000}s.`
      );
    }

    await new Promise((resolve) => setTimeout(resolve, BATCH_STT_POLL_INTERVAL_MS));
  }

  const mappings = await job.getOutputMappings();
  const outputFile = mappings[0]?.output_file;
  if (!outputFile) {
    const fileResults = await job.getFileResults();
    const firstErr = fileResults.failed[0]?.error_message;
    throw new Error(
      firstErr || "Sarvam Batch STT completed without producing a transcript file."
    );
  }

  const downloadLinks = await client.speechToTextJob.getDownloadLinks({
    job_id: job.jobId,
    files: [outputFile],
  });
  const downloadUrl = downloadLinks.download_urls?.[outputFile]?.file_url;
  if (!downloadUrl) {
    throw new Error("Sarvam Batch STT did not return a download URL.");
  }

  const outputRes = await fetch(downloadUrl);
  if (!outputRes.ok) {
    throw new Error(
      `Failed to download Sarvam Batch STT output (${outputRes.status}).`
    );
  }

  return (await outputRes.json()) as SarvamAI.SpeechToTextResponse;
}

/**
 * Transcribes audio using Sarvam Saaras v4. Uses the fast synchronous STT
 * endpoint for clips <= 28s, and automatically uses (or falls back to) the
 * Sarvam Batch STT Job API for audio longer than 30 seconds.
 */
export async function transcribeAudioWithBatchFallback(
  client: SarvamAIClient,
  options: TranscribeAudioOptions
): Promise<SarvamAI.SpeechToTextResponse> {
  const filename = sanitizeBatchFilename(options.filename);
  const contentType = normalizeAudioContentType(options.contentType);
  const languageCode = options.languageCode ?? "unknown";
  const mode = options.mode ?? "verbatim";
  const model = options.model ?? "saaras:v4";

  const keyterms =
    Array.isArray(options.keyterms) && options.keyterms.length > 0
      ? options.keyterms.slice(0, 50)
      : undefined;
  const timestampGranularity = options.timestampGranularity;

  const batchArgs = {
    buffer: options.buffer,
    filename,
    contentType,
    languageCode,
    mode,
    model,
    keyterms,
    timestampGranularity,
  };

  if (
    typeof options.durationSeconds === "number" &&
    options.durationSeconds > REALTIME_STT_MAX_SECONDS
  ) {
    try {
      return await transcribeViaBatchJob(client, batchArgs);
    } catch (batchErr) {
      if (keyterms || timestampGranularity) {
        console.warn(
          "[sarvam] Batch STT rejected optional keyterms/timestamps; retrying cleanly.",
          batchErr
        );
        return transcribeViaBatchJob(client, {
          ...batchArgs,
          keyterms: undefined,
          timestampGranularity: undefined,
        });
      }
      throw batchErr;
    }
  }

  try {
    return await client.speechToText.transcribe({
      file: {
        data: options.buffer,
        filename,
        contentType,
      },
      model,
      mode,
      language_code: languageCode,
      ...(timestampGranularity
        ? { timestamp_granularity: timestampGranularity }
        : {}),
      ...(keyterms ? { keyterms } : {}),
    });
  } catch (err) {
    if (isSttDurationLimitError(err)) {
      console.warn(
        "[sarvam] Audio exceeded 30s realtime STT limit; retrying with Batch STT API."
      );
      return transcribeViaBatchJob(client, batchArgs);
    }
    if (keyterms || timestampGranularity) {
      console.warn(
        "[sarvam] Realtime STT rejected optional keyterms/timestamps; retrying without them."
      );
      try {
        return await client.speechToText.transcribe({
          file: {
            data: options.buffer,
            filename,
            contentType,
          },
          model,
          mode,
          language_code: languageCode,
        });
      } catch (retryErr) {
        if (isSttDurationLimitError(retryErr)) {
          return transcribeViaBatchJob(client, {
            ...batchArgs,
            keyterms: undefined,
            timestampGranularity: undefined,
          });
        }
        throw retryErr;
      }
    }
    throw err;
  }
}
