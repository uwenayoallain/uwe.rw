// The hero's figure: a fine-grain 8×8 Bayer ordered-dither portrait with a
// stepped square dither trail under the pointer.
//
// 1. Portrait (`src/data/portrait.ts`, 216×201 cells):
//    - In dark mode, `PORTRAIT_ROWS_HEX` drives spatial dot density from
//      sparse navy shadows to dense blush/gold/ink highlights over #030303.
//    - In light mode, `PORTRAIT_LIGHT_ROWS_HEX` drives an engraved duotone
//      (ink #1A1A1A + navy #1B487B) Bayer dither over #F9F9F9 paper so dark
//      features (hair, brows, eyes, nostrils, lips) stay crisp and bold while
//      highlights open cleanly to the paper ground.
// 2. Hover (`Square Dither Trail`):
//    - Snaps pointer movement to a grid of discrete square tiles (6×6 dither
//      cells per square). Each trailed square steps down in quantised ticks
//      (16 → 12 → 8 → 4 → 0) through a 4×4 Bayer matrix with zero smooth
//      alpha blending or circular gradients.

import {
  PORTRAIT_COLS,
  PORTRAIT_DARK_RLE,
  PORTRAIT_EYE_ROW,
  PORTRAIT_LIGHT_RLE,
  PORTRAIT_ROWS,
  PORTRAIT_SOURCE_COLS,
  PORTRAIT_SOURCE_ROWS,
  PORTRAIT_TRIM,
} from "../data/portrait";
import { readPixelPalette, rgba, tintFor, type PixelPalette, type RGB } from "./pixel-palette";

const TILE_CELLS = 4; // 4×4 dither dots per square tile (~12px square)
const STEP_INTERVAL_MS = 42; // quantised ~24fps tick so the trail steps rather than fades
const MORPH_MS = 340;
const MORPH_SPREAD_MS = 140;

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BAYER8 = [
  [0, 32, 8, 40, 2, 34, 10, 42],
  [48, 16, 56, 24, 50, 18, 58, 26],
  [12, 44, 4, 36, 14, 46, 6, 38],
  [60, 28, 52, 20, 62, 30, 54, 22],
  [3, 35, 11, 43, 1, 33, 9, 41],
  [51, 19, 59, 27, 49, 17, 57, 25],
  [15, 47, 7, 39, 13, 45, 5, 37],
  [63, 31, 55, 23, 61, 29, 53, 21],
];

interface DitherCell {
  c: number;
  r: number;
  darkTone: number; // 1..15 illumination for dark mode
  lightInk: number; // 1..15 ink darkness for light mode
  bayer8: number; // 0..1 primary spatial threshold
  bayer8Alt: number; // 0..1 secondary ink-pair threshold
  inFace: boolean;
  px: number;
  py: number;
  sx: number;
  sy: number;
  delay: number;
}

export interface PortraitFieldOptions {
  /** Where the eyes should sit, as a y in canvas px, read at every layout. */
  eyeLine?: () => number | null;
  /** Bottom edge of the hero header bar in canvas px, used to reserve crown headroom. */
  headerBottom?: () => number | null;
  /** Top edge of the hero footer in canvas px, used to keep footer copy legible. */
  footerTop?: () => number | null;
  /** Bottom edge of the hero title in canvas px, used to place the mobile bust below it. */
  nameBottom?: () => number | null;
  /** Right edge of the footer intro copy in canvas px, used on desktop widths. */
  introRight?: () => number | null;
}

export interface PortraitField {
  /** Assemble the figure from scattered points (first visit). */
  morph: () => void;
  /** Re-measure and repaint, e.g. after the text it is anchored to moved. */
  relayout: () => void;
  dispose: () => void;
}

function isLightTheme() {
  const root = document.documentElement;
  return (
    root.classList.contains("light") ||
    (!root.classList.contains("dark") && window.matchMedia("(prefers-color-scheme: light)").matches)
  );
}

