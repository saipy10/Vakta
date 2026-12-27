import type { RecordingTemplateId } from "./types";

function cutoutPath(
  W: number,
  H: number,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const x2 = x + w;
  const y2 = y + h;
  return `M0,0H${W}V${H}H0ZM${x + r},${y}H${x2 - r}A${r},${r} 0 0 1 ${x2},${y + r}V${y2 - r}A${r},${r} 0 0 1 ${x2 - r},${y2}H${x + r}A${r},${r} 0 0 1 ${x},${y2 - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
}

function strokeRectPath(
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): string {
  const x2 = x + w;
  const y2 = y + h;
  return `M${x + r},${y}H${x2 - r}A${r},${r} 0 0 1 ${x2},${y + r}V${y2 - r}A${r},${r} 0 0 1 ${x2 - r},${y2}H${x + r}A${r},${r} 0 0 1 ${x},${y2 - r}V${y + r}A${r},${r} 0 0 1 ${x + r},${y}Z`;
}

function cornerBracketsSvg(
  x: number,
  y: number,
  w: number,
  h: number,
  len: number,
  color: string,
  sw = 6
): string {
  const x2 = x + w;
  const y2 = y + h;
  return [
    `<path d="M${x},${y + len}V${y}H${x + len}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M${x2 - len},${y}H${x2}V${y + len}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M${x},${y2 - len}V${y2}H${x + len}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
    `<path d="M${x2 - len},${y2}H${x2}V${y2 - len}" fill="none" stroke="${color}" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round"/>`,
  ].join("");
}

function wrapSvg(W: number, H: number, defs: string, body: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">${defs ? `<defs>${defs}</defs>` : ""}${body}</svg>`;
}

