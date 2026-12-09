// Stepped 4x4 Bayer ordered-dither page transitions and preloader reveal.
// Tiles step through discrete chromatic Bayer densities from the site's five
// theme inks before settling into (or clearing from) the page ground, keeping
// the same square pixel grammar as Hero's portrait trail and Footer's horizon.

import { readPixelPalette, rgba, tintFor, tintFromInks, type InkName, type PixelPalette, type RGB } from "./pixel-palette";

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const BAND = 0.5;

export interface PixelOrigin {
  x: number;
  y: number;
}

export interface PixelTransitionOptions {
  color?: string;
  inks?: readonly InkName[] | null;
  origin?: PixelOrigin | null;
}

export function getBgColor(): string {
  const c = getComputedStyle(document.documentElement)
    .getPropertyValue("--color-bg")
    .trim();
  return c || "#030303";
}

function isLightTheme(): boolean {
  const root = document.documentElement;
  return (
    root.classList.contains("light") ||
    (!root.classList.contains("dark") &&
      window.matchMedia("(prefers-color-scheme: light)").matches)
  );
}

function isCoarsePointer(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches;
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

const activeRaf = new WeakMap<HTMLCanvasElement, number>();

function cancelAnimation(canvas: HTMLCanvasElement) {
  const raf = activeRaf.get(canvas);
  if (raf != null) {
    cancelAnimationFrame(raf);
    activeRaf.delete(canvas);
  }
}

function normalizeOptions(options?: PixelTransitionOptions | string): {
  color: string;
  inks: readonly InkName[] | null;
  origin: PixelOrigin | null;
} {
  if (typeof options === "string") {
    return { color: options, inks: null, origin: null };
  }
  return {
    color: options?.color ?? getBgColor(),
    inks: options?.inks ?? null,
    origin: options?.origin ?? null,
  };
}

interface Grid {
  ctx: CanvasRenderingContext2D;
  w: number;
  h: number;
  dpr: number;
  cols: number;
  rows: number;
  tile: number;
  pitch: number;
  dot: number;
  offset: number;
  delay: Float32Array;
  tileColors: RGB[];
}

function prepareGrid(
  canvas: HTMLCanvasElement,
  palette: PixelPalette,
  inks: readonly InkName[] | null,
  origin: PixelOrigin | null,
): Grid | null {
  const coarse = isCoarsePointer();
  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);

  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.imageSmoothingEnabled = false;

  const tile = coarse ? 24 : 20;
  const pitch = coarse ? 6 : 5;
  const dot = coarse ? 4 : 3;
  const offset = 1;

  const cols = Math.ceil(w / tile);
  const rows = Math.ceil(h / tile);
  const cells = cols * rows;

  const delay = new Float32Array(cells);
  const tileColors = new Array<RGB>(cells);

  let maxDist = 1;
  let oc = 0;
  let or = 0;
  const distFn = (tc: number, tr: number) =>
    0.88 * Math.max(Math.abs(tc - oc), Math.abs(tr - or)) +
    0.12 * Math.hypot(tc - oc, tr - or);

  if (origin) {
    oc = origin.x / tile;
    or = origin.y / tile;
    maxDist = Math.max(
      1,
      distFn(0, 0),
      distFn(cols - 1, 0),
      distFn(0, rows - 1),
      distFn(cols - 1, rows - 1),
    );
  }

  let minDelay = Infinity;
  let maxDelay = -Infinity;

  for (let tr = 0; tr < rows; tr++) {
    const rowOff = tr * cols;
    for (let tc = 0; tc < cols; tc++) {
      const idx = rowOff + tc;
      const hash = Math.abs(tc * 31 + tr * 17);
      tileColors[idx] = inks ? tintFromInks(palette, inks, hash) : tintFor(palette, hash);

      const base = origin
        ? distFn(tc, tr) / maxDist
        : (tc / Math.max(1, cols - 1)) * 0.65 + (tr / Math.max(1, rows - 1)) * 0.35;

      const grain =
        (BAYER4[tr & 3][tc & 3] / 16) * 0.14 +
        (((tc * 73 + tr * 137) & 31) / 31) * 0.04;

      const raw = base + grain;
      delay[idx] = raw;
      if (raw < minDelay) minDelay = raw;
      if (raw > maxDelay) maxDelay = raw;
    }
  }

  const span = Math.max(1e-4, maxDelay - minDelay);
  for (let i = 0; i < cells; i++) {
    delay[i] = (delay[i] - minDelay) / span;
  }

  return { ctx, w, h, dpr, cols, rows, tile, pitch, dot, offset, delay, tileColors };
}

