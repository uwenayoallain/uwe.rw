// Conway's Game of Life on the About page, rendered in the exact same
// stepped 4×4 Bayer dither square language and scale as the Hero pointer trail.
//
// Each automaton cell on the 12px grid is a 4×4 matrix of crisp 2px dither
// dots (`DOT_PITCH = 3`, `DOT_SIDE = 2`). Living cells hold a high Bayer
// level (14..16); when a cell dies, its level steps down on a quantised beat
// (14 → 10 → 6 → 2 → 0) through `BAYER4[dr][dc] < level`, so gliders,
// oscillators, and the narrow cursor trail dissolve through checkerboard
// dither stages with zero rounded rects or smooth alpha blurs.

import { readPixelPalette, rgba, tintFor, type PixelPalette } from "./pixel-palette";

const DOT_PITCH = 3; // px per dither dot
const DOT_SIDE = 2; // px drawn square size
const TILE_DOTS = 4; // 4×4 dither dots per Game of Life cell (12px × 12px)
const CELL_SIZE = DOT_PITCH * TILE_DOTS; // 12px per automaton cell
const LIFE_TICK_MS = 130; // Conway generation step interval
const TRAIL_STEP_MS = 45; // quantised Bayer decay step interval

const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

function isLightTheme() {
  const root = document.documentElement;
  return (
    root.classList.contains("light") ||
    (!root.classList.contains("dark") && window.matchMedia("(prefers-color-scheme: light)").matches)
  );
}

