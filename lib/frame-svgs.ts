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
    /* 1. Code Frame (IDE window — matches user-provided example) */
    case "tech-terminal": {
      if (!isLandscape) {
        const lineNums = Array.from({ length: 27 }, (_, i) => {
          const y = 210 + i * 60;
          return `<text x="72" y="${y}" text-anchor="end" font-family="monospace" font-size="28" fill="#7c84ad">${i + 1}</text>`;
        }).join("");
        const body = [
          `<path fill="#1e2233" fill-rule="evenodd" d="M0,0H1080V1920H0ZM114,128H1034A18,18 0 0 1 1052,146V1830A18,18 0 0 1 1034,1848H114A18,18 0 0 1 96,1830V146A18,18 0 0 1 114,128Z"/>`,
          `<path d="M114,128H1034A18,18 0 0 1 1052,146V1830A18,18 0 0 1 1034,1848H114A18,18 0 0 1 96,1830V146A18,18 0 0 1 114,128Z" fill="none" stroke="#4b5275" stroke-width="4"/>`,
          `<circle cx="56" cy="64" r="17" fill="#ff6b6b"/>`,
          `<circle cx="108" cy="64" r="17" fill="#ffd166"/>`,
          `<circle cx="160" cy="64" r="17" fill="#5fd38d"/>`,
          `<path d="M230,128V44Q230,28 246,28H544Q560,28 560,44V128Z" fill="#323854"/>`,
          `<text x="262" y="90" font-family="monospace" font-size="34" fill="#e6e9f5">record.tsx</text>`,
          lineNums,
          `<rect x="83" y="180" width="8" height="220" rx="4" fill="#5fd38d"/>`,
          `<rect x="83" y="720" width="8" height="120" rx="4" fill="#ffd166"/>`,
          `<rect x="83" y="1260" width="8" height="300" rx="4" fill="#7aa2ff"/>`,
          `<path d="M0,1868H1080V1920H0Z" fill="#6c5ce7"/>`,
          `<path d="M0,1868H190V1920H0Z" fill="#5fd38d"/>`,
          `<path d="M62,1884l18,10l-18,10M94,1906h30" fill="none" stroke="#10241a" stroke-width="6"/>`,
        ].join("");
        return wrapSvg(1080, 1920, "", body);
      }

      const ix = 92;
      const iy = 96;
      const iw = W - ix - 28;
      const ih = H - iy - 76;
      const lineNums = Array.from({ length: 16 }, (_, i) => {
        const y = iy + 64 + i * 54;
        return `<text x="${ix - 24}" y="${y}" text-anchor="end" font-family="monospace" font-size="24" fill="#7c84ad">${i + 1}</text>`;
      }).join("");
      const body = [
        `<path fill="#1e2233" fill-rule="evenodd" d="${cutoutPath(W, H, ix, iy, iw, ih, 18)}"/>`,
        `<path d="${strokeRectPath(ix, iy, iw, ih, 18)}" fill="none" stroke="#4b5275" stroke-width="4"/>`,
        `<circle cx="52" cy="48" r="14" fill="#ff6b6b"/>`,
        `<circle cx="96" cy="48" r="14" fill="#ffd166"/>`,
        `<circle cx="140" cy="48" r="14" fill="#5fd38d"/>`,
        `<path d="M210,${iy}V32Q210,18 224,18H496Q510,18 510,32V${iy}Z" fill="#323854"/>`,
        `<text x="242" y="68" font-family="monospace" font-size="28" fill="#e6e9f5">record.tsx</text>`,
        `<text x="${W - 44}" y="62" text-anchor="end" font-family="monospace" font-size="22" fill="#7c84ad">UTF-8 · TSX · LN 1</text>`,
        lineNums,
        `<rect x="${ix - 12}" y="${iy + 40}" width="7" height="170" rx="3.5" fill="#5fd38d"/>`,
        `<rect x="${ix - 12}" y="${iy + 360}" width="7" height="110" rx="3.5" fill="#ffd166"/>`,
        `<rect x="${ix - 12}" y="${iy + 610}" width="7" height="180" rx="3.5" fill="#7aa2ff"/>`,
        `<rect x="0" y="${H - 48}" width="${W}" height="48" fill="#6c5ce7"/>`,
        `<rect x="0" y="${H - 48}" width="176" height="48" fill="#5fd38d"/>`,
        `<path d="M58,${H - 34}l16,10l-16,10M86,${H - 14}h26" fill="none" stroke="#10241a" stroke-width="5"/>`,
        `<text x="${W - 36}" y="${H - 16}" text-anchor="end" font-family="monospace" font-size="22" fill="#e6e9f5">SYS::01 · main*</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 2. Blueprint Grid (Engineering / Architecture) */
    case "tech-blueprint": {
      const m = isLandscape ? 58 : 68;
      const top = isLandscape ? 72 : 96;
      const bot = isLandscape ? 76 : 112;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = `<pattern id="bpGrid" width="36" height="36" patternUnits="userSpaceOnUse"><path d="M36 0H0V36" fill="none" stroke="#60a5fa" stroke-width="1" opacity="0.24"/></pattern>`;
      const cross = (cx: number, cy: number) =>
        `<path d="M${cx - 14},${cy}H${cx + 14}M${cx},${cy - 14}V${cy + 14}" stroke="#bfdbfe" stroke-width="2.5"/>`;
      const ticks = Array.from({ length: Math.floor(iw / 60) }, (_, i) => {
        const tx = m + 30 + i * 60;
        const h = i % 2 === 0 ? 18 : 10;
        return `<line x1="${tx}" y1="${top}" x2="${tx}" y2="${top - h}" stroke="#93c5fd" stroke-width="2"/>`;
      }).join("");
      const body = [
        `<path fill="#0e2a47" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 12)}"/>`,
        `<path fill="url(#bpGrid)" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 12)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 12)}" fill="none" stroke="#60a5fa" stroke-width="5"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 16)}" fill="none" stroke="#93c5fd" stroke-width="2" stroke-dasharray="10 8" opacity="0.75"/>`,
        ticks,
        cross(m, top),
        cross(m + iw, top),
        cross(m, top + ih),
        cross(m + iw, top + ih),
        `<text x="${m + 10}" y="${top - 28}" font-family="monospace" font-size="${isLandscape ? 22 : 26}" fill="#bfdbfe" letter-spacing="2">BLUEPRINT // ${W}×${H}</text>`,
        `<text x="${m + iw - 10}" y="${top - 28}" text-anchor="end" font-family="monospace" font-size="${isLandscape ? 22 : 26}" fill="#93c5fd">SCALE 1:1</text>`,
        `<rect x="${m}" y="${H - bot + 22}" width="${isLandscape ? 260 : 300}" height="46" rx="6" fill="#173d66" stroke="#60a5fa" stroke-width="2"/>`,
        `<text x="${m + 18}" y="${H - bot + 53}" font-family="monospace" font-size="24" fill="#e0f2fe" font-weight="bold">REV 2.4 · SPEC</text>`,
        `<text x="${m + iw - 10}" y="${H - bot + 54}" text-anchor="end" font-family="monospace" font-size="22" fill="#93c5fd">SHEET 01 / 01</text>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 3. Market Ticker (Finance Terminal) */
    case "finance-ticker": {
      const m = isLandscape ? 48 : 54;
      const top = isLandscape ? 78 : 96;
      const bot = isLandscape ? 82 : 108;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const sparkX = W - m - 230;
      const sparkY = H - bot + 52;
      const body = [
        `<path fill="#0b1f19" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 18)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 18)}" fill="none" stroke="#34d399" stroke-width="5"/>`,
        `<path d="${strokeRectPath(m - 12, top - 12, iw + 24, ih + 24, 24)}" fill="none" stroke="#e09f3e" stroke-width="2" opacity="0.7"/>`,
        `<rect x="0" y="0" width="${W}" height="${isLandscape ? 54 : 68}" fill="#071410"/>`,
        `<line x1="0" y1="${isLandscape ? 54 : 68}" x2="${W}" y2="${isLandscape ? 54 : 68}" stroke="#1f5443" stroke-width="2"/>`,
        `<text x="${m}" y="${isLandscape ? 36 : 44}" font-family="monospace" font-size="${isLandscape ? 22 : 25}" fill="#34d399" font-weight="bold">NIFTY +1.4% ▲</text>`,
        `<text x="${isLandscape ? 340 : 320}" y="${isLandscape ? 36 : 44}" font-family="monospace" font-size="${isLandscape ? 22 : 25}" fill="#e09f3e" font-weight="bold">GOLD +0.5% ▲</text>`,
        `<text x="${W - m}" y="${isLandscape ? 36 : 44}" text-anchor="end" font-family="monospace" font-size="${isLandscape ? 22 : 25}" fill="#34d399" font-weight="bold">${isLandscape ? "S&amp;P 500 +0.9% ▲ · BTC +2.8% ▲" : "BTC +2.8% ▲"}</text>`,
        `<rect x="${m}" y="${H - bot + 22}" width="180" height="44" rx="22" fill="#133d2f" stroke="#34d399" stroke-width="2"/>`,
        `<circle cx="${m + 24}" cy="${H - bot + 44}" r="7" fill="#34d399"/>`,
        `<text x="${m + 42}" y="${H - bot + 52}" font-family="monospace" font-size="22" fill="#d1fae5" font-weight="bold">LIVE</text>`,
        `<polyline points="${sparkX},${sparkY + 12} ${sparkX + 36},${sparkY + 2} ${sparkX + 68},${sparkY + 10} ${sparkX + 104},${sparkY - 8} ${sparkX + 138},${sparkY - 2} ${sparkX + 180},${sparkY - 20} ${sparkX + 218},${sparkY - 24}" fill="none" stroke="#34d399" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
        `<circle cx="${sparkX + 218}" cy="${sparkY - 24}" r="6" fill="#e09f3e"/>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 4. Vault Ledger (Classic Banking / Gold Fillet) */
    case "finance-ledger": {
      const m = isLandscape ? 54 : 62;
      const top = isLandscape ? 64 : 84;
      const bot = isLandscape ? 72 : 98;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const diamond = (cx: number, cy: number) =>
        `<polygon points="${cx},${cy - 10} ${cx + 10},${cy} ${cx},${cy + 10} ${cx - 10},${cy}" fill="#e09f3e"/>`;
      const body = [
        `<path fill="#1b3e2e" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 10)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 10)}" fill="none" stroke="#e09f3e" stroke-width="6"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 12)}" fill="none" stroke="#f3cf85" stroke-width="2" opacity="0.8"/>`,
        cornerBracketsSvg(m - 26, top - 26, iw + 52, ih + 52, 46, "#e09f3e", 5),
        diamond(W / 2, top - 14),
        diamond(W / 2, top + ih + 14),
        diamond(m - 14, H / 2),
        diamond(m + iw + 14, H / 2),
        `<text x="${m + 8}" y="${H - 28}" font-family="Georgia, serif" font-size="24" fill="#f3cf85" letter-spacing="3">VAKTA LEDGER</text>`,
        `<text x="${W - m - 8}" y="${H - 28}" text-anchor="end" font-family="monospace" font-size="22" fill="#e09f3e" letter-spacing="2">FOL. 01 · EST. 2026</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 5. Launch Stage (Product Keynote Gradient) */
    case "product-launch": {
      const m = isLandscape ? 44 : 50;
      const top = isLandscape ? 62 : 84;
      const bot = isLandscape ? 68 : 96;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = `<linearGradient id="launchGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#d95d39"/><stop offset="50%" stop-color="#f59e0b"/><stop offset="100%" stop-color="#b83b1e"/></linearGradient>`;
      const star = (cx: number, cy: number, s: number) =>
        `<path d="M${cx},${cy - s} Q${cx},${cy} ${cx + s},${cy} Q${cx},${cy} ${cx},${cy + s} Q${cx},${cy} ${cx - s},${cy} Q${cx},${cy} ${cx},${cy - s}Z" fill="#fff7ed"/>`;
      const body = [
        `<path fill="url(#launchGrad)" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 36)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 36)}" fill="none" stroke="#fff7ed" stroke-width="4" opacity="0.9"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 44)}" fill="none" stroke="#fff7ed" stroke-width="1.8" opacity="0.45"/>`,
        star(m + 24, top - 28, 13),
        star(W - m - 24, top - 28, 13),
        `<rect x="${W / 2 - 140}" y="${isLandscape ? 14 : 22}" width="280" height="40" rx="20" fill="#1e1b18"/>`,
        `<text x="${W / 2}" y="${isLandscape ? 41 : 49}" text-anchor="middle" font-family="sans-serif" font-size="20" font-weight="bold" fill="#fef3c7" letter-spacing="3">LAUNCH STAGE</text>`,
        `<text x="${W / 2}" y="${H - (isLandscape ? 24 : 34)}" text-anchor="middle" font-family="monospace" font-size="22" font-weight="bold" fill="#fff7ed" letter-spacing="3">V1.0 · LIVE DEMO</text>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 6. UI Wireframe (Design Tool Artboard) */
    case "product-wireframe": {
      const m = isLandscape ? 58 : 64;
      const top = isLandscape ? 72 : 96;
      const bot = isLandscape ? 64 : 88;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const handle = (cx: number, cy: number) =>
        `<rect x="${cx - 10}" y="${cy - 10}" width="20" height="20" rx="3" fill="#ffffff" stroke="#d95d39" stroke-width="4"/>`;
      const topTicks = Array.from({ length: Math.floor(iw / 40) }, (_, i) => {
        const tx = m + i * 40;
        const len = i % 4 === 0 ? 20 : 10;
        return `<line x1="${tx}" y1="${top - 10}" x2="${tx}" y2="${top - 10 - len}" stroke="#a8a29e" stroke-width="2"/>`;
      }).join("");
      const leftTicks = Array.from({ length: Math.floor(ih / 48) }, (_, i) => {
        const ty = top + i * 48;
        const len = i % 4 === 0 ? 20 : 10;
        return `<line x1="${m - 10}" y1="${ty}" x2="${m - 10 - len}" y2="${ty}" stroke="#a8a29e" stroke-width="2"/>`;
      }).join("");
      const body = [
        `<path fill="#272522" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 10)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 10)}" fill="none" stroke="#d95d39" stroke-width="4" stroke-dasharray="18 10"/>`,
        topTicks,
        leftTicks,
        handle(m, top),
        handle(m + iw, top),
        handle(m, top + ih),
        handle(m + iw, top + ih),
        handle(W / 2, top),
        handle(W / 2, top + ih),
        handle(m, top + ih / 2),
        handle(m + iw, top + ih / 2),
        `<rect x="${m + 18}" y="${top - 48}" width="260" height="32" rx="6" fill="#d95d39"/>`,
        `<text x="${m + 34}" y="${top - 25}" font-family="monospace" font-size="20" font-weight="bold" fill="#ffffff">Frame / ${W}×${H}</text>`,
        `<text x="${W - m}" y="${H - 22}" text-anchor="end" font-family="monospace" font-size="22" fill="#d6d3d1">AUTO LAYOUT · 100%</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 7. Stage Spotlight (Leadership / TEDx-style) */
    case "leadership-spotlight": {
      const m = isLandscape ? 50 : 54;
      const top = isLandscape ? 66 : 86;
      const bot = isLandscape ? 70 : 94;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = `<linearGradient id="stageGold" x1="0%" y1="0%" x2="100%" y2="0%"><stop offset="0%" stop-color="#92400e"/><stop offset="50%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#92400e"/></linearGradient>`;
      const body = [
        `<path fill="#171411" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 32)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 32)}" fill="none" stroke="url(#stageGold)" stroke-width="8"/>`,
        `<path d="${strokeRectPath(m - 12, top - 12, iw + 24, ih + 24, 38)}" fill="none" stroke="#fef3c7" stroke-width="1.8" opacity="0.5"/>`,
        `<circle cx="${W / 2}" cy="${isLandscape ? 28 : 38}" r="10" fill="#fbbf24"/>`,
        `<line x1="${W / 2 - 110}" y1="${isLandscape ? 28 : 38}" x2="${W / 2 - 26}" y2="${isLandscape ? 28 : 38}" stroke="#fbbf24" stroke-width="2.5"/>`,
        `<line x1="${W / 2 + 26}" y1="${isLandscape ? 28 : 38}" x2="${W / 2 + 110}" y2="${isLandscape ? 28 : 38}" stroke="#fbbf24" stroke-width="2.5"/>`,
        `<text x="${W / 2}" y="${H - 28}" text-anchor="middle" font-family="Georgia, serif" font-size="24" fill="#fde68a" letter-spacing="5">KEYNOTE STAGE</text>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 8. Keynote Editorial (Magazine Cover) */
    case "leadership-editorial": {
      const m = isLandscape ? 54 : 60;
      const top = isLandscape ? 72 : 102;
      const bot = isLandscape ? 72 : 102;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const diamond = (cx: number, cy: number) =>
        `<polygon points="${cx},${cy - 11} ${cx + 11},${cy} ${cx},${cy + 11} ${cx - 11},${cy}" fill="#e09f3e"/>`;
      const body = [
        `<path fill="#1e1b18" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 8)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 8)}" fill="none" stroke="#faf6f0" stroke-width="3"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 12)}" fill="none" stroke="#e09f3e" stroke-width="3"/>`,
        diamond(W / 2, top - 14),
        diamond(W / 2, top + ih + 14),
        `<text x="${W / 2}" y="${isLandscape ? 42 : 56}" text-anchor="middle" font-family="Georgia, serif" font-size="${isLandscape ? 28 : 34}" fill="#faf6f0" letter-spacing="8">EDITORIAL</text>`,
        `<text x="${m + 4}" y="${H - (isLandscape ? 24 : 36)}" font-family="Georgia, serif" font-size="20" fill="#e09f3e" letter-spacing="3">VOL. 01</text>`,
        `<text x="${W - m - 4}" y="${H - (isLandscape ? 24 : 36)}" text-anchor="end" font-family="Georgia, serif" font-size="20" fill="#faf6f0" letter-spacing="3">VAKTA JOURNAL</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 9. Lab Scope (Science / Microscope Reticle) */
    case "science-lab": {
      const m = isLandscape ? 54 : 60;
      const top = isLandscape ? 66 : 86;
      const bot = isLandscape ? 70 : 94;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const notches = [
        `<line x1="${W / 2}" y1="${top}" x2="${W / 2}" y2="${top + 28}" stroke="#e0f2fe" stroke-width="4"/>`,
        `<line x1="${W / 2}" y1="${top + ih}" x2="${W / 2}" y2="${top + ih - 28}" stroke="#e0f2fe" stroke-width="4"/>`,
        `<line x1="${m}" y1="${top + ih / 2}" x2="${m + 28}" y2="${top + ih / 2}" stroke="#e0f2fe" stroke-width="4"/>`,
        `<line x1="${m + iw}" y1="${top + ih / 2}" x2="${m + iw - 28}" y2="${top + ih / 2}" stroke="#e0f2fe" stroke-width="4"/>`,
      ].join("");
      const sideTicks = Array.from({ length: isLandscape ? 12 : 20 }, (_, i) => {
        const ty = top + 70 + i * (isLandscape ? 68 : 80);
        const w = i % 3 === 0 ? 18 : 10;
        return `<line x1="${m - 4}" y1="${ty}" x2="${m - 4 - w}" y2="${ty}" stroke="#38bdf8" stroke-width="2" opacity="0.7"/>`;
      }).join("");
      const body = [
        `<path fill="#0a202e" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 44)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 44)}" fill="none" stroke="#38bdf8" stroke-width="5"/>`,
        `<path d="${strokeRectPath(m - 14, top - 14, iw + 28, ih + 28, 52)}" fill="none" stroke="#7dd3fc" stroke-width="1.5" stroke-dasharray="14 10" opacity="0.65"/>`,
        notches,
        sideTicks,
        `<circle cx="${m + 18}" cy="${top - 30}" r="7" fill="#38bdf8"/>`,
        `<text x="${m + 36}" y="${top - 22}" font-family="monospace" font-size="22" fill="#bae6fd" letter-spacing="2">LAB SCOPE // 400X</text>`,
        `<text x="${W - m}" y="${H - 26}" text-anchor="end" font-family="monospace" font-size="22" fill="#7dd3fc" letter-spacing="2">SPECIMEN 01</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 10. Orbital Ring (Astronomy / Space) */
    case "science-orbit": {
      const m = isLandscape ? 48 : 54;
      const top = isLandscape ? 62 : 84;
      const bot = isLandscape ? 68 : 94;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const defs = `<linearGradient id="orbitGrad" x1="0%" y1="0%" x2="100%" y2="100%"><stop offset="0%" stop-color="#6366f1"/><stop offset="50%" stop-color="#38bdf8"/><stop offset="100%" stop-color="#818cf8"/></linearGradient>`;
      const stars = [
        [m - 22, top + 60, 4],
        [W - m + 22, top + 140, 3.5],
        [W - m + 18, H / 2, 5],
        [m - 24, H - bot - 120, 4],
        [W * 0.28, top - 28, 3],
        [W * 0.72, H - bot + 30, 3.5],
      ]
        .map(([cx, cy, r]) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#e0e7ff"/>`)
        .join("");
      const body = [
        `<path fill="#10122b" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 40)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 40)}" fill="none" stroke="url(#orbitGrad)" stroke-width="6"/>`,
        `<ellipse cx="${m + 38}" cy="${top + 38}" rx="48" ry="20" transform="rotate(-35 ${m + 38} ${top + 38})" fill="none" stroke="#c7d2fe" stroke-width="2" opacity="0.8"/>`,
        `<circle cx="${m + 38}" cy="${top + 38}" r="7" fill="#38bdf8"/>`,
        `<ellipse cx="${W - m - 38}" cy="${top + ih - 38}" rx="50" ry="20" transform="rotate(-35 ${W - m - 38} ${top + ih - 38})" fill="none" stroke="#c7d2fe" stroke-width="2" opacity="0.8"/>`,
        `<circle cx="${W - m - 38}" cy="${top + ih - 38}" r="7" fill="#818cf8"/>`,
        stars,
        `<text x="${W / 2}" y="${H - 26}" text-anchor="middle" font-family="monospace" font-size="22" fill="#c7d2fe" letter-spacing="4">ORBIT // T+00:00</text>`,
      ].join("");
      return wrapSvg(W, H, defs, body);
    }

    /* 11. Snap Story (Social Story Frame) */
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

    /* 19. Creator Pro (Camera Rig Matte) */
    case "custom-studio": {
      const m = isLandscape ? 46 : 54;
      const top = isLandscape ? 58 : 74;
      const bot = isLandscape ? 64 : 84;
      const iw = W - m * 2;
      const ih = H - top - bot;
      const body = [
        `<path fill="#18181b" fill-rule="evenodd" d="${cutoutPath(W, H, m, top, iw, ih, 20)}"/>`,
        `<path d="${strokeRectPath(m, top, iw, ih, 20)}" fill="none" stroke="#52525b" stroke-width="3"/>`,
        cornerBracketsSvg(m - 12, top - 12, iw + 24, ih + 24, 68, "#d95d39", 7),
        `<rect x="${W / 2 - 44}" y="${isLandscape ? 16 : 22}" width="88" height="10" rx="5" fill="#d95d39"/>`,
        `<text x="${m}" y="${H - 22}" font-family="monospace" font-size="22" fill="#e4e4e7" letter-spacing="2">4K · LOG · ISO 400</text>`,
        `<text x="${W - m}" y="${H - 22}" text-anchor="end" font-family="monospace" font-size="22" fill="#d95d39" font-weight="bold" letter-spacing="2">CREATOR PRO</text>`,
      ].join("");
      return wrapSvg(W, H, "", body);
    }

    /* 20. Clean Snap (Minimal) */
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
  "pip",
  "cue-card",
  "split",
  "minimal",
  "cinema-letterbox",
  "gradient-aura",
  "retro-camcorder",
  "kraft-paper",
  "tech-blueprint",
  "tech-terminal",
  "finance-ticker",
  "finance-ledger",
  "product-launch",
  "product-wireframe",
  "leadership-spotlight",
  "leadership-editorial",
  "science-lab",
  "science-orbit",
  "custom-studio",
  "custom-polaroid",
];