export function buildFrameSvg(
  mode: RecordingTemplateId,
  W = 1080,
  H = 1920
): string {
  const isLandscape = W > H;

  switch (mode) {
    /* 1. Snap Story (Social Story Frame) */
    case "pip": {
      const m = isLandscape ? 36 : 42;
      const top = isLandscape ? 54 : 74;
      const bot = isLandscape ? 46 : 62;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const segCount = 4;
      const segGap = 14;
      const segW = (iw - segGap * (segCount - 1)) / segCount;
      const segs = Array.from({ length: segCount }, (_, i) => {
        const sx = m + i * (segW + segGap);
        return `<rect x="${sx}" y="${isLandscape ? 20 : 28}" width="${segW}" height="8" rx="4" fill="${i === 0 ? "#ffffff" : "rgba(255,255,255,0.35)"}"/>`;
      }).join("");
      const body = [
        `<path fill="#1e1b18" fill-opacity="0.72" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 44)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 44)}" fill="none" stroke="#ffffff" stroke-width="6"/>`,
        `<path d="${strokeRectPath(m + 14, top + 14, iw - 28, ih - 28, 34)}" fill="none" stroke="#faf6f0" stroke-width="2" stroke-dasharray="14 12" opacity="0.5"/>`,
        segs,
        `<circle cx="${m + 18}" cy="${H - 24}" r="7" fill="#d95d39"/>`,
        `<circle cx="${m + 42}" cy="${H - 24}" r="7" fill="#e09f3e"/>`,
        `<circle cx="${m + 66}" cy="${H - 24}" r="7" fill="#3a7d5c"/>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 12. Viewfinder Guide (Rule-of-Thirds & AF Focus Reticle) */
    case "cue-card": {
      const m = isLandscape ? 44 : 52;
      const top = isLandscape ? 54 : 68;
      const bot = isLandscape ? 54 : 68;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const x1 = Math.round(m + iw / 3);
      const x2 = Math.round(m + (iw * 2) / 3);
      const y1 = Math.round(top + ih / 3);
      const y2 = Math.round(top + (ih * 2) / 3);
      const fSize = isLandscape ? 110 : 124;
      const fx = Math.round(W / 2 - fSize / 2);
      const fy = Math.round(H / 2 - fSize / 2);
      const body = [
        `<path fill="#12100e" fill-opacity="0.45" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 24)}"/>`,
        cornerBracketsSvg(m + 10, top + 10, iw - 20, ih - 20, 68, "#ffffff", 6),
        /* Subtle rule-of-thirds grid */
        `<line x1="${x1}" y1="${top + 16}" x2="${x1}" y2="${top + ih - 16}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="10 10" opacity="0.28"/>`,
        `<line x1="${x2}" y1="${top + 16}" x2="${x2}" y2="${top + ih - 16}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="10 10" opacity="0.28"/>`,
        `<line x1="${m + 16}" y1="${y1}" x2="${m + iw - 16}" y2="${y1}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="10 10" opacity="0.28"/>`,
        `<line x1="${m + 16}" y1="${y2}" x2="${m + iw - 16}" y2="${y2}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="10 10" opacity="0.28"/>`,
        /* Crisp square center AF reticle */
        cornerBracketsSvg(fx, fy, fSize, fSize, 26, "#ffffff", 3),
        /* Horizon level side ticks */
        `<line x1="${m + 12}" y1="${H / 2}" x2="${m + 42}" y2="${H / 2}" stroke="#ffffff" stroke-width="2.5" opacity="0.65"/>`,
        `<line x1="${m + iw - 42}" y1="${H / 2}" x2="${m + iw - 12}" y2="${H / 2}" stroke="#ffffff" stroke-width="2.5" opacity="0.65"/>`,
        /* Outer third edge markers */
        `<line x1="${x1}" y1="${top}" x2="${x1}" y2="${top + 22}" stroke="#ffffff" stroke-width="2.5" opacity="0.72"/>`,
        `<line x1="${x2}" y1="${top}" x2="${x2}" y2="${top + 22}" stroke="#ffffff" stroke-width="2.5" opacity="0.72"/>`,
        `<line x1="${x1}" y1="${H - bot}" x2="${x1}" y2="${H - bot - 22}" stroke="#ffffff" stroke-width="2.5" opacity="0.72"/>`,
        `<line x1="${x2}" y1="${H - bot}" x2="${x2}" y2="${H - bot - 22}" stroke="#ffffff" stroke-width="2.5" opacity="0.72"/>`,
        `<text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="monospace" font-size="22" fill="#faf6f0" letter-spacing="3" opacity="0.88">AF · VIEWFINDER</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 13. Neon Pulse (Audio-Reactive Glow Frame) */
    case "split": {
      const m = isLandscape ? 42 : 46;
      const top = isLandscape ? 54 : 68;
      const bot = isLandscape ? 64 : 82;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = [
        `<linearGradient id="neonGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#d95d39"/><stop offset="50%" stop-color="#e09f3e"/><stop offset="100%" stop-color="#ff6b6b"/></linearGradient>`,
        `<filter id="neonGlow" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="8" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
      ].join("");
      const body = [
        `<path fill="#14110f" fill-opacity="0.7" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 36)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 36)}" fill="none" stroke="url(#neonGrad)" stroke-width="8" filter="url(#neonGlow)"/>`,
        `<path d="${strokeRectPath(m + 10, top + 10, iw - 20, ih - 20, 28)}" fill="none" stroke="#fff7ed" stroke-width="2" opacity="0.55"/>`,
        `<text x="${W - m}" y="${H - 26}" text-anchor="end" font-family="monospace" font-size="20" fill="#fde68a" font-weight="bold" letter-spacing="2">ON AIR</text>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 14. Cinema Letterbox (35mm Widescreen Film) */
    case "cinema-letterbox": {
      const barH = isLandscape ? 108 : 148;
      const sprockets = (y: number) =>
        Array.from({ length: Math.floor((W - 60) / 56) }, (_, i) => {
          const sx = 34 + i * 56;
          return `<rect x="${sx}" y="${y}" width="26" height="14" rx="3" fill="#faf6f0" opacity="0.22"/>`;
        }).join("");
      const body = [
        `<rect x="0" y="0" width="${W}" height="${barH}" fill="#0c0a09"/>`,
        `<rect x="0" y="${H - barH}" width="${W}" height="${barH}" fill="#0c0a09"/>`,
        `<line x1="0" y1="${barH}" x2="${W}" y2="${barH}" stroke="#e09f3e" stroke-width="3"/>`,
        `<line x1="0" y1="${H - barH}" x2="${W}" y2="${H - barH}" stroke="#e09f3e" stroke-width="3"/>`,
        sprockets(16),
        sprockets(H - 30),
        `<text x="${W / 2}" y="${barH - 28}" text-anchor="middle" font-family="monospace" font-size="24" fill="#e09f3e" letter-spacing="6">35MM · CINEMA</text>`,
        `<text x="48" y="${H - barH + 56}" font-family="monospace" font-size="22" fill="#faf6f0" opacity="0.72">24FPS</text>`,
        `<text x="${W - 48}" y="${H - barH + 56}" text-anchor="end" font-family="monospace" font-size="22" fill="#faf6f0" opacity="0.72">2.39:1</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 15. Aura Glow (Multi-Tone Vakta Gradient) */
    case "gradient-aura": {
      const m = isLandscape ? 42 : 48;
      const top = isLandscape ? 50 : 62;
      const bot = isLandscape ? 50 : 62;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = [
        `<linearGradient id="auraGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#d95d39"/><stop offset="33%" stop-color="#e09f3e"/><stop offset="66%" stop-color="#3a7d5c"/><stop offset="100%" stop-color="#3d5a80"/></linearGradient>`,
        `<filter id="auraBlur" x="-5%" y="-5%" width="110%" height="110%"><feGaussianBlur stdDeviation="10" result="blur"/><feMerge><feMergeNode in="blur"/><feMergeNode in="SourceGraphic"/></feMerge></filter>`,
      ].join("");
      const body = [
        `<path fill="url(#auraGrad)" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 44)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 44)}" fill="none" stroke="#ffffff" stroke-width="5" filter="url(#auraBlur)" opacity="0.9"/>`,
        `<path d="${strokeRectPath(m - 12, top - 12, iw + 24, ih + 24, 52)}" fill="none" stroke="rgba(255,255,255,0.45)" stroke-width="2"/>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 16. Retro Camcorder (VHS / Handycam HUD) */
    case "retro-camcorder": {
      const m = isLandscape ? 44 : 50;
      const top = isLandscape ? 52 : 66;
      const bot = isLandscape ? 60 : 78;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const body = [
        `<path fill="#11100f" fill-opacity="0.45" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 18)}"/>`,
        cornerBracketsSvg(m + 8, top + 8, iw - 16, ih - 16, 60, "#ffffff", 6),
        `<path d="M${W / 2 - 22},${H / 2}H${W / 2 + 22}M${W / 2},${H / 2 - 22}V${H / 2 + 22}" stroke="#ffffff" stroke-width="2.5" opacity="0.42"/>`,
        `<text x="${m + 8}" y="${H - 22}" font-family="monospace" font-size="24" font-weight="bold" fill="#ffffff" opacity="0.92">SP // 30FPS</text>`,
        `<rect x="${W - m - 98}" y="${H - 42}" width="66" height="28" rx="4" fill="none" stroke="#ffffff" stroke-width="3"/>`,
        `<rect x="${W - m - 32}" y="${H - 34}" width="6" height="12" rx="1" fill="#ffffff"/>`,
        `<rect x="${W - m - 92}" y="${H - 36}" width="14" height="16" fill="#5fd38d"/>`,
        `<rect x="${W - m - 74}" y="${H - 36}" width="14" height="16" fill="#5fd38d"/>`,
        `<rect x="${W - m - 56}" y="${H - 36}" width="14" height="16" fill="#5fd38d"/>`,
        `<text x="${W / 2}" y="${isLandscape ? 36 : 44}" text-anchor="middle" font-family="monospace" font-size="22" fill="#e5e7eb" letter-spacing="3">VHS · HI-FI</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 17. Papercut Mat (Tactile Vakta Kraft Frame) */
    case "kraft-paper": {
      const m = isLandscape ? 46 : 54;
      const top = isLandscape ? 54 : 68;
      const bot = isLandscape ? 58 : 78;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const body = [
        `<path fill="#f1e9dc" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 26)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 26)}" fill="none" stroke="#1e1b18" stroke-width="5"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 34)}" fill="none" stroke="#d8cbb8" stroke-width="2" stroke-dasharray="12 10"/>`,
        cornerBracketsSvg(m + 18, top + 18, iw - 36, ih - 36, 42, "#d95d39", 6),
        /* Corner masking tape strips */
        `<rect x="${m - 24}" y="${top - 18}" width="104" height="28" rx="4" transform="rotate(-30 ${m + 20} ${top})" fill="#e09f3e" opacity="0.88" stroke="#1e1b18" stroke-width="2"/>`,
        `<rect x="${W - m - 80}" y="${top - 18}" width="104" height="28" rx="4" transform="rotate(30 ${W - m - 20} ${top})" fill="#d95d39" opacity="0.88" stroke="#1e1b18" stroke-width="2"/>`,
        `<text x="${W / 2}" y="${H - 22}" text-anchor="middle" font-family="Georgia, serif" font-size="22" font-weight="bold" fill="#575049" letter-spacing="4">VAKTA STUDIO</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 18. Snap Polaroid (Instant Photo Frame) */
    case "custom-polaroid": {
      const m = isLandscape ? 46 : 52;
      const top = isLandscape ? 46 : 56;
      const bot = isLandscape ? 116 : 210;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const body = [
        `<path fill="#faf6f0" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 10)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 10)}" fill="none" stroke="#1e1b18" stroke-width="4"/>`,
        `<path d="${strokeRectPath(m + 6, top + 6, iw - 12, ih - 12, 8)}" fill="none" stroke="#d8cbb8" stroke-width="2"/>`,
        `<rect x="4" y="4" width="${W - 8}" height="${H - 8}" rx="18" fill="none" stroke="#1e1b18" stroke-width="5"/>`,
        `<circle cx="${m + 18}" cy="${H - bot / 2 + 40}" r="7" fill="#d95d39"/>`,
        `<circle cx="${m + 42}" cy="${H - bot / 2 + 40}" r="7" fill="#e09f3e"/>`,
        `<text x="${W - m}" y="${H - bot / 2 + 48}" text-anchor="end" font-family="Georgia, serif" font-size="26" font-style="italic" fill="#575049">daily take</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 9. Clean Snap (Minimal) */
    case "minimal":
    default: {
      const m = isLandscape ? 28 : 34;
      const top = isLandscape ? 28 : 34;
      const bot = isLandscape ? 28 : 34;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const dot = (cx: number, cy: number) =>
        `<circle cx="${cx}" cy="${cy}" r="5" fill="#ffffff" opacity="0.85"/>`;
      const body = [
        `<path fill="#1e1b18" fill-opacity="0.22" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 38)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 38)}" fill="none" stroke="#ffffff" stroke-width="4" opacity="0.88"/>`,
        dot(m + 22, top + 22),
        dot(m + iw - 22, top + 22),
        dot(m + 22, top + ih - 22),
        dot(m + iw - 22, top + ih - 22),
      ].join("");
      return wrapSvg(W, H, "", body);
    }
  }
}

