"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Video,
  Square,
  Pause,
  Play,
  Loader2,
  AlertCircle,
  Sparkles,
  Camera,
  Smartphone,
  Laptop,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Workflow,
  Scissors,
  Mic,
  AlignLeft,
  CheckCircle2,
  Globe,
  List,
  EyeOff,
} from "lucide-react";
import { clsx } from "clsx";
import { TopNav } from "@/components/paper/TopNav";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { PaperCard } from "@/components/paper/PaperCard";
import { CutoutBadge } from "@/components/paper/CutoutBadge";
import {
  TemplateSelector,
  getAvailableFilters,
} from "@/components/studio/TemplateSelector";
import { LiveWaveform } from "@/components/studio/LiveWaveform";
import {
  StudioTeleprompter,
  type TeleprompterMode,
} from "@/components/studio/StudioTeleprompter";
import { CoworkPanel } from "@/components/studio/CoworkPanel";
import { LineEditorPanel } from "@/components/studio/LineEditorPanel";
import { VoiceLabPanel } from "@/components/studio/VoiceLabPanel";
import { DubStudioPanel } from "@/components/studio/DubStudioPanel";
import { drawBorderFrame } from "@/lib/border-frames";
import { getFrameContentInsets } from "@/lib/frame-svgs";
import { LiveAcousticTracker } from "@/lib/audio-metrics";
import { DEFAULT_SPEECH_LANGUAGE } from "@/lib/languages";
import {
  loadActiveTopic,
  loadPrefs,
  loadScorecardById,
  loadScorecards,
  loadStudioCowork,
  saveActiveTopic,
  savePrefs,
  saveScorecard,
  saveStudioCowork,
  saveVideoBlob,
} from "@/lib/storage";
import { splitTranscriptIntoLines } from "@/lib/studio-helpers";
import { getOutlinePoints } from "@/lib/topics";
import type {
  AnalysisScorecard,
  CoworkPrepArtifact,
  CoworkStep,
  RecordingTemplateId,
  SavedVoiceSummary,
  ScreenMode,
  SpeechLanguage,
  StudioScriptLine,
  TopicItem,
} from "@/lib/types";

