"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  Video,
  Square,
  Pause,
  Play,
  Loader2,
  AlertCircle,
  Sparkles,
  ArrowLeft,
  Camera,
  Smartphone,
  Laptop,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  List,
  X,
} from "lucide-react";
import { clsx } from "clsx";
import { TopNav } from "@/components/paper/TopNav";
import { VaktaMascot } from "@/components/character/VaktaMascot";
import { PaperCard } from "@/components/paper/PaperCard";
import {
  TemplateSelector,
  getFiltersForDomain,
} from "@/components/studio/TemplateSelector";
import { LiveWaveform } from "@/components/studio/LiveWaveform";
import { drawBorderFrame } from "@/lib/border-frames";
import { LiveAcousticTracker } from "@/lib/audio-metrics";
import {
  loadActiveTopic,
  loadPrefs,
  savePrefs,
  saveScorecard,
  saveVideoBlob,
} from "@/lib/storage";
import { getOutlinePoints } from "@/lib/topics";
import { AnalysisScorecard, RecordingTemplateId, ScreenMode, TopicItem } from "@/lib/types";

function formatTime(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export default function StudioPage() {
  const router = useRouter();
  const [topic, setTopic] = useState<TopicItem | null>(null);
  const [topicLoaded, setTopicLoaded] = useState(false);
  const [template, setTemplate] = useState<RecordingTemplateId>("pip");
  const [screenMode, setScreenMode] = useState<ScreenMode>("mobile");
  const [zoom, setZoom] = useState(1);
  const [cameraReady, setCameraReady] = useState(false);
  const [showOutline, setShowOutline] = useState(false);

  const [status, setStatus] = useState<
    "idle" | "recording" | "paused" | "analyzing"
  >("idle");
  const [elapsed, setElapsed] = useState(0);
  const [liveRms, setLiveRms] = useState(0);
  const [livePitch, setLivePitch] = useState(0);
  const [error, setError] = useState<string | null>(null);

  const canvasRef = useRef<HTMLCanvasElement | null>(null);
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

      // Background
      ctx.fillStyle = "#1E1B18";
      ctx.fillRect(0, 0, W, H);

      // Draw mirrored camera feed with cover-crop + zoom math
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

      // Subtle vignette at top & bottom for Snapchat readability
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

      // --- Snapchat-like Video Outlines (universal + category-specific) ---
      drawBorderFrame(ctx, W, H, mode, currentStatus, rms);

      // --- Top Status Pill (REC / READY) ---
      ctx.fillStyle = "rgba(20, 18, 16, 0.65)";
      ctx.beginPath();
      ctx.roundRect(34, 34, 152, 38, 19);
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
      ctx.arc(54, 53, 6.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "#FFFFFF";
      ctx.font = "bold 16px monospace";
      const label =
        currentStatus === "recording"
          ? `REC ${formatTime(elapsedRef.current)}`
          : currentStatus === "paused"
          ? `PAUSED`
          : `READY 00:00`;
      ctx.fillText(label, 68, 59);

      // Top-right badge
      ctx.fillStyle = "rgba(20, 18, 16, 0.65)";
      ctx.beginPath();
      ctx.roundRect(W - 154, 34, 120, 38, 19);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.35)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = "#FAF6F0";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText("VAKTA SNAP", W - 135, 58);

      rafRef.current = requestAnimationFrame(draw);
    };

    rafRef.current = requestAnimationFrame(draw);
  }, []);

  const initCamera = useCallback(
    async (modeOverride?: ScreenMode) => {
      setError(null);
      const targetMode = modeOverride ?? screenModeRef.current;
      const isLaptop = targetMode === "laptop";

      // Stop previous camera stream if switching orientation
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

  useEffect(() => {
    const saved = loadActiveTopic();
    setTopicLoaded(true);
    if (!saved) {
      return;
    }
    setTopic(saved);
    const activeDomain = saved.domain;
    const prefs = loadPrefs();
    const available = getFiltersForDomain(activeDomain);
    const matched = available.some((f) => f.id === prefs.preferredTemplate);
    setTemplate(matched ? prefs.preferredTemplate : available[0].id);

    const initialScreen: ScreenMode =
      prefs.preferredScreenMode === "laptop" ? "laptop" : "mobile";
    setScreenMode(initialScreen);
    screenModeRef.current = initialScreen;

    initCamera(initialScreen);

    return () => {
      cleanupStreams();
    };
  }, [initCamera, cleanupStreams]);

  const handleScreenModeChange = (nextMode: ScreenMode) => {
    if (status !== "idle" || nextMode === screenMode) return;
    setScreenMode(nextMode);
    screenModeRef.current = nextMode;
    initCamera(nextMode);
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
    if (!topic) return;
    const rec = mediaRecorderRef.current;
    if (!rec || rec.state === "inactive") return;

    setStatus("analyzing");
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
      const formData = new FormData();
      formData.append("audio", videoBlob, "vakta-recording.webm");
      formData.append("topicTitle", topic.title);
      formData.append("topicPrompt", topic.prompt);
      formData.append("domain", topic.domain);
      formData.append("template", template);
      formData.append("screenMode", screenMode);
      formData.append("languageCode", topic.language ?? prefs.preferredLanguage ?? "en-IN");
      formData.append(
        "expectedKeyPoints",
        JSON.stringify(topic.expectedKeyPoints)
      );
      formData.append("acoustic", JSON.stringify(acousticMetrics));

      const res = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Analysis failed");
      }

      const scorecard = data as AnalysisScorecard;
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
    }
  };

  const outlinePoints = topic ? getOutlinePoints(topic) : [];

  if (topicLoaded && !topic) {
    return (
      <div className="min-h-screen flex flex-col">
        <TopNav />
        <main className="mx-auto flex w-full max-w-xl flex-1 flex-col items-center justify-center px-4 py-12">
          <PaperCard variant="layered" padding="lg" className="w-full text-center space-y-4">
            <div className="flex justify-center">
              <VaktaMascot size="lg" mood="thinking" />
            </div>
            <h1 className="font-display text-2xl font-bold text-[var(--ink-primary)]">
              No topic selected yet
            </h1>
            <p className="text-sm text-[var(--ink-body)]">
              Generate a topic or enter your own before opening the recording studio.
            </p>
            <Link
              href="/topics"
              className="paper-btn inline-flex items-center justify-center gap-2 rounded-xl bg-[#D95D39] px-5 py-2.5 text-sm font-bold text-white"
            >
              <ArrowLeft className="h-4 w-4" />
              <span>Choose a Topic</span>
            </Link>
          </PaperCard>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />

      <main className="mx-auto w-full max-w-6xl flex-1 px-3 py-4 sm:px-6 sm:py-6 space-y-4 sm:space-y-6">
        {/* Top Back Link + Screen Orientation Selector */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-3">
          <Link
            href="/topics"
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[var(--ink-body)] hover:text-[var(--ink-primary)]"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Change Topic Capsule</span>
          </Link>

          <div
            role="radiogroup"
            aria-label="Screen Recording Format"
            className="flex sm:inline-flex items-center gap-1 sm:gap-1.5 rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-canvas)] p-1 w-full sm:w-auto"
          >
            <button
              type="button"
              role="radio"
              aria-checked={screenMode === "mobile"}
              disabled={status !== "idle"}
              onClick={() => handleScreenModeChange("mobile")}
              className={clsx(
                "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                screenMode === "mobile"
                  ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                  : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]",
                status !== "idle" && "opacity-50 cursor-not-allowed"
              )}
            >
              <Smartphone className="h-3.5 w-3.5 shrink-0" />
              <span>Mobile (Portrait)</span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={screenMode === "laptop"}
              disabled={status !== "idle"}
              onClick={() => handleScreenModeChange("laptop")}
              className={clsx(
                "flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 rounded-lg px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap transition-colors cursor-pointer",
                screenMode === "laptop"
                  ? "bg-[var(--ink-primary)] text-[var(--paper-canvas)]"
                  : "text-[var(--ink-body)] hover:text-[var(--ink-primary)]",
                status !== "idle" && "opacity-50 cursor-not-allowed"
              )}
            >
              <Laptop className="h-3.5 w-3.5 shrink-0" />
              <span>Laptop (Landscape)</span>
            </button>
          </div>
        </div>

        {error && (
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

        {/* Portrait (Mobile) or Landscape (Laptop) Video Frame + Vertical Zoom Bar on Right */}
        <section className="flex flex-row items-center justify-center gap-2.5 sm:gap-4 w-full">
          <PaperCard
            padding="sm"
            className={clsx(
              "min-w-0 flex-1 overflow-hidden transition-all duration-200",
              screenMode === "laptop" ? "max-w-4xl" : "max-w-[390px]"
            )}
          >
            <div
              className={clsx(
                "relative w-full rounded-2xl border-[1.5px] border-[#1E1B18] bg-[#1E1B18] overflow-hidden flex items-center justify-center",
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
                    outlines.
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

              {status === "analyzing" && (
                <div className="absolute inset-0 bg-[var(--paper-canvas)]/92 backdrop-blur-sm flex flex-col items-center justify-center gap-3 z-20 px-6 text-center">
                  <Loader2 className="h-10 w-10 animate-spin text-[#D95D39]" />
                  <div className="font-display text-xl font-bold text-[var(--ink-primary)]">
                    Analyzing with Saaras, 105B &amp; Prism...
                  </div>
                  <p className="text-sm text-[var(--ink-body)] flex items-center gap-1.5">
                    <Sparkles className="h-4 w-4 text-[#E09F3E]" />
                    Transcribing speech, checking key points, and scoring delivery
                  </p>
                </div>
              )}

              {/* Floating 3-word Speaking Outline (overlay only — not recorded onto canvas) */}
              {status !== "analyzing" && showOutline && outlinePoints.length > 0 && (
                <div
                  role="region"
                  aria-label="Speaking Outline"
                  className="absolute top-[12%] left-3 sm:left-4 z-10 max-w-[230px] sm:max-w-[260px] rounded-xl border border-white/25 bg-[#1E1B18]/78 px-3 py-2.5 text-white shadow-lg backdrop-blur-md"
                >
                  <div className="flex items-center justify-between gap-2 pb-1.5 mb-1.5 border-b border-white/15">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-[#FFC857]">
                      Outline
                    </span>
                    <button
                      type="button"
                      onClick={() => setShowOutline(false)}
                      aria-label="Hide outline"
                      className="rounded-full p-0.5 text-white/70 hover:text-white hover:bg-white/15 cursor-pointer"
                    >
                      <X className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <ul className="space-y-1.5">
                    {outlinePoints.map((pt, idx) => (
                      <li
                        key={idx}
                        className="flex items-center gap-2 text-xs font-semibold leading-snug text-white"
                      >
                        <span className="flex h-4 w-4 shrink-0 items-center justify-center rounded-full bg-white/15 font-mono-num text-[10px] font-bold text-[#FFC857]">
                          {idx + 1}
                        </span>
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Snapchat-like Filter Chooser + Bottom Shutter Controls Overlaid on Frame */}
              {status !== "analyzing" && (
                <div className="absolute bottom-2.5 sm:bottom-3 inset-x-0 z-10 flex flex-col items-center gap-2 sm:gap-3 px-2 sm:px-4">
                  {status === "idle" && topic && (
                    <TemplateSelector
                      domain={topic.domain}
                      selected={template}
                      onSelect={setTemplate}
                      disabled={status !== "idle"}
                    />
                  )}

                  <div className="grid grid-cols-3 items-center w-full max-w-[320px] gap-2">
                    {/* Left: Outline toggle button */}
                    <div className="flex justify-start">
                      <button
                        type="button"
                        onClick={() => setShowOutline((v) => !v)}
                        aria-pressed={showOutline}
                        aria-label="Toggle speaking outline"
                        className={clsx(
                          "inline-flex items-center gap-1.5 rounded-full border px-2.5 sm:px-3 py-1.5 text-[11px] sm:text-xs font-bold whitespace-nowrap backdrop-blur-sm transition-colors cursor-pointer",
                          showOutline
                            ? "border-[#FFC857] bg-[#FFC857] text-[#1E1B18]"
                            : "border-white/50 bg-[#1E1B18]/70 text-white hover:bg-[#1E1B18]"
                        )}
                      >
                        <List className="h-3.5 w-3.5 shrink-0" />
                        <span>Outline</span>
                      </button>
                    </div>

                    {/* Big Circular Shutter / Record / Stop Button */}
                    <div className="flex justify-center">
                      {cameraReady &&
                        (status === "idle" ? (
                          <button
                            type="button"
                            onClick={handleStartRecording}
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

                    {/* Pause/Resume when recording, or empty cell when idle */}
                    <div className="flex justify-end">
                      {cameraReady && (status === "recording" || status === "paused") ? (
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

            {/* Hidden video element feeding the canvas */}
            <video ref={camVideoRef} muted playsInline className="hidden" />
          </PaperCard>

          {/* Vertical Zoom Bar (Outside, to the right of frame) */}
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
        </section>

        {/* Active Topic Bar (below the mobile phone recorder) */}
        <PaperCard variant="kraft" padding="sm">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <div className="text-[11px] font-bold uppercase tracking-wider text-[var(--ink-body)]">
                Active Topic
              </div>
              <h1 className="font-display text-lg sm:text-xl font-bold text-[var(--ink-primary)]">
                {topic?.title ?? "Loading topic..."}
              </h1>
            </div>
            <div className="flex flex-wrap items-center justify-between sm:justify-end gap-2 w-full sm:w-auto">
              <LiveWaveform
                rms={liveRms}
                pitchHz={livePitch}
                isRecording={status === "recording"}
              />
              <div className="rounded-xl border-[1.5px] border-[var(--ink-outline)] bg-[var(--paper-card)] px-3.5 py-2 font-mono-num text-sm font-bold text-[var(--ink-primary)]">
                {formatTime(elapsed)}
              </div>
            </div>
          </div>
        </PaperCard>
      </main>
    </div>
  );
}
