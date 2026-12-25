import { buildFrameSvg } from "./frame-svgs";
import { RecordingTemplateId } from "./types";

const svgImageCache = new Map<string, HTMLImageElement>();

function getFrameImage(
  mode: RecordingTemplateId,
  isLandscape: boolean
): HTMLImageElement | null {
  if (typeof Image === "undefined") return null;

  const key = `${mode}:${isLandscape ? "landscape" : "portrait"}`;
  const existing = svgImageCache.get(key);
  if (existing) {
    return existing.complete && existing.naturalWidth > 0 ? existing : null;
  }

  const img = new Image();
  if (isLandscape) {
    const svg = buildFrameSvg(mode, 1920, 1080);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  } else {
    img.src = `/frames/${mode}.svg`;
  }
  svgImageCache.set(key, img);
  return null;
}

export function drawBorderFrame(
  ctx: CanvasRenderingContext2D,
  W: number,
  H: number,
  mode: RecordingTemplateId,
  currentStatus: string,
  rms: number
) {
  const isLandscape = W > H;
  const img = getFrameImage(mode, isLandscape);

  if (img) {
    ctx.drawImage(img, 0, 0, W, H);
  } else {
    // Lightweight fallback stroke while the SVG frame finishes decoding (~1 frame)
    ctx.save();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.72)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.roundRect(18, 18, W - 36, H - 36, 24);
    ctx.stroke();
    ctx.restore();
  }

  // Keep live audio-reactive bars animating on Neon Pulse
  if (mode === "split") {
    const pulse = Math.min(1, rms * 5.5);
    const barCount = 18;
    const barW = 10;
    const gap = 8;
    const totalW = barCount * barW + (barCount - 1) * gap;
    const startX = (W - totalW) / 2;
    const baseY = H - (isLandscape ? 54 : 68);

    ctx.save();
    for (let i = 0; i < barCount; i++) {
      const wave = Math.sin(Date.now() / 160 + i * 0.6) * 0.5 + 0.5;
      const barH = 6 + (pulse * 28 + 4) * wave;
      ctx.fillStyle =
        currentStatus === "recording"
          ? pulse > 0.35
            ? "rgba(224, 159, 62, 0.92)"
            : "rgba(217, 93, 57, 0.92)"
          : "rgba(255, 255, 255, 0.75)";
      ctx.beginPath();
      ctx.roundRect(startX + i * (barW + gap), baseY - barH, barW, barH, 5);
      ctx.fill();
    }
    ctx.restore();
  }
}
