import { NextRequest, NextResponse } from "next/server";
import { API_LIMITS, enforceRateLimit } from "@/lib/rate-limit";

export async function GET(req: NextRequest) {
  const limited = enforceRateLimit(req, API_LIMITS.studioStatus);
  if (limited) return limited;

  const configured = Boolean(process.env.SARVAM_API_KEY?.trim());
  return NextResponse.json({
    configured,
    capabilities: {
      coworkPrep: {
        active: configured,
        models: ["sarvam-105b", "sarvam-prism", "mayura:v1"],
      },
      saarasWordTimestamps: {
        active: configured,
        model: "saaras:v4",
      },
      voiceCloning: {
        active: configured,
        endpoints: ["createVoice", "listVoices", "convert", "detectWatermark"],
      },
      dubbing: {
        active: configured,
        endpoints: ["create", "start", "getLiveStatus", "getExportStatus"],
      },
      pronunciationDictionary: {
        active: configured,
        endpoints: ["list", "create", "update", "delete", "get"],
      },
      bulbulTts: {
        active: configured,
        model: "bulbul:v3",
      },
      docAi: {
        active: configured,
        model: "sarvam-vision-v1",
      },
    },
  });
}