function mixRgb(a: RGB, b: RGB, t: number): RGB {
  const k = Math.max(0, Math.min(1, t));
  return [
    Math.round(a[0] + (b[0] - a[0]) * k),
    Math.round(a[1] + (b[1] - a[1]) * k),
    Math.round(a[2] + (b[2] - a[2]) * k),
  ];
}

function decodePortraitRle(rle: string, total: number): Uint8Array {
  const out = new Uint8Array(total);
  let k = 0;
  for (let i = 0; i < rle.length; ) {
    const code = rle.charCodeAt(i++);
    const val = code <= 57 ? code - 48 : code - 87;
    const next = i < rle.length ? rle.charCodeAt(i) : 0;
    let count = 1;
    if (next >= 103 && next <= 122) {
      count = next - 100;
      i++;
    } else if (next === 71) {
      const dot = rle.indexOf(".", ++i);
      count = parseInt(rle.slice(i, dot), 36);
      i = dot + 1;
    }
    out.fill(val, k, k + count);
    k += count;
  }
  return out;
}

export function mountPortraitField(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  options: PortraitFieldOptions = {},
): PortraitField {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return { morph: () => {}, relayout: () => {}, dispose: () => {} };

  // --- 1. Parse portrait grid into 8×8 Bayer dither cells -------------------
  const faceCenterC = 0.49433 * PORTRAIT_SOURCE_COLS - PORTRAIT_TRIM.left;
  const faceCenterR = 0.545 * PORTRAIT_SOURCE_ROWS - PORTRAIT_TRIM.top;
  const faceRadiusC = 0.19 * PORTRAIT_SOURCE_COLS;
  const faceRadiusR = 0.21 * PORTRAIT_SOURCE_ROWS;

  const totalCells = PORTRAIT_ROWS * PORTRAIT_COLS;
  const darkGrid = decodePortraitRle(PORTRAIT_DARK_RLE, totalCells);
  const lightGrid = decodePortraitRle(PORTRAIT_LIGHT_RLE, totalCells);

  const cells: DitherCell[] = [];
  for (let r = 0; r < PORTRAIT_ROWS; r++) {
    const rowOffset = r * PORTRAIT_COLS;
    for (let c = 0; c < PORTRAIT_COLS; c++) {
      const idx = rowOffset + c;
      const darkTone = darkGrid[idx];
      if (!darkTone) continue;
      const lightInk = lightGrid[idx] || darkTone;
      const dx = (c + 0.5 - faceCenterC) / faceRadiusC;
      const dy = (r + 0.5 - faceCenterR) / faceRadiusR;
      const inFace = dx * dx + dy * dy <= 1.25;
      const bayer8 = (BAYER8[r & 7][c & 7] + 0.5) / 64;
      const bayer8Alt = (BAYER8[(r + 3) & 7][(c + 5) & 7] + 0.5) / 64;
      cells.push({
        c,
        r,
        darkTone,
        lightInk,
        bayer8,
        bayer8Alt,
        inFace,
        px: 0,
        py: 0,
        sx: 0,
        sy: 0,
        delay: 0,
      });
    }
  }

  // Active square trail tiles keyed by `tc,tr` in portrait-aligned tile coords.
  // Each tile holds a discrete Bayer level in 1..16 that steps down on a
  // quantised beat, plus a deterministic colour index.
  const activeTiles = new Map<number, number>();
  const packTile = (tc: number, tr: number) => ((tr + 512) << 12) | ((tc + 512) & 0xfff);
  const unpackTile = (key: number): [number, number] => [
    (key & 0xfff) - 512,
    (key >> 12) - 512,
  ];

  // --- 2. Layout ------------------------------------------------------------
  let palette: PixelPalette = readPixelPalette();
  let light = isLightTheme();
  let width = 0;
  let height = 0;
  let cellPitch = 3;
  let dotSide = 2;
  let leftX = 0;
  let topY = 0;

  const isCoarsePointer = () =>
    Boolean(window.matchMedia?.("(pointer: coarse)")?.matches);

  function layout() {
    const maxDpr = isCoarsePointer() ? 1.5 : 2;
    const dpr = Math.min(window.devicePixelRatio || 1, maxDpr);
    const rect = canvas.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    if (width === 0 || height === 0) return;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);

    const narrow = width <= 768;
    const headerBottom = options.headerBottom?.() ?? null;
    const footerTop = options.footerTop?.() ?? null;
    const nameBottom = options.nameBottom?.() ?? null;
    const introRight = options.introRight?.() ?? null;
    const eyeLine = narrow ? null : options.eyeLine?.() ?? null;

    if (narrow) {
      const topAnchor = nameBottom ?? headerBottom ?? height * 0.3;
      const minTop = topAnchor + 14;
      const maxBottom = footerTop != null ? footerTop - 14 : height - 16;
      const slotH = Math.max(120, maxBottom - minTop);
      const byHeight = slotH / PORTRAIT_ROWS;
      const byWidth = (width * 0.84) / PORTRAIT_COLS;
      cellPitch = Math.max(1.15, Math.min(byHeight, byWidth));
      dotSide = Math.max(1.15, Math.min(2.3, Math.round(cellPitch * 0.64 * 2) / 2));

      const bustW = PORTRAIT_COLS * cellPitch;
      const bustH = PORTRAIT_ROWS * cellPitch;
      leftX = (width - bustW) * 0.5;
      topY = minTop + Math.max(0, (slotH - bustH) * 0.5);
    } else {
      const minTop = Math.max(24, height * 0.08, headerBottom != null ? headerBottom + 20 : 0);
      const rightPad = Math.max(16, width * 0.035);
      const byWidth = (width * 0.48) / PORTRAIT_COLS;
      const rawByHeight = (height * 0.72) / PORTRAIT_ROWS;
      const candPitch = Math.max(1.4, Math.min(rawByHeight, byWidth));
      const candLeftX = width - PORTRAIT_COLS * candPitch - rightPad;
      const needsFooterClearance =
        footerTop != null &&
        (width <= 1024 || (introRight != null && candLeftX < introRight + 16));
      const maxBottom = needsFooterClearance
        ? Math.max(minTop + 120, footerTop! - 16)
        : height - 16;
      const maxPitchBySpan = (maxBottom - minTop) / PORTRAIT_ROWS;
      const byHeight = needsFooterClearance
        ? maxPitchBySpan
        : Math.min(rawByHeight, maxPitchBySpan);

      cellPitch = Math.max(1.25, Math.min(byHeight, byWidth));
      dotSide = Math.max(1.2, Math.min(2.3, Math.round(cellPitch * 0.64 * 2) / 2));

      const bustW = PORTRAIT_COLS * cellPitch;
      const bustH = PORTRAIT_ROWS * cellPitch;
      leftX = width - bustW - rightPad;

      const targetEyeY = eyeLine != null ? eyeLine : height * 0.36;
      const rawTop = targetEyeY - PORTRAIT_EYE_ROW * cellPitch;
      const maxTop = Math.max(minTop, maxBottom - bustH);
      topY = Math.max(minTop, Math.min(maxTop, rawTop));
    }

    for (const cell of cells) {
      cell.px = leftX + (cell.c + 0.5) * cellPitch;
      cell.py = topY + (cell.r + 0.5) * cellPitch;
    }
  }

  // --- 3. Drawing -----------------------------------------------------------
  let morphT = 1;

  const cellPos = (cell: DitherCell): [number, number, number] => {
    if (morphT >= 1) return [cell.px, cell.py, 1];
    const t = Math.min(1, Math.max(0, (morphT * (MORPH_MS + MORPH_SPREAD_MS) - cell.delay) / MORPH_MS));
    const k = 1 - Math.pow(1 - t, 3);
    return [cell.sx + (cell.px - cell.sx) * k, cell.sy + (cell.py - cell.sy) * k, t];
  };

  function draw() {
    const c2 = ctx!;
    c2.clearRect(0, 0, width, height);

    const { ink, gold, navy, blush } = palette;
    const slateBlush = mixRgb(navy, blush, 0.45);
    const half = dotSide * 0.5;

    // Pass 1: Resting 8×8 Bayer Ordered-Dither Portrait
    for (const cell of cells) {
      const [x, y, appear] = cellPos(cell);
      if (appear <= 0) continue;

      // If this cell's square tile is currently overridden by the active
      // square dither trail at this cell's 4×4 Bayer threshold, Pass 2 draws it
      if (activeTiles.size > 0 && morphT >= 1) {
        const tc = Math.floor(cell.c / TILE_CELLS);
        const tr = Math.floor(cell.r / TILE_CELLS);
        const level = activeTiles.get(packTile(tc, tr)) ?? 0;
        if (level > 0 && BAYER4[cell.r & 3][cell.c & 3] < level) {
          continue;
        }
      }

      let baseOn = false;
      let rgb: RGB = navy;
      let alpha = 0.7;

      if (!light) {
        // Dark mode (#030303 ground): light dots on dark ground
        const t = (cell.darkTone - 1) / 14;
        const density = 0.14 + Math.pow(t, 0.78) * 0.83;
        baseOn = cell.bayer8 < density;
        if (!baseOn) continue;

        if (cell.darkTone <= 4) {
          rgb = navy;
          alpha = 0.44 + t * 0.38;
        } else if (cell.darkTone <= 9) {
          const pairT = (cell.darkTone - 4) / 5;
          if (cell.inFace) {
            rgb = cell.bayer8Alt < pairT ? blush : navy;
            alpha = 0.68 + pairT * 0.14;
          } else {
            rgb = cell.bayer8Alt < pairT * 0.65 ? slateBlush : navy;
            alpha = 0.48 + pairT * 0.16;
          }
        } else if (cell.darkTone <= 13) {
          const pairT = (cell.darkTone - 9) / 4;
          rgb = cell.bayer8Alt < pairT * 0.7 ? gold : blush;
          alpha = 0.82 + pairT * 0.08;
        } else {
          const pairT = (cell.darkTone - 13) / 2;
          rgb = cell.bayer8Alt < pairT * 0.45 ? ink : gold;
          alpha = 0.92;
        }
      } else {
        // Light mode (#F9F9F9 ground): crisp engraved ink + navy Bayer dither.
        // Dark features (hair, brows, eyes, nostrils, lips) get high ink dot
        // density; lit facial planes and the light shirt open up to paper.
        const k = (cell.lightInk - 1) / 14;
        const density = 0.08 + Math.pow(k, 0.95) * 0.88;
        baseOn = cell.bayer8 < density;
        if (!baseOn) continue;

        if (cell.lightInk >= 11) {
          const deepT = (cell.lightInk - 10) / 5;
          rgb = cell.bayer8Alt < 0.45 + deepT * 0.45 ? ink : navy;
          alpha = 0.82 + deepT * 0.12;
        } else if (cell.lightInk >= 6) {
          const midT = (cell.lightInk - 6) / 5;
          rgb = cell.bayer8Alt < midT * 0.45 ? ink : navy;
          alpha = 0.66 + midT * 0.14;
        } else {
          rgb = navy;
          alpha = 0.46 + k * 0.35;
        }
      }

      c2.fillStyle = rgba(rgb, alpha * appear);
      c2.fillRect(x - half, y - half, dotSide, dotSide);
    }

    // Pass 2: Stepped Square Dither Trail
    // Each active tile is a discrete TILE_CELLS × TILE_CELLS square block on
    // the same dither grid. Cells inside the square turn on strictly when
    // BAYER4[r & 3][c & 3] < level (no smooth gradients or circular masks).
    if (activeTiles.size > 0) {
      for (const [key, level] of activeTiles) {
        if (level <= 0) continue;
        const [tc, tr] = unpackTile(key);
        const baseC = tc * TILE_CELLS;
        const baseR = tr * TILE_CELLS;
        const tileInk = tintFor(palette, Math.abs(tc * 31 + tr * 17));
        const stepAlpha = light
          ? Math.ceil(level / 4) * 0.2
          : Math.ceil(level / 4) * 0.22;
        c2.fillStyle = rgba(tileInk, stepAlpha);

        for (let dr = 0; dr < TILE_CELLS; dr++) {
          const r = baseR + dr;
          const py = topY + (r + 0.5) * cellPitch;
          if (py < 0 || py > height) continue;
          const bRow = BAYER4[r & 3];
          for (let dc = 0; dc < TILE_CELLS; dc++) {
            const c = baseC + dc;
            if (bRow[c & 3] >= level) continue;
            const px = leftX + (c + 0.5) * cellPitch;
            if (px < 0 || px > width) continue;
            c2.fillRect(px - half, py - half, dotSide, dotSide);
          }
        }
      }
    }
  }

  // --- 4. Loop: quantised step tick for the square dither trail -------------
  let raf = 0;
  let visible = true;
  let morphing = false;
  let morphStart = 0;
  let lastStepAt = 0;

  const tick = (now: number) => {
    let busy = false;

    if (activeTiles.size > 0) {
      if (!lastStepAt) lastStepAt = now;
      if (now - lastStepAt >= STEP_INTERVAL_MS) {
        const steps = Math.max(1, Math.floor((now - lastStepAt) / STEP_INTERVAL_MS));
        lastStepAt = now;
        for (const [key, level] of activeTiles) {
          const next = level - steps * 2;
          if (next <= 0) activeTiles.delete(key);
          else activeTiles.set(key, next);
        }
      }
      if (activeTiles.size > 0) busy = true;
    } else {
      lastStepAt = 0;
    }

    if (morphing) {
      morphT = Math.min(1, (now - morphStart) / (MORPH_MS + MORPH_SPREAD_MS));
      if (morphT >= 1) morphing = false;
      else busy = true;
    }

    draw();
    raf = busy && visible ? requestAnimationFrame(tick) : 0;
  };

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReducedMotion = () => reducedMotion.matches;

  const wake = () => {
    if (!raf && visible && !isReducedMotion()) raf = requestAnimationFrame(tick);
  };

  // --- 5. Pointer: Snapped Square Tile Trail --------------------------------
  let lastTc: number | null = null;
  let lastTr: number | null = null;
  let lastMoveAt = 0;

  function stampSquareTile(tc: number, tr: number, radiusTiles: number, peakLevel: number) {
    for (let dr = -radiusTiles; dr <= radiusTiles; dr++) {
      for (let dc = -radiusTiles; dc <= radiusTiles; dc++) {
        // Chebyshev (square) distance in tiles: never a circle
        const cheb = Math.max(Math.abs(dc), Math.abs(dr));
        const b = BAYER4[(tr + dr) & 3][(tc + dc) & 3];
        let level = 0;
        if (cheb === 0) {
          level = peakLevel;
        } else if (cheb === 1) {
          level = b < 6 ? peakLevel - 6 : 0;
        }
        if (level <= 0) continue;
        const key = packTile(tc + dc, tr + dr);
        const prev = activeTiles.get(key) ?? 0;
        if (level > prev) activeTiles.set(key, level);
      }
    }
  }

  function paintTileSegment(px: number, py: number) {
    const tc = Math.floor((px - leftX) / (cellPitch * TILE_CELLS));
    const tr = Math.floor((py - topY) / (cellPitch * TILE_CELLS));
    const now = performance.now();

    if (lastTc != null && lastTr != null && now - lastMoveAt < 160) {
      const dx = tc - lastTc;
      const dy = tr - lastTr;
      const steps = Math.min(20, Math.max(1, Math.max(Math.abs(dx), Math.abs(dy))));
      for (let i = 1; i <= steps; i++) {
        const sc = Math.round(lastTc + (dx * i) / steps);
        const sr = Math.round(lastTr + (dy * i) / steps);
        stampSquareTile(sc, sr, 0, 14);
      }
    } else {
      stampSquareTile(tc, tr, 0, 14);
    }

    lastTc = tc;
    lastTr = tr;
    lastMoveAt = now;
    wake();
  }

  const local = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  const onMove = (e: MouseEvent) => {
    if (isReducedMotion()) return;
    const [px, py] = local(e);
    paintTileSegment(px, py);
  };
  const onLeave = () => {
    lastTc = null;
    lastTr = null;
  };
  const onClick = (e: MouseEvent) => {
    if (isReducedMotion()) return;
    const [px, py] = local(e);
    const tc = Math.floor((px - leftX) / (cellPitch * TILE_CELLS));
    const tr = Math.floor((py - topY) / (cellPitch * TILE_CELLS));
    stampSquareTile(tc, tr, 1, 16);
    wake();
  };
  host.addEventListener("mousemove", onMove);
  host.addEventListener("mouseleave", onLeave);
  host.addEventListener("click", onClick);

  // --- 6. Lifecycle ---------------------------------------------------------
  layout();
  draw();

  const startMorph = () => {
    if (isReducedMotion() || isCoarsePointer()) {
      morphT = 1;
      morphing = false;
      draw();
      return;
    }
    const spreadX = PORTRAIT_COLS * cellPitch * 0.45;
    const spreadY = PORTRAIT_ROWS * cellPitch * 0.38;
    for (const cell of cells) {
      cell.sx = cell.px + (Math.random() - 0.5) * spreadX;
      cell.sy = cell.py + (Math.random() - 0.5) * spreadY;
      cell.delay = (cell.r / PORTRAIT_ROWS) * MORPH_SPREAD_MS + Math.random() * 45;
    }
    morphT = 0;
    morphing = true;
    morphStart = performance.now();
    wake();
  };

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      const nextW = Math.round(canvas.getBoundingClientRect().width);
      // Mobile browser chrome show/hide changes viewport height while
      // scrolling; avoid redrawing 20k cells when width has not changed.
      if (isCoarsePointer() && nextW === width) return;
      layout();
      draw();
    }, 120);
  };
  window.addEventListener("resize", onResize);

  const contentTarget = host.querySelector(".hero-content") ?? host;
  const contentObserver =
    typeof ResizeObserver !== "undefined"
      ? new ResizeObserver(() => {
          layout();
          draw();
        })
      : null;
  contentObserver?.observe(contentTarget);

  const recolour = () => {
    palette = readPixelPalette();
    light = isLightTheme();
    draw();
  };
  const themeObserver = new MutationObserver(recolour);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", recolour);

  const onReducedMotion = () => {
    if (isReducedMotion()) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      activeTiles.clear();
      morphing = false;
      morphT = 1;
      lastTc = null;
      lastTr = null;
      draw();
    }
  };
  reducedMotion.addEventListener("change", onReducedMotion);

  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (!visible) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastStepAt = 0;
    } else wake();
  });
  visibility.observe(canvas);

  const dispose = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    host.removeEventListener("mousemove", onMove);
    host.removeEventListener("mouseleave", onLeave);
    host.removeEventListener("click", onClick);
    window.removeEventListener("resize", onResize);
    window.clearTimeout(resizeTimer);
    contentObserver?.disconnect();
    themeObserver.disconnect();
    scheme.removeEventListener("change", recolour);
    reducedMotion.removeEventListener("change", onReducedMotion);
    visibility.disconnect();
  };

  return {
    morph: () => {
      startMorph();
    },
    relayout: () => {
      layout();
      draw();
    },
    dispose,
  };
}