export class GameOfLife {
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  cellSize = CELL_SIZE;
  cols = 0;
  rows = 0;
  grid!: Uint8Array;
  nextGrid!: Uint8Array;
  toneGrid!: Uint8Array;
  nextToneGrid!: Uint8Array;
  // Discrete Bayer level 0..16 for each automaton cell
  levelGrid!: Uint8Array;
  palette: PixelPalette;
  light = false;
  lastLifeTick = 0;
  lastTrailStep = 0;
  rafId = 0;
  isLooping = false;
  lastMouseCell: { x: number; y: number } | null = null;
  lastMoveAt = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true }) as CanvasRenderingContext2D;
    this.palette = readPixelPalette();
    this.light = isLightTheme();
    this.resize();
  }

  refreshPalette() {
    this.palette = readPixelPalette();
    this.light = isLightTheme();
  }

  resize(force = false) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    if (
      force ||
      !this.grid ||
      this.canvas.width !== Math.floor(width * dpr) ||
      this.canvas.height !== Math.floor(height * dpr)
    ) {
      this.canvas.width = Math.floor(width * dpr);
      this.canvas.height = Math.floor(height * dpr);
      this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      this.cols = Math.max(1, Math.ceil(width / this.cellSize));
      this.rows = Math.max(1, Math.ceil(height / this.cellSize));
      const total = this.cols * this.rows;
      this.grid = new Uint8Array(total);
      this.nextGrid = new Uint8Array(total);
      this.toneGrid = new Uint8Array(total);
      this.nextToneGrid = new Uint8Array(total);
      this.levelGrid = new Uint8Array(total);
      this.seedUWE();
    }
  }

  clearGrid() {
    this.grid?.fill(0);
    this.toneGrid?.fill(0);
    this.levelGrid?.fill(0);
  }

  /** The letters U W E, as the opening pattern in the upper band of the canvas. */
  seedUWE() {
    this.clearGrid();
    const midX = Math.floor(this.cols / 2);
    const midY = Math.max(4, Math.floor(this.rows * 0.14));
    const u = [
      [-5, -2], [-5, -1], [-5, 0], [-5, 1], [-5, 2],
      [-4, 2], [-3, 2], [-2, 2],
      [-2, 1], [-2, 0], [-2, -1], [-2, -2],
    ];
    const w = [
      [0, -2], [0, -1], [0, 0], [0, 1],
      [1, 2], [2, 0], [2, 1], [3, 2],
      [4, -2], [4, -1], [4, 0], [4, 1],
    ];
    const e = [
      [6, -2], [6, -1], [6, 0], [6, 1], [6, 2],
      [7, -2], [8, -2], [9, -2],
      [7, 0], [8, 0],
      [7, 2], [8, 2], [9, 2],
    ];
    for (const [dx, dy] of [...u, ...w, ...e]) {
      this.lightCell(midX + dx, midY + dy, 14);
    }
  }

  private lightCell(x: number, y: number, level = 14) {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return;
    const idx = y * this.cols + x;
    this.grid[idx] = 1;
    this.toneGrid[idx] = (x * 31 + y * 17) & 0xff;
    if (level > this.levelGrid[idx]) this.levelGrid[idx] = level;
  }

  countNeighbors(x: number, y: number) {
    let count = 0;
    for (let i = -1; i <= 1; i++) {
      for (let j = -1; j <= 1; j++) {
        if (i === 0 && j === 0) continue;
        const nx = (x + j + this.cols) % this.cols;
        const ny = (y + i + this.rows) % this.rows;
        count += this.grid[ny * this.cols + nx];
      }
    }
    return count;
  }

  stepGeneration() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const idx = y * this.cols + x;
        const neighbors = this.countNeighbors(x, y);
        if (this.grid[idx] === 1) {
          if (neighbors === 2 || neighbors === 3) {
            this.nextGrid[idx] = 1;
            this.nextToneGrid[idx] = this.toneGrid[idx];
          } else {
            this.nextGrid[idx] = 0;
            this.nextToneGrid[idx] = this.toneGrid[idx];
          }
        } else if (neighbors === 3) {
          this.nextGrid[idx] = 1;
          this.nextToneGrid[idx] = (x * 31 + y * 17) & 0xff;
        } else {
          this.nextGrid[idx] = 0;
          this.nextToneGrid[idx] = this.toneGrid[idx];
        }
      }
    }
    [this.grid, this.nextGrid] = [this.nextGrid, this.grid];
    [this.toneGrid, this.nextToneGrid] = [this.nextToneGrid, this.toneGrid];
  }

  stepTrails(steps = 1) {
    const drop = steps * 2;
    for (let i = 0; i < this.grid.length; i++) {
      if (this.grid[i] === 1) {
        this.levelGrid[i] = Math.min(14, Math.max(10, this.levelGrid[i] + 4));
      } else if (this.levelGrid[i] > 0) {
        this.levelGrid[i] = Math.max(0, this.levelGrid[i] - drop);
      }
    }
  }

  draw() {
    const ctx = this.ctx;
    const width = this.canvas.clientWidth;
    const height = this.canvas.clientHeight;
    ctx.clearRect(0, 0, width, height);

    const half = DOT_SIDE * 0.5;
    const baseScale = this.light ? 0.2 : 0.22;

    for (let cy = 0; cy < this.rows; cy++) {
      const baseY = cy * this.cellSize;
      for (let cx = 0; cx < this.cols; cx++) {
        const idx = cy * this.cols + cx;
        const level = this.levelGrid[idx];
        if (level === 0) continue;

        const baseX = cx * this.cellSize;
        const ink = tintFor(this.palette, this.toneGrid[idx] || (cx * 31 + cy * 17));
        // Quantised 4-step alpha matching the Hero square dither trail
        const alpha = Math.ceil(level / 4) * baseScale;
        ctx.fillStyle = rgba(ink, alpha);

        for (let dr = 0; dr < TILE_DOTS; dr++) {
          const bRow = BAYER4[dr];
          const py = baseY + (dr + 0.5) * DOT_PITCH;
          for (let dc = 0; dc < TILE_DOTS; dc++) {
            if (bRow[dc] >= level) continue;
            const px = baseX + (dc + 0.5) * DOT_PITCH;
            ctx.fillRect(px - half, py - half, DOT_SIDE, DOT_SIDE);
          }
        }
      }
    }
  }

  loop(timestamp: number) {
    if (!this.isLooping) return;
    if (!this.lastLifeTick) this.lastLifeTick = timestamp;
    if (!this.lastTrailStep) this.lastTrailStep = timestamp;

    const lifeElapsed = timestamp - this.lastLifeTick;
    if (lifeElapsed >= LIFE_TICK_MS) {
      this.stepGeneration();
      this.lastLifeTick = timestamp - (lifeElapsed % LIFE_TICK_MS);
    }

    const trailElapsed = timestamp - this.lastTrailStep;
    if (trailElapsed >= TRAIL_STEP_MS) {
      const steps = Math.max(1, Math.floor(trailElapsed / TRAIL_STEP_MS));
      this.stepTrails(steps);
      this.lastTrailStep = timestamp;
      this.draw();
    }

    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  start() {
    if (
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
    ) {
      this.draw();
      return;
    }
    if (this.isLooping) return;
    this.isLooping = true;
    this.lastLifeTick = 0;
    this.lastTrailStep = 0;
    this.draw();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    this.isLooping = false;
    cancelAnimationFrame(this.rafId);
  }

  private stampTileAt(cx: number, cy: number) {
    // Light the single tile under the pointer (12px square) plus 1–2
    // Bayer-selected orthogonal neighbours so Conway's rules can evolve
    // without ballooning the trail diameter.
    this.lightCell(cx, cy, 14);
    const b = BAYER4[cy & 3][cx & 3];
    if (b < 8) {
      this.lightCell(cx + (b & 1 ? 1 : -1), cy, 10);
    } else {
      this.lightCell(cx, cy + (b & 1 ? 1 : -1), 10);
    }
  }

  spawnTrail(mx: number, my: number) {
    const now = performance.now();
    if (this.lastMouseCell && now - this.lastMoveAt < 160) {
      const dx = mx - this.lastMouseCell.x;
      const dy = my - this.lastMouseCell.y;
      if (dx === 0 && dy === 0) return;
      const steps = Math.min(20, Math.max(1, Math.max(Math.abs(dx), Math.abs(dy))));
      for (let i = 1; i <= steps; i++) {
        const sx = Math.round(this.lastMouseCell.x + (dx * i) / steps);
        const sy = Math.round(this.lastMouseCell.y + (dy * i) / steps);
        this.stampTileAt(sx, sy);
      }
    } else {
      this.stampTileAt(mx, my);
    }
    this.lastMouseCell = { x: mx, y: my };
    this.lastMoveAt = now;
  }

  spawnBurst(cx: number, cy: number) {
    // Tight 3×3 square tile burst (~36px), matching the Hero click burst
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        const cheb = Math.max(Math.abs(dx), Math.abs(dy));
        const b = BAYER4[(cy + dy) & 3][(cx + dx) & 3];
        if (cheb === 0 || b < 10) {
          this.lightCell(cx + dx, cy + dy, cheb === 0 ? 16 : 12);
        }
      }
    }
  }
}