function buildSprites(
  grid: Grid,
  color: string,
  light: boolean,
): Map<string, HTMLCanvasElement> {
  const sprites = new Map<string, HTMLCanvasElement>();
  const { dpr, tile, pitch, dot, offset, tileColors } = grid;
  const pxSize = Math.ceil(tile * dpr);

  const thresholds = [4, 8, 12, 10] as const;
  const alphas = light
    ? [0.56, 0.74, 0.88, 0.82]
    : [0.64, 0.80, 0.92, 0.88];

  for (const rgb of tileColors) {
    const baseKey = `${rgb[0]},${rgb[1]},${rgb[2]}`;
    if (sprites.has(`${baseKey}|1`)) continue;

    for (let level = 1; level <= 4; level++) {
      const off = document.createElement("canvas");
      off.width = pxSize;
      off.height = pxSize;
      const sctx = off.getContext("2d");
      if (!sctx) continue;
      sctx.setTransform(dpr, 0, 0, dpr, 0, 0);

      if (level === 4) {
        sctx.fillStyle = color;
        sctx.fillRect(0, 0, tile, tile);
      }

      const thresh = thresholds[level - 1];
      sctx.fillStyle = rgba(rgb, alphas[level - 1]);
      for (let r = 0; r < 4; r++) {
        const bRow = BAYER4[r];
        for (let c = 0; c < 4; c++) {
          if (bRow[c] < thresh) {
            sctx.fillRect(offset + c * pitch, offset + r * pitch, dot, dot);
          }
        }
      }

      sprites.set(`${baseKey}|${level}`, off);
    }
  }

  return sprites;
}

function runWave(
  canvas: HTMLCanvasElement,
  mode: "cover" | "uncover",
  duration: number,
  options?: PixelTransitionOptions | string,
): Promise<void> {
  cancelAnimation(canvas);

  if (prefersReducedMotion()) {
    clearCanvas(canvas);
    return Promise.resolve();
  }

  const { color, inks, origin } = normalizeOptions(options);
  const palette = readPixelPalette();
  const light = isLightTheme();
  const grid = prepareGrid(canvas, palette, inks, origin);
  if (!grid) return Promise.resolve();

  const { ctx, w, h, cols, tile, delay, tileColors } = grid;
  const total = delay.length;
  const sprites = buildSprites(grid, color, light);
  const prevState = new Uint8Array(total);

  if (mode === "uncover") {
    // Synchronously cover before scheduling frames so callers hiding an
    // underlying curtain right after calling pixelUncover never flash.
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, w, h);
    prevState.fill(5);
  }

  return new Promise((resolve) => {
    const start = performance.now();

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / Math.max(1, duration));
      const head = t * (1 + BAND);

      for (let i = 0; i < total; i++) {
        const local = Math.max(0, Math.min(1, (head - delay[i]) / BAND));
        const next =
          mode === "cover"
            ? Math.min(5, Math.floor(local * 5.999))
            : Math.max(0, 5 - Math.floor(local * 5.999));

        if (next === prevState[i]) continue;
        prevState[i] = next;

        const x = (i % cols) * tile;
        const y = Math.floor(i / cols) * tile;

        if (next === 0) {
          ctx.clearRect(x, y, tile, tile);
        } else if (next === 5) {
          ctx.fillStyle = color;
          ctx.fillRect(x, y, tile, tile);
        } else {
          if (next < 4) ctx.clearRect(x, y, tile, tile);
          const rgb = tileColors[i];
          const sprite = sprites.get(`${rgb[0]},${rgb[1]},${rgb[2]}|${next}`);
          if (sprite) ctx.drawImage(sprite, x, y, tile, tile);
        }
      }

      if (t < 1) {
        activeRaf.set(canvas, requestAnimationFrame(tick));
      } else {
        activeRaf.delete(canvas);
        if (mode === "cover") {
          ctx.fillStyle = color;
          ctx.fillRect(0, 0, w, h);
        } else {
          ctx.clearRect(0, 0, w, h);
        }
        resolve();
      }
    };

    activeRaf.set(canvas, requestAnimationFrame(tick));
  });
}

export function paintSolid(canvas: HTMLCanvasElement, color = getBgColor()): void {
  cancelAnimation(canvas);
  if (prefersReducedMotion()) {
    clearCanvas(canvas);
    return;
  }
  const coarse = isCoarsePointer();
  const dpr = Math.min(window.devicePixelRatio || 1, coarse ? 1.5 : 2);
  const w = Math.max(1, window.innerWidth);
  const h = Math.max(1, window.innerHeight);
  canvas.width = Math.max(1, Math.floor(w * dpr));
  canvas.height = Math.max(1, Math.floor(h * dpr));
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, w, h);
}

export function pixelCover(
  canvas: HTMLCanvasElement,
  duration = 210,
  options?: PixelTransitionOptions | string,
): Promise<void> {
  return runWave(canvas, "cover", duration, options);
}

export function pixelUncover(
  canvas: HTMLCanvasElement,
  duration = 580,
  options?: PixelTransitionOptions | string,
): Promise<void> {
  return runWave(canvas, "uncover", duration, options);
}

export function clearCanvas(canvas: HTMLCanvasElement) {
  cancelAnimation(canvas);
  const ctx = canvas.getContext("2d");
  if (ctx) {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  }
}
