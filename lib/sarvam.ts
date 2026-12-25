import { SarvamAIClient } from "sarvamai";

export function getSarvamClient(): SarvamAIClient {
  const apiKey = process.env.SARVAM_API_KEY;
  if (!apiKey) {
    throw new Error("SARVAM_API_KEY is missing from environment variables.");
  }
  return new SarvamAIClient({
    apiSubscriptionKey: apiKey,
  });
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