/**
 * Run the automaton on `canvas`, seeded by pointer movement over `host`.
 * The canvas drifts a little with the pointer on fine pointers. Returns a
 * dispose function.
 */
export function mountGameOfLife(canvas: HTMLCanvasElement, host: HTMLElement): () => void {
  const game = new GameOfLife(canvas);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const isReducedMotion = () => reducedMotion.matches;

  if (isReducedMotion()) {
    game.draw();
  } else {
    game.start();
  }

  // Pause while the canvas is fully off-screen; resume when it comes back
  let visible = true;
  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && !isReducedMotion()) game.start();
    else game.stop();
  });
  visibility.observe(canvas);

  const cellAt = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [
      Math.floor((e.clientX - rect.left) / game.cellSize),
      Math.floor((e.clientY - rect.top) / game.cellSize),
    ];
  };
  const onMove = (e: MouseEvent) => {
    if (isReducedMotion()) return;
    const [mx, my] = cellAt(e);
    game.spawnTrail(mx, my);
  };
  const onClick = (e: MouseEvent) => {
    if (isReducedMotion()) return;
    const [cx, cy] = cellAt(e);
    game.spawnBurst(cx, cy);
  };
  const onLeave = () => {
    game.lastMouseCell = null;
  };
  host.addEventListener("mousemove", onMove);
  host.addEventListener("click", onClick);
  host.addEventListener("mouseleave", onLeave);

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      game.resize();
      if (isReducedMotion()) game.draw();
    }, 150);
  };
  window.addEventListener("resize", onResize);

  const recolour = () => {
    game.refreshPalette();
    game.draw();
  };
  const themeObserver = new MutationObserver(recolour);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", recolour);

  const onReducedMotion = () => {
    if (isReducedMotion()) {
      game.stop();
      game.seedUWE();
      game.draw();
    } else if (visible) {
      game.start();
    }
  };
  reducedMotion.addEventListener("change", onReducedMotion);

  return () => {
    game.stop();
    visibility.disconnect();
    host.removeEventListener("mousemove", onMove);
    host.removeEventListener("click", onClick);
    host.removeEventListener("mouseleave", onLeave);
    window.removeEventListener("resize", onResize);
    themeObserver.disconnect();
    scheme.removeEventListener("change", recolour);
    reducedMotion.removeEventListener("change", onReducedMotion);
    window.clearTimeout(resizeTimer);
  };
}
