// Shared pixel-dissolve animation for the preloader exit and page
// transitions. Blocks appear/clear in ordered-dither (Bayer) sequence with a
// touch of jitter: the same visual language as the footer's pixel hills.
//
// Full-page wipes run in the page colour only by default, so route
// transitions read as quick, quiet cuts rather than noisy mosaics.

import { readPixelPalette, rgba, tintFor, tintFromInks, type InkName, type PixelPalette } from "./pixel-palette";

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const CELL = 28;
// Share of the run during which a cell sits tinted before it settles
const FRONT_LAG = 0.16;
const TINT_ALPHA = 0.28;

export function getBgColor(): string {
  const c = getComputedStyle(document.documentElement)
    .getPropertyValue("--color-bg")
    .trim();
  return c || "#030303";
}

interface Grid {
  ctx: CanvasRenderingContext2D;
  cols: number;
  rows: number;
  order: number[];
  cell: number;
}

function prepareGridFor(
  canvas: HTMLCanvasElement,
  w: number,
  h: number,
  cell: number,
): Grid | null {
  // Flat 28px squares do not benefit from 2x/3x backing stores on mobile.
  canvas.width = Math.max(1, Math.floor(w));
  canvas.height = Math.max(1, Math.floor(h));
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;

  const cols = Math.ceil(w / cell);
  const rows = Math.ceil(h / cell);
  const cells = cols * rows;

  const order: number[] = new Array(cells);
  for (let i = 0; i < cells; i++) order[i] = i;
  const keys = new Float32Array(cells);
  for (let y = 0; y < rows; y++) {
    for (let x = 0; x < cols; x++) {
      keys[y * cols + x] = BAYER[y % 4][x % 4] / 16 + Math.random() * 0.12;
    }
  }
  order.sort((a, b) => keys[a] - keys[b]);

  return { ctx, cols, rows, order, cell };
}

function prepareGrid(canvas: HTMLCanvasElement): Grid | null {
  return prepareGridFor(canvas, window.innerWidth, window.innerHeight, CELL);
}

function animateCells(
  grid: Grid,
  duration: number,
  drawCell: (ctx: CanvasRenderingContext2D, x: number, y: number) => void,
  tintCell: ((ctx: CanvasRenderingContext2D, x: number, y: number, idx: number) => void) | null,
): Promise<void> {
  return new Promise((resolve) => {
    const { ctx, cols, order, cell } = grid;
    const total = order.length;
    let front = 0;
    let done = 0;
    const start = performance.now();

    const at = (i: number) => {
      const idx = order[i];
      return [(idx % cols) * cell, Math.floor(idx / cols) * cell, idx] as const;
    };

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const lag = tintCell ? FRONT_LAG : 0;
      const frontTarget = Math.floor(Math.min(1, t / (1 - lag)) * total);
      const doneTarget = Math.floor(Math.max(0, (t - lag) / (1 - lag)) * total);
      while (front < frontTarget) {
        const [x, y, idx] = at(front++);
        if (tintCell) tintCell(ctx, x, y, idx);
      }
      while (done < doneTarget) {
        const [x, y] = at(done++);
        drawCell(ctx, x, y);
      }
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        resolve();
      }
    };
    requestAnimationFrame(tick);
  });
}

function prefersReducedMotion(): boolean {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** Strike a cell: clear it, then lay a translucent ink over whatever shows. */
function makeTint(palette: PixelPalette, size: number, inks?: readonly InkName[]) {
  const pick = inks ? (i: number) => tintFromInks(palette, inks, i) : (i: number) => tintFor(palette, i);
  return (ctx: CanvasRenderingContext2D, x: number, y: number, idx: number) => {
    ctx.clearRect(x, y, size + 0.5, size + 0.5);
    ctx.fillStyle = rgba(pick(idx), TINT_ALPHA);
    ctx.fillRect(x, y, size + 0.5, size + 0.5);
  };
}

/**
 * Fill the canvas block-by-block until fully covered. No front by default:
 * pass `inks` to strike cells in colour first.
 */
export function pixelCover(
  canvas: HTMLCanvasElement,
  duration = 160,
  color = getBgColor(),
  inks: readonly InkName[] | null = null,
): Promise<void> {
  if (prefersReducedMotion()) {
    clearCanvas(canvas);
    return Promise.resolve();
  }
  const grid = prepareGrid(canvas);
  if (!grid) return Promise.resolve();
  return animateCells(
    grid,
    duration,
    (ctx, x, y) => {
      ctx.fillStyle = color;
      ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
    },
    inks ? makeTint(readPixelPalette(), CELL, inks) : null,
  );
}

/**
 * Start fully covered, then clear block-by-block to reveal the page. No
 * front by default: pass `inks` to strike cells in colour first.
 */
export function pixelUncover(
  canvas: HTMLCanvasElement,
  duration = 240,
  color = getBgColor(),
  inks: readonly InkName[] | null = null,
): Promise<void> {
  if (prefersReducedMotion()) {
    clearCanvas(canvas);
    return Promise.resolve();
  }
  const grid = prepareGrid(canvas);
  if (!grid) return Promise.resolve();
  grid.ctx.fillStyle = color;
  grid.ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  return animateCells(
    grid,
    duration,
    (ctx, x, y) => {
      ctx.clearRect(x, y, CELL + 0.5, CELL + 0.5);
    },
    inks ? makeTint(readPixelPalette(), CELL, inks) : null,
  );
}

export function clearCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}