export const ALL_TEMPLATE_IDS: RecordingTemplateId[] = [
  "minimal",
  "pip",
  "cue-card",
  "split",
  "cinema-letterbox",
  "gradient-aura",
  "retro-camcorder",
  "kraft-paper",
  "custom-polaroid",
];

/**
 * Returns the inner cutout margins for each frame as normalized fractions (0–1)
 * of the canvas width and height, so HUD overlays sit cleanly inside the frame.
 */
export function getFrameContentInsets(
  mode: RecordingTemplateId,
  isLandscape: boolean
): { left: number; right: number; top: number; bottom: number } {
  const refW = isLandscape ? 1920 : 1080;
  const refH = isLandscape ? 1080 : 1920;

  let m = 34;
  let top = 34;
  let bot = 34;

  switch (mode) {
    case "pip":
      m = isLandscape ? 36 : 42;
      top = isLandscape ? 54 : 74;
      bot = isLandscape ? 46 : 62;
      break;
    case "cue-card":
      m = isLandscape ? 44 : 52;
      top = isLandscape ? 54 : 68;
      bot = isLandscape ? 54 : 68;
      break;
    case "split":
      m = isLandscape ? 42 : 46;
      top = isLandscape ? 54 : 68;
      bot = isLandscape ? 64 : 82;
      break;
    case "cinema-letterbox":
      m = 0;
      top = isLandscape ? 108 : 148;
      bot = isLandscape ? 108 : 148;
      break;
    case "gradient-aura":
      m = isLandscape ? 42 : 48;
      top = isLandscape ? 50 : 62;
      bot = isLandscape ? 50 : 62;
      break;
    case "retro-camcorder":
      m = isLandscape ? 44 : 50;
      top = isLandscape ? 52 : 66;
      bot = isLandscape ? 60 : 78;
      break;
    case "kraft-paper":
      m = isLandscape ? 46 : 54;
      top = isLandscape ? 54 : 68;
      bot = isLandscape ? 58 : 78;
      break;
    case "custom-polaroid":
      m = isLandscape ? 46 : 52;
      top = isLandscape ? 46 : 56;
      bot = isLandscape ? 116 : 210;
      break;
    case "minimal":
    default:
      m = isLandscape ? 28 : 34;
      top = isLandscape ? 28 : 34;
      bot = isLandscape ? 28 : 34;
      break;
  }

  return {
    left: m / refW,
    right: m / refW,
    top: top / refH,
    bottom: bot / refH,
  };
}