type StudioTab = "record" | "cowork" | "lines" | "voice";

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function StudioPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<StudioTab>("record");
  const [topic, setTopic] = useState<TopicItem | null>(null);
  const [language, setLanguage] = useState<SpeechLanguage>(DEFAULT_SPEECH_LANGUAGE);
  const [template, setTemplate] = useState<RecordingTemplateId>("minimal");
  const [screenMode, setScreenMode] = useState<ScreenMode>("mobile");
  const [zoom, setZoom] = useState(1);
  const [cameraReady, setCameraReady] = useState(false);
  const [showFilters, setShowFilters] = useState(false);

  // Content Studio & Cowork state
  const [coworkArtifact, setCoworkArtifact] = useState<CoworkPrepArtifact | null>(null);
  const [editorLines, setEditorLines] = useState<StudioScriptLine[]>([]);
  const [teleprompterMode, setTeleprompterMode] = useState<TeleprompterMode>("cues");
  const [teleprompterIdx, setTeleprompterIdx] = useState(0);
  const [voices, setVoices] = useState<SavedVoiceSummary[]>([]);
  const [loadingVoices, setLoadingVoices] = useState(false);
  const [activeVoiceId, setActiveVoiceId] = useState<string>("");
  const [activeDictId, setActiveDictId] = useState<string>("");
  const [contextTake, setContextTake] = useState<AnalysisScorecard | null>(null);
  const [analyzeSteps, setAnalyzeSteps] = useState<CoworkStep[]>([]);

  const [status, setStatus] = useState<
    "idle" | "recording" | "paused" | "analyzing"
  >("idle");
  const [elapsed, setElapsed] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [livePitch, setLivePitch] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mainRef = useRef<HTMLElement | null>(null);
  const logoImgRef = useRef<HTMLImageElement | null>(null);
  const camVideoRef = useRef<HTMLVideoElement | null>(null);
  const camStreamRef = useRef<MediaStream | null>(null);
  const micStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const rafRef = useRef<number | null>(null);
  const timerRef = useRef<number | null>(null);
  const acousticRef = useRef<LiveAcousticTracker>(new LiveAcousticTracker());

  const templateRef = useRef<RecordingTemplateId>(template);
  const screenModeRef = useRef<ScreenMode>(screenMode);
  const zoomRef = useRef<number>(zoom);
  const statusRef = useRef<string>(status);
  const elapsedRef = useRef<number>(0);
  const rmsRef = useRef<number>(0);

  useEffect(() => {
    templateRef.current = template;
    savePrefs({ preferredTemplate: template });
  }, [template]);

  useEffect(() => {
    screenModeRef.current = screenMode;
    savePrefs({ preferredScreenMode: screenMode });
  }, [screenMode]);

  useEffect(() => {
    zoomRef.current = zoom;
  }, [zoom]);

  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  const handleLanguageChange = useCallback((next: SpeechLanguage) => {
    setLanguage(next);
    savePrefs({ preferredLanguage: next });
  }, []);

  const handleActiveVoiceChange = useCallback((id: string) => {
    setActiveVoiceId(id);
    savePrefs({ activeClonedVoiceId: id });
  }, []);

  const handleActiveDictChange = useCallback((id: string) => {
    setActiveDictId(id);
    savePrefs({ activeDictId: id });
  }, []);

  const refreshVoices = useCallback(async () => {
    setLoadingVoices(true);
    try {
      const res = await fetch("/api/studio/voices");
      const data = await res.json();
      if (res.ok && Array.isArray(data.voices)) {
        setVoices(data.voices);
      }
    } catch {
      // ignore quietly if key isn't configured or workspace has no voices yet
    } finally {
      setLoadingVoices(false);
    }
  }, []);

  const cleanupStreams = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    if (timerRef.current) clearInterval(timerRef.current);
    camStreamRef.current?.getTracks().forEach((t) => t.stop());
    micStreamRef.current?.getTracks().forEach((t) => t.stop());
    camStreamRef.current = null;
    micStreamRef.current = null;
  }, []);

  const startCompositorLoop = useCallback(() => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);

    const draw = () => {
      const canvas = canvasRef.current;
      const camVid = camVideoRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      const W = canvas.width;
      const H = canvas.height;
      const mode = templateRef.current;
      const currentStatus = statusRef.current;
      const rms = rmsRef.current;

      ctx.fillStyle = "#1E1B18";
      ctx.fillRect(0, 0, W, H);

      if (camVid && camVid.readyState >= 2 && camVid.videoWidth > 0) {
        const vw = camVid.videoWidth;
        const vh = camVid.videoHeight;
        const scale = Math.max(W / vw, H / vh) * zoomRef.current;
        const dw = vw * scale;
        const dh = vh * scale;
        const dx = (W - dw) / 2;
        const dy = (H - dh) / 2;

        ctx.save();
        ctx.translate(W, 0);
        ctx.scale(-1, 1);
        ctx.drawImage(camVid, dx, dy, dw, dh);
        ctx.restore();
      }

      const topGrad = ctx.createLinearGradient(0, 0, 0, 140);
      topGrad.addColorStop(0, "rgba(18, 16, 14, 0.55)");
      topGrad.addColorStop(1, "rgba(18, 16, 14, 0)");
      ctx.fillStyle = topGrad;
      ctx.fillRect(0, 0, W, 140);

      const botGrad = ctx.createLinearGradient(0, H - 240, 0, H);
      botGrad.addColorStop(0, "rgba(18, 16, 14, 0)");
      botGrad.addColorStop(1, "rgba(18, 16, 14, 0.72)");
      ctx.fillStyle = botGrad;
      ctx.fillRect(0, H - 240, W, 240);

      drawBorderFrame(ctx, W, H, mode, currentStatus, rms);

      const isLandscape = W > H;
      const insets = getFrameContentInsets(mode, isLandscape);
      const padX = isLandscape ? 28 : 22;
      const padY = isLandscape ? 22 : 20;
      const pillX = Math.round(W * insets.left + padX);
      const pillY = Math.round(H * insets.top + padY);
      const pillW = 152;
      const pillH = 38;
      const pillCenterY = pillY + pillH / 2;

      ctx.fillStyle = "rgba(20, 18, 16, 0.65)";
      ctx.beginPath();
      ctx.roundRect(pillX, pillY, pillW, pillH, 19);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();

      ctx.fillStyle =
        currentStatus === "recording"
          ? "#D95D39"
          : currentStatus === "paused"
          ? "#E09F3E"
          : "#3A7D5C";
      ctx.beginPath();
      ctx.arc(pillX + 20, pillCenterY, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 16px monospace";
      const label =
        currentStatus === "recording"
          ? `REC ${formatTime(elapsedRef.current)}`
          : currentStatus === "paused"
          ? `PAUSED`
          : `READY 00:00`;
      ctx.fillText(label, pillX + 34, pillCenterY + 6);

      const logoImg = logoImgRef.current;
      if (logoImg && logoImg.complete && logoImg.naturalWidth > 0) {
        const logoSize = 40;
        const logoX = Math.round(W * (1 - insets.right) - padX - logoSize);
        const logoY = Math.round(pillCenterY - logoSize / 2);
        ctx.save();
        ctx.shadowColor = "rgba(0, 0, 0, 0.35)";
        ctx.shadowBlur = 8;
        ctx.drawImage(logoImg, logoX, logoY, logoSize, logoSize);
        ctx.restore();
      }

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
  }, []);

  const initCamera = useCallback(
    async (modeOverride?: ScreenMode) => {
      setError(null);
      const targetMode = modeOverride ?? screenModeRef.current;
      const isLaptop = targetMode === "laptop";

      if (camStreamRef.current) {
        camStreamRef.current.getTracks().forEach((t) => t.stop());
        camStreamRef.current = null;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            width: { ideal: isLaptop ? 1280 : 720 },
            height: { ideal: isLaptop ? 720 : 1280 },
            facingMode: "user",
          },
          audio: false,
        });
        camStreamRef.current = stream;
        if (camVideoRef.current) {
          camVideoRef.current.srcObject = stream;
          await camVideoRef.current.play();
        }
        setCameraReady(true);
        startCompositorLoop();
      } catch (err) {
        setCameraReady(false);
        setError(
          err instanceof Error
            ? err.message
            : "Camera permission is required for video recording."
        );
      }
    },
    [startCompositorLoop]
  );

  // Initial load: prefs, active topic, cowork artifact, recent take, URL tab params
  useEffect(() => {
    const img = new Image();
    img.src = "/logo.svg";
    logoImgRef.current = img;

    const saved = loadActiveTopic();
    if (saved) {
      setTopic(saved);
      if (saved.scriptLines?.length) {
        setEditorLines(saved.scriptLines);
        setTeleprompterMode("script");
      }
    }

    const savedCowork = loadStudioCowork();
    if (savedCowork) {
      setCoworkArtifact(savedCowork);
      if (!saved?.scriptLines?.length && savedCowork.lines.length > 0) {
        setEditorLines(savedCowork.lines);
      }
    }

    const prefs = loadPrefs();
    const available = getAvailableFilters();
    const matched = available.some((f) => f.id === prefs.preferredTemplate);
    setTemplate(matched ? prefs.preferredTemplate : available[0].id);

    if (prefs.preferredLanguage) setLanguage(prefs.preferredLanguage);
    if (prefs.activeClonedVoiceId) setActiveVoiceId(prefs.activeClonedVoiceId);
    if (prefs.activeDictId) setActiveDictId(prefs.activeDictId);

    const initialScreen: ScreenMode =
      prefs.preferredScreenMode === "laptop" ? "laptop" : "mobile";
    setScreenMode(initialScreen);
    screenModeRef.current = initialScreen;

    // Query params for deep-linking from Report ("Dub & Edit Lines")
    const params = new URLSearchParams(window.location.search);
    const tabParam = params.get("tab");
    const takeIdParam = params.get("take");
    let loadedTab: StudioTab = "record";
    if (tabParam === "cowork" || tabParam === "lines" || tabParam === "voice") {
      loadedTab = tabParam;
    } else if (tabParam === "dub") {
      loadedTab = "lines";
    }
    setActiveTab(loadedTab);

    const allCards = loadScorecards();
    const matchedCard = takeIdParam
      ? loadScorecardById(takeIdParam)
      : allCards.find((c) => !c.isDemo) ?? null;
    if (matchedCard) {
      setContextTake(matchedCard);
      if (tabParam === "lines" || tabParam === "dub") {
        if (matchedCard.directorsCutLines?.length) {
          setEditorLines(matchedCard.directorsCutLines);
        } else if (matchedCard.transcript) {
          setEditorLines(
            splitTranscriptIntoLines(
              matchedCard.transcript,
              matchedCard.wordTimestamps
            )
          );
        }
      }
    }

    refreshVoices();

    if (loadedTab === "record") {
      initCamera(initialScreen);
    }

    return () => {
      cleanupStreams();
    };
  }, [initCamera, cleanupStreams, refreshVoices]);

  const handleTabChange = (next: StudioTab) => {
    if (status !== "idle") return;
    setActiveTab(next);
    if (next === "record") {
      window.setTimeout(() => initCamera(screenModeRef.current), 60);
    } else {
      cleanupStreams();
      setCameraReady(false);
    }
  };

  const handleScreenModeChange = (nextMode: ScreenMode) => {
    if (status !== "idle" || nextMode === screenMode) return;
    setScreenMode(nextMode);
    screenModeRef.current = nextMode;
    initCamera(nextMode);
  };

  const handleCoworkArtifactReady = (art: CoworkPrepArtifact) => {
    setCoworkArtifact(art);
    saveStudioCowork(art);
  };

  const handleLoadCoworkToStudio = (art: CoworkPrepArtifact) => {
    const nextTopic: TopicItem = {
      id: art.id,
      domain: art.domain,
      title: art.title,
      prompt: art.prompt,
      estimatedMinutes: 2,
      expectedKeyPoints: art.expectedKeyPoints,
      outlinePoints: art.outlinePoints,
      language: art.language,
      scriptLines: art.lines,
      keyterms: art.keyterms,
      audience: art.audience,
      throughline: art.throughline,
      sourceDocumentName: art.sourceDocumentName,
      translationSource: art.translationSource,
    };
    setTopic(nextTopic);
    saveActiveTopic(nextTopic);
    setEditorLines(art.lines);
    setTeleprompterMode("script");
    setTeleprompterIdx(0);
    handleTabChange("record");
  };

  const handleOpenLineEditor = (art: CoworkPrepArtifact) => {
    setEditorLines(art.lines);
    handleTabChange("lines");
  };

  const handleSendLinesToTeleprompter = (lines: StudioScriptLine[]) => {
    setEditorLines(lines);
    setTeleprompterMode("script");
    setTeleprompterIdx(0);
    handleTabChange("record");
  };

  const handleStartRecording = async () => {
    setError(null);
    chunksRef.current = [];
    elapsedRef.current = 0;
    setElapsed(0);

    try {
      if (!camStreamRef.current) {
        await initCamera();
      }

      const micStream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
        },
        video: false,
      });
      micStreamRef.current = micStream;

      acousticRef.current.start(micStream, (rms, pitch) => {
        rmsRef.current = rms;
        setLiveRms(rms);
        setLivePitch(pitch);
      });

      const canvas = canvasRef.current;
      if (!canvas) throw new Error("Canvas not initialized");

      const canvasStream = canvas.captureStream(30);
      const combinedStream = new MediaStream([
        ...canvasStream.getVideoTracks(),
        ...micStream.getAudioTracks(),
      ]);

      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : "video/webm";

      const recorder = new MediaRecorder(combinedStream, { mimeType });
      mediaRecorderRef.current = recorder;

      recorder.ondataavailable = (e) => {
        if (e.data && e.data.size > 0) {
          chunksRef.current.push(e.data);
        }
      };

      recorder.start(500);
      setStatus("recording");

      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
    } catch (err) {
      setStatus("idle");
      setError(
        err instanceof Error
          ? err.message
          : "Permission denied for camera or microphone."
      );
    }
  };

  const handleTogglePause = () => {
    const rec = mediaRecorderRef.current;
    if (!rec) return;
    if (rec.state === "recording") {
      rec.pause();
      if (timerRef.current) clearInterval(timerRef.current);
      setStatus("paused");
    } else if (rec.state === "paused") {
      rec.resume();
      timerRef.current = window.setInterval(() => {
        elapsedRef.current += 1;
        setElapsed(elapsedRef.current);
      }, 1000);
      setStatus("recording");
    }
  };

  const handleStopAndAnalyze = async () => {
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === "inactive") return;

    setStatus("analyzing");
    setAnalyzeSteps([]);
    const acousticMetrics = acousticRef.current.stop();
    if (timerRef.current) clearInterval(timerRef.current);

    await new Promise<void>((resolve) => {
      rec.onstop = () => resolve();
      rec.stop();
    });

    cleanupStreams();

    const videoBlob = new Blob(chunksRef.current, { type: "video/webm" });

    try {
      const prefs = loadPrefs();
      const buildFormData = () => {
        const fd = new FormData();
        fd.append("audio", videoBlob, "vakta-recording.webm");
        fd.append("topicTitle", topic?.title ?? "Free Speaking Session");
        fd.append(
          "topicPrompt",
          topic?.prompt ?? "Deliver your thoughts clearly and confidently."
        );
        fd.append("domain", topic?.domain ?? "tech");
        fd.append("template", template);
        fd.append("screenMode", screenMode);
        fd.append(
          "languageCode",
          topic?.language ?? language ?? prefs.preferredLanguage ?? "en-IN"
        );
        fd.append(
          "expectedKeyPoints",
          JSON.stringify(topic?.expectedKeyPoints ?? [])
        );
        fd.append(
          "keyterms",
          JSON.stringify(topic?.keyterms ?? coworkArtifact?.keyterms ?? [])
        );
        fd.append("acoustic", JSON.stringify(acousticMetrics));
        return fd;
      };

      let scorecard: AnalysisScorecard | null = null;

      // Primary path: live Cowork SSE stream with step-by-step progress
      try {
        const streamRes = await fetch("/api/studio/analyze-stream", {
          method: "POST",
          body: buildFormData(),
        });

        if (streamRes.ok && streamRes.body) {
          const reader = streamRes.body.getReader();
          const decoder = new TextDecoder();
          let buffer = "";

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            buffer += decoder.decode(value, { stream: true });
            const chunks = buffer.split("\n\n");
            buffer = chunks.pop() || "";

            for (const chunk of chunks) {
              const line = chunk.split("\n").find((l) => l.startsWith("data: "));
              if (!line) continue;
              const evt = JSON.parse(line.slice(6));
              if (evt.type === "plan" && Array.isArray(evt.steps)) {
                setAnalyzeSteps(evt.steps);
              } else if (evt.type === "step" && evt.step) {
                setAnalyzeSteps((prev) =>
                  prev.map((s) => (s.id === evt.step.id ? evt.step : s))
                );
              } else if (evt.type === "scorecard" && evt.scorecard) {
                scorecard = evt.scorecard as AnalysisScorecard;
              } else if (evt.type === "error") {
                throw new Error(evt.error || "Streamed analysis failed.");
              }
            }
          }
        }
      } catch (streamErr) {
        console.warn("[studio] SSE stream fallback to /api/analyze:", streamErr);
      }

      // Automatic fallback if SSE stream didn't yield a scorecard
      if (!scorecard) {
        const res = await fetch("/api/analyze", {
          method: "POST",
          body: buildFormData(),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "Analysis failed");
        scorecard = data as AnalysisScorecard;
      }

      await saveVideoBlob(scorecard.id, videoBlob);
      saveScorecard(scorecard);
      router.push(`/report/${scorecard.id}`);
    } catch (err) {
      setStatus("idle");
      setError(
        err instanceof Error
          ? err.message
          : "Could not complete analysis. Please try again."
      );
      initCamera(screenModeRef.current);
    }
  };

  const frameInsets = getFrameContentInsets(template, screenMode === "laptop");
  const outlinePoints = topic ? getOutlinePoints(topic) : coworkArtifact?.outlinePoints ?? [];
  const lastTakeLines = contextTake?.transcript
    ? splitTranscriptIntoLines(contextTake.transcript, contextTake.wordTimestamps)
    : undefined;

  const studioMascotMood =
    status === "recording"
      ? "listening"
      : status === "analyzing"
      ? "thinking"
      : status === "paused"
      ? "coaching"
      : "idle";

  const tabs: { id: StudioTab; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
    { id: "record", label: "Record", icon: Video },
    { id: "cowork", label: "Cowork Prep", icon: Workflow },
    { id: "lines", label: "Lines & Dub", icon: Scissors },
    { id: "voice", label: "Voice Lab", icon: Mic },
  ];

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />

      <main
        ref={mainRef}
        className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6 space-y-4"
      >
        {/* Unified Studio Workbench Tab Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
          <div
            role="tablist"
            aria-label="Studio Workbench"
            className="inline-flex items-center gap-1 rounded-2xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] p-1 shadow-[3px_3px_0px_var(--shadow-warm)] overflow-x-auto no-scrollbar max-w-full"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  disabled={status !== "idle"}
                  onClick={() => handleTabChange(tab.id)}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-xl px-3 sm:px-3.5 py-2 text-xs font-bold whitespace-nowrap transition-colors cursor-pointer disabled:opacity-50",
                    active
                      ? "bg-[#D95D39] text-white"
                      : "text-[var(--ink-body)] hover:text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)]"
                  )}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            <CutoutBadge tone="sage" className="text-[10px]">
              Sarvam Content Studio × Cowork
            </CutoutBadge>
            {activeVoiceId && (
              <CutoutBadge tone="terracotta" className="text-[10px]">
                Voice Clone Active
              </CutoutBadge>
            )}
            {activeDictId && (
              <CutoutBadge tone="slate" className="text-[10px]">
                Dict Active
              </CutoutBadge>
            )}
          </div>
        </div>

        {error && activeTab === "record" && (
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 rounded-xl border-[1.5px] border-[#D95D39] bg-[#D95D39]/10 px-4 py-3 text-sm text-[#A83E1E] dark:text-[#F29479]">
            <div className="flex items-center gap-2.5 min-w-0">
              <AlertCircle className="h-4.5 w-4.5 shrink-0" />
              <span className="break-words">{error}</span>
            </div>
            {!cameraReady && (
              <button
                type="button"
                onClick={() => initCamera()}
                className="self-start sm:self-auto shrink-0 rounded-lg border border-[var(--ink-outline)] bg-[var(--paper-card)] px-3 py-1.5 text-xs font-bold text-[var(--ink-primary)] cursor-pointer"
              >
                Retry Camera
              </button>
            )}
          </div>
        )}

        {/* TAB 1: RECORD STAGE */}
        {activeTab === "record" && (
          <div className="space-y-3">
            {/* Screen Format + Teleprompter Toggle */}
            <div className="flex flex-wrap items-center justify-center gap-2">
              <div
                role="radiogroup"
                aria-label="Screen Recording Format"
                className="inline-flex items-center gap-1 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-1"
              >
                <button
                  type="button"
                  role="radio"
                  aria-checked={screenMode === "mobile"}
                  disabled={status !== "idle"}
                  onClick={() => handleScreenModeChange("mobile")}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                    screenMode === "mobile"
                      ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                      : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]",
                    status !== "idle" && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <Smartphone className="h-3.5 w-3.5 shrink-0" />
                  <span>Mobile</span>
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={screenMode === "laptop"}
                  disabled={status !== "idle"}
                  onClick={() => handleScreenModeChange("laptop")}
                  className={clsx(
                    "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                    screenMode === "laptop"
                      ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                      : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]",
                    status !== "idle" && "opacity-50 cursor-not-allowed"
                  )}
                >
                  <Laptop className="h-3.5 w-3.5 shrink-0" />
                  <span>Laptop</span>
                </button>
              </div>

              <div
                role="group"
                aria-label="Teleprompter mode"
                className="inline-flex items-center gap-1 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-1"
              >
                {(
                  [
                    { id: "off", label: "Off", icon: EyeOff },
                    { id: "cues", label: "Cues", icon: List },
                    { id: "script", label: "Script", icon: AlignLeft },
                  ] as const
                ).map(({ id, label, icon: Icon }) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setTeleprompterMode(id)}
                    className={clsx(
                      "inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-[11px] font-bold cursor-pointer",
                      teleprompterMode === id
                        ? "bg-[#3D5A80] text-white"
                        : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
                    )}
                  >
                    <Icon className="h-3 w-3" />
                    <span>{label}</span>
                  </button>
                ))}
              </div>
            </div>

            {/* Mascot + Device Frame + Vertical Zoom */}
            <section className="flex flex-row items-center justify-center gap-2.5 sm:gap-4 md:grid md:grid-cols-[1fr_auto_1fr] md:items-center w-full">
              <div className="hidden sm:flex items-center justify-end shrink-0">
                <VaktaMascot
                  size="lg"
                  mood={studioMascotMood}
                  transparent
                  trackCursor
                />
              </div>

              <PaperCard
                padding="xs"
                className={clsx(
                  "min-w-0 flex-1 overflow-hidden transition-all duration-200 md:flex-none",
                  screenMode === "laptop"
                    ? "max-w-4xl md:w-[min(100vw-18rem,48rem)] lg:w-[48rem] xl:w-[50rem]"
                    : "max-w-[390px] md:w-[390px]"
                )}
              >
                <div
                  className={clsx(
                    "relative w-full rounded-[10px] border border-[#1E1B18] bg-[#1E1B18] overflow-hidden flex items-center justify-center",
                    screenMode === "laptop"
                      ? "aspect-video"
                      : "aspect-[9/16] max-h-[72dvh] sm:max-h-none"
                  )}
                >
                  <canvas
                    ref={canvasRef}
                    width={screenMode === "laptop" ? 1280 : 720}
                    height={screenMode === "laptop" ? 720 : 1280}
                    className={clsx(
                      "h-full w-full object-cover",
                      !cameraReady && "hidden"
                    )}
                  />

                  {/* Live DOM Teleprompter overlay (excluded from recorded canvas) */}
                  {cameraReady && status !== "analyzing" && (
                    <StudioTeleprompter
                      mode={teleprompterMode}
                      onModeChange={setTeleprompterMode}
                      lines={editorLines}
                      outlinePoints={outlinePoints}
                      activeIndex={teleprompterIdx}
                      onIndexChange={setTeleprompterIdx}
                      topOffsetPx={screenMode === "laptop" ? 58 : 66}
                    />
                  )}

                  {!cameraReady && (
                    <div className="text-center px-6 space-y-3 text-[#FAF6F0]">
                      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border-[1.5px] border-[#FAF6F0]/40 bg-[#FAF6F0]/10">
                        <Camera className="h-6 w-6 text-[#D95D39]" />
                      </div>
                      <h3 className="font-display text-lg font-bold">
                        Camera Preview
                      </h3>
                      <p className="text-xs text-[#FAF6F0]/75">
                        Allow camera access to see your live Snap-style video
                        outlines and teleprompter.
                      </p>
                      <button
                        type="button"
                        onClick={() => initCamera()}
                        className="paper-btn inline-flex items-center gap-2 rounded-xl bg-[#D95D39] px-4 py-2 text-xs font-bold text-white cursor-pointer"
                      >
                        <Video className="h-3.5 w-3.5" />
                        <span>Enable Camera</span>
                      </button>
                    </div>
                  )}

                  {/* Live Cowork SSE Analysis Overlay */}
                  {status === "analyzing" && (
                    <div className="absolute inset-0 bg-[var(--paper-canvas)]/95 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20 px-5 text-center">
                      <VaktaMascot size="sm" mood="thinking" />
                      <div className="font-display text-lg font-bold text-[var(--ink-primary)]">
                        Sarvam Cowork Pipeline Running
                      </div>
                      {analyzeSteps.length > 0 ? (
                        <ul className="w-full max-w-xs space-y-1.5 text-left rounded-xl border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-card)] p-3">
                          {analyzeSteps.map((s) => (
                            <li
                              key={s.id}
                              className="flex items-start justify-between gap-2 text-[11px]"
                            >
                              <span className="flex items-start gap-1.5 min-w-0">
                                {s.status === "running" ? (
                                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D95D39] shrink-0 mt-0.5" />
                                ) : s.status === "done" || s.status === "refined" ? (
                                  <CheckCircle2 className="h-3.5 w-3.5 text-[#3A7D5C] shrink-0 mt-0.5" />
                                ) : s.status === "warning" ? (
                                  <AlertCircle className="h-3.5 w-3.5 text-[#E09F3E] shrink-0 mt-0.5" />
                                ) : (
                                  <span className="h-3.5 w-3.5 rounded-full border border-[var(--ink-muted)] shrink-0 mt-0.5" />
                                )}
                                <span className="min-w-0">
                                  <span className="font-semibold text-[var(--ink-primary)] block truncate">
                                    {s.label}
                                  </span>
                                  {s.detail && (
                                    <span className="text-[10px] text-[var(--ink-body)] block truncate">
                                      {s.detail}
                                    </span>
                                  )}
                                </span>
                              </span>
                              <span className="shrink-0 font-mono-num text-[9px] text-[var(--ink-muted)]">
                                {s.model}
                              </span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-xs text-[var(--ink-body)] flex items-center gap-1.5">
                          <Loader2 className="h-3.5 w-3.5 animate-spin text-[#D95D39]" />
                          Starting Saaras v4, 105B &amp; Prism...
                        </p>
                      )}
                    </div>
                  )}

                  {/* Bottom Shutter Controls + Collapsible Filters */}
                  {status !== "analyzing" && (
                    <div
                      style={{
                        bottom: `calc(${(frameInsets.bottom * 100).toFixed(2)}% + 14px)`,
                        paddingLeft: `calc(${(frameInsets.left * 100).toFixed(2)}% + 10px)`,
                        paddingRight: `calc(${(frameInsets.right * 100).toFixed(2)}% + 10px)`,
                      }}
                      className="absolute inset-x-0 z-10 flex flex-col items-center gap-2.5"
                    >
                      {status === "idle" && showFilters && (
                        <TemplateSelector
                          selected={template}
                          onSelect={setTemplate}
                          disabled={status !== "idle"}
                        />
                      )}

                      <div className="grid grid-cols-3 items-center w-full max-w-[260px] gap-2">
                        <div />
                        <div className="flex justify-center">
                          {cameraReady &&
                            (status === "idle" ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setShowFilters(false);
                                  handleStartRecording();
                                }}
                                aria-label="Start Recording"
                                className="group relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-4 border-white bg-transparent shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                              >
                                <span className="h-10 w-10 sm:h-12 sm:w-12 rounded-full bg-[#D95D39] transition-transform group-hover:scale-95" />
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={handleStopAndAnalyze}
                                aria-label="Stop and Analyze"
                                className="group relative flex h-14 w-14 sm:h-16 sm:w-16 items-center justify-center rounded-full border-4 border-[#D95D39] bg-white/15 backdrop-blur-sm shadow-lg transition-transform hover:scale-105 active:scale-95 cursor-pointer"
                              >
                                <Square className="h-5 w-5 sm:h-6 sm:w-6 fill-[#D95D39] text-[#D95D39]" />
                              </button>
                            ))}
                        </div>

                        <div className="flex justify-start pl-1">
                          {status === "idle" ? (
                            <button
                              type="button"
                              onClick={() => setShowFilters((v) => !v)}
                              aria-expanded={showFilters}
                              aria-label="Toggle video filters"
                              title="Filters"
                              className={clsx(
                                "flex h-10 w-10 items-center justify-center rounded-full border-[1.5px] backdrop-blur-md shadow-lg transition-all hover:scale-105 active:scale-95 cursor-pointer",
                                showFilters
                                  ? "border-white bg-[#D95D39] text-white"
                                  : "border-white/70 bg-[#1E1B18]/70 text-white hover:bg-[#1E1B18]"
                              )}
                            >
                              <Sparkles className="h-4.5 w-4.5" />
                            </button>
                          ) : cameraReady && (status === "recording" || status === "paused") ? (
                            <button
                              type="button"
                              onClick={handleTogglePause}
                              className="inline-flex items-center gap-1.5 rounded-full border border-white/50 bg-[#1E1B18]/70 px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold text-white whitespace-nowrap backdrop-blur-sm hover:bg-[#1E1B18] cursor-pointer"
                            >
                              {status === "paused" ? (
                                <>
                                  <Play className="h-3.5 w-3.5 shrink-0" />
                                  <span>Resume</span>
                                </>
                              ) : (
                                <>
                                  <Pause className="h-3.5 w-3.5 shrink-0" />
                                  <span>Pause</span>
                                </>
                              )}
                            </button>
                          ) : null}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
                <video ref={camVideoRef} muted playsInline className="hidden" />
              </PaperCard>

              {/* Vertical Zoom Bar */}
              <div className="flex items-center justify-start shrink-0">
                <div
                  aria-label="Zoom controls"
                  className="shrink-0 w-11 sm:w-12 flex flex-col items-center gap-2 rounded-2xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-1.5 py-2.5 shadow-[3px_3px_0px_var(--shadow-warm)]"
                >
                  <button
                    type="button"
                    aria-label="Zoom in"
                    disabled={!cameraReady || zoom >= 2.5}
                    onClick={() =>
                      setZoom((z) => Math.min(2.5, Math.round((z + 0.1) * 10) / 10))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ZoomIn className="h-4 w-4" />
                  </button>
                  <div className="relative flex h-36 sm:h-48 w-8 items-center justify-center overflow-visible">
                    <input
                      type="range"
                      aria-label="Camera zoom level"
                      min={1}
                      max={2.5}
                      step={0.05}
                      value={zoom}
                      disabled={!cameraReady}
                      onChange={(e) => setZoom(parseFloat(e.target.value))}
                      className="shrink-0 w-36 sm:w-48 h-2 -rotate-90 cursor-pointer accent-[#D95D39] disabled:opacity-40"
                    />
                  </div>
                  <button
                    type="button"
                    aria-label="Zoom out"
                    disabled={!cameraReady || zoom <= 1}
                    onClick={() =>
                      setZoom((z) => Math.max(1, Math.round((z - 0.1) * 10) / 10))
                    }
                    className="flex h-8 w-8 items-center justify-center rounded-lg border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] text-[var(--ink-primary)] hover:bg-[var(--paper-kraft)] disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ZoomOut className="h-4 w-4" />
                  </button>
                  <span className="font-mono-num text-[11px] font-bold text-[var(--ink-primary)] leading-none pt-0.5">
                    {zoom.toFixed(1)}×
                  </span>
                  {zoom > 1 && (
                    <button
                      type="button"
                      aria-label="Reset zoom"
                      title="Reset zoom"
                      onClick={() => setZoom(1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg border-[1.5px] border-[var(--border-warm)] bg-[var(--paper-canvas)] text-[var(--ink-body)] hover:border-[var(--ink-outline)] hover:text-[var(--ink-primary)] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Active Topic + Live Waveform + Quick Studio Actions */}
            <PaperCard variant="kraft" padding="sm">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                    <span>Active Topic</span>
                    {(topic?.keyterms?.length || coworkArtifact?.keyterms.length) ? (
                      <span className="rounded-md bg-[var(--paper-card)] border border-[var(--border-warm)] px-1.5 py-0.5 font-mono-num text-[10px] text-[#3A7D5C] dark:text-[#7AD1A3]">
                        {(topic?.keyterms?.length || coworkArtifact?.keyterms.length)} Saaras keyterms armed
                      </span>
                    ) : null}
                  </div>
                  <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)] break-words">
                    {topic?.title ?? "Free Speaking Session"}
                  </h1>
                </div>
                <div className="flex flex-wrap items-center justify-between md:justify-end gap-2">
                  <LiveWaveform
                    rms={liveRms}
                    pitchHz={livePitch}
                    isRecording={status === "recording"}
                  />
                  <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-3.5 py-2 font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                    {formatTime(elapsed)}
                  </div>
                  <button
                    type="button"
                    disabled={status !== "idle"}
                    onClick={() => handleTabChange("cowork")}
                    className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[var(--paper-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
                  >
                    <Workflow className="h-3.5 w-3.5 text-[#D95D39]" />
                    <span>Cowork Script</span>
                  </button>
                  {contextTake && (
                    <button
                      type="button"
                      disabled={status !== "idle"}
                      onClick={() => handleTabChange("lines")}
                      className="paper-btn inline-flex items-center gap-1.5 rounded-xl bg-[var(--paper-card)] px-3 py-2 text-xs font-bold text-[var(--ink-primary)] cursor-pointer disabled:opacity-50"
                    >
                      <Globe className="h-3.5 w-3.5 text-[#3D5A80] dark:text-[#93B4DC]" />
                      <span>Dub Last Take</span>
                    </button>
                  )}
                </div>
              </div>
            </PaperCard>
          </div>
        )}

        {/* TAB 2: COWORK PREP AGENT */}
        {activeTab === "cowork" && (
          <CoworkPanel
            activeTopic={topic}
            language={language}
            onLanguageChange={handleLanguageChange}
            artifact={coworkArtifact}
            onArtifactReady={handleCoworkArtifactReady}
            onLoadToStudio={handleLoadCoworkToStudio}
            onOpenLineEditor={handleOpenLineEditor}
          />
        )}

        {/* TAB 3: CONTENT STUDIO — LINE EDITOR + MULTI-LANG DUBBING */}
        {activeTab === "lines" && (
          <div className="space-y-5">
            <LineEditorPanel
              lines={editorLines}
              onLinesChange={setEditorLines}
              language={language}
              onLanguageChange={handleLanguageChange}
              voices={voices}
              activeVoiceId={activeVoiceId}
              onActiveVoiceChange={handleActiveVoiceChange}
              activeDictId={activeDictId}
              captionsSrt={contextTake?.captionsSrt}
              directorsCutLines={contextTake?.directorsCutLines}
              lastTakeLines={lastTakeLines}
              onSendToTeleprompter={handleSendLinesToTeleprompter}
            />
            <DubStudioPanel
              lastTakeId={contextTake?.id}
              lastTakeTitle={contextTake?.topicTitle}
              defaultSourceLang={language}
            />
          </div>
        )}

        {/* TAB 4: VOICE LAB — CLONING, WATERMARK & PRONUNCIATION DICTIONARY */}
        {activeTab === "voice" && (
          <VoiceLabPanel
            voices={voices}
            loadingVoices={loadingVoices}
            onRefreshVoices={refreshVoices}
            activeVoiceId={activeVoiceId}
            onActiveVoiceChange={handleActiveVoiceChange}
            activeDictId={activeDictId}
            onActiveDictChange={handleActiveDictChange}
            language={language}
            onLanguageChange={handleLanguageChange}
          />
        )}
      </main>
    </div>
  );
}
