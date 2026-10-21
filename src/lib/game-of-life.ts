// Conway's Game of Life on a canvas, seeded by the visitor's cursor, drawn
// in the pixel palette. It began life as the hero's ground and now runs
// behind the about page. mountGameOfLife() wires the whole thing up —
// pointer seeding, clicks, visibility, resize, motion and theme — and
// returns a dispose function.

import gsap from "gsap";
import { readPixelPalette } from "./pixel-palette";

// 0 navy, 1 gold, 2 blush — indexes into GameOfLife.initColorCaches()
function pickCellTone(): 0 | 1 | 2 {
  const r = Math.random();
  return r < 0.46 ? 0 : r < 0.86 ? 1 : 2;
}

const TONE_COUNT = 3;
const BUCKET_COUNT = TONE_COUNT * 101;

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
  cellSize = 16;
  cols = 0;
  rows = 0;
  grid!: Uint8Array;
  nextGrid!: Uint8Array;
  colorGrid!: Uint8Array;
  nextColorGrid!: Uint8Array;
  ageGrid!: Uint16Array;
  trailGrid!: Float32Array;
  tickRate = 120;
  lastTick = 0;
  rafId = 0;
  isLooping = false;
  lastMouseCell = { x: -1, y: -1 };
  decayRate = 0.04;
  buckets!: number[][];
  colorCache!: string[][];
  glowCache!: string[][];
  lastFrameTime = 0;

  constructor(canvas: HTMLCanvasElement) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d", { alpha: true }) as CanvasRenderingContext2D;
    this.buckets = [];
    for (let i = 0; i < BUCKET_COUNT; i++) this.buckets.push([]);
    this.initColorCaches();
    this.resize();
  }

  // Cell inks come from the shared pixel palette, so the automaton follows
  // the theme like every other pixel element. Re-run on a theme change.
  initColorCaches() {
    this.colorCache = [];
    this.glowCache = [];
    const palette = readPixelPalette();
    // Navy carries the field, gold is the accent, blush the rare warm cell
    const colors = [palette.navy, palette.gold, palette.blush];
    for (let type = 0; type < TONE_COUNT; type++) {
      const [r, g, b] = colors[type];
      const typeColors: string[] = [];
      const typeGlows: string[] = [];
      for (let opacityPercent = 0; opacityPercent <= 100; opacityPercent++) {
        const opacity = opacityPercent / 100;
        typeColors.push(`rgba(${r}, ${g}, ${b}, ${opacity})`);
        typeGlows.push(`rgba(${r}, ${g}, ${b}, ${opacity * 0.2})`);
      }
      this.colorCache.push(typeColors);
      this.glowCache.push(typeGlows);
    }
  }

  resize(force = false) {
    const dpr = window.devicePixelRatio || 1;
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
      this.ctx.restore();
      this.ctx.save();
      this.ctx.scale(dpr, dpr);
      this.cols = Math.ceil(width / this.cellSize);
      this.rows = Math.ceil(height / this.cellSize);
      this.grid = new Uint8Array(this.cols * this.rows);
      this.nextGrid = new Uint8Array(this.cols * this.rows);
      this.colorGrid = new Uint8Array(this.cols * this.rows);
      this.nextColorGrid = new Uint8Array(this.cols * this.rows);
      this.ageGrid = new Uint16Array(this.cols * this.rows);
      this.trailGrid = new Float32Array(this.cols * this.rows);
      this.seedUWE();
    }
  }

  clearGrid() {
    this.grid?.fill(0);
    this.colorGrid?.fill(0);
    this.ageGrid?.fill(0);
    this.trailGrid?.fill(0);
  }

  /** The letters U W E, as the opening pattern. */
  seedUWE() {
    this.clearGrid();
    const midX = Math.floor(this.cols / 2);
    const midY = Math.floor(this.rows / 2);
    const u = [[-5, -2], [-5, -1], [-5, 0], [-5, 1], [-5, 2], [-4, 2], [-3, 2], [-2, 2], [-2, 1], [-2, 0], [-2, -1], [-2, -2]];
    const w = [[0, -2], [0, -1], [0, 0], [0, 1], [1, 2], [2, 0], [2, 1], [3, 2], [4, -2], [4, -1], [4, 0], [4, 1]];
    const e = [[6, -2], [6, -1], [6, 0], [6, 1], [6, 2], [7, -2], [8, -2], [9, -2], [7, 0], [8, 0], [7, 2], [8, 2], [9, 2]];
    for (const [dx, dy] of [...u, ...w, ...e]) this.light(midX + dx, midY + dy);
  }

  private light(x: number, y: number) {
    if (x < 0 || x >= this.cols || y < 0 || y >= this.rows) return;
    const idx = y * this.cols + x;
    this.grid[idx] = 1;
    this.colorGrid[idx] = pickCellTone();
    this.ageGrid[idx] = 1;
    this.trailGrid[idx] = 1.0;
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

  step() {
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const idx = y * this.cols + x;
        const neighbors = this.countNeighbors(x, y);
        if (this.grid[idx] === 1) {
          if (neighbors === 2 || neighbors === 3) {
            this.nextGrid[idx] = 1;
            this.nextColorGrid[idx] = this.colorGrid[idx];
            this.ageGrid[idx] = Math.min(100, this.ageGrid[idx] + 1);
          } else {
            this.nextGrid[idx] = 0;
          }
        } else if (neighbors === 3) {
          this.nextGrid[idx] = 1;
          this.nextColorGrid[idx] = Math.random() < 0.5 ? 0 : 1;
          this.ageGrid[idx] = 1;
        } else {
          this.nextGrid[idx] = 0;
        }
      }
    }
    [this.grid, this.nextGrid] = [this.nextGrid, this.grid];
    [this.colorGrid, this.nextColorGrid] = [this.nextColorGrid, this.colorGrid];
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.canvas.clientWidth, this.canvas.clientHeight);
    // Kept low: the automaton is ground under the page, not a layer on it
    const baseOpacity = isLightTheme() ? 0.45 : 0.6;

    for (let i = 0; i < BUCKET_COUNT; i++) this.buckets[i].length = 0;
    for (let y = 0; y < this.rows; y++) {
      for (let x = 0; x < this.cols; x++) {
        const idx = y * this.cols + x;
        const trail = this.trailGrid[idx];
        if (trail <= 0) continue;
        const colorType = this.colorGrid[idx] || 0;
        const opacityIndex = Math.min(100, Math.max(0, Math.round(trail * baseOpacity * 100)));
        if (opacityIndex > 0) this.buckets[colorType * 101 + opacityIndex].push(x, y);
      }
    }

    const size = this.cellSize;
    const hasRoundRect = typeof ctx.roundRect === "function";
    for (let key = 0; key < BUCKET_COUNT; key++) {
      const coords = this.buckets[key];
      if (coords.length === 0) continue;
      const colorType = Math.floor(key / 101);
      const opacityIndex = key % 101;

      ctx.fillStyle = this.glowCache[colorType][opacityIndex];
      ctx.beginPath();
      for (let i = 0; i < coords.length; i += 2) {
        const cx = coords[i] * size;
        const cy = coords[i + 1] * size;
        if (hasRoundRect) ctx.roundRect(cx, cy, size, size, size * 0.25);
        else ctx.rect(cx, cy, size, size);
      }
      ctx.fill();

      ctx.fillStyle = this.colorCache[colorType][opacityIndex];
      ctx.beginPath();
      const sz = size - 3;
      for (let i = 0; i < coords.length; i += 2) {
        const cx = coords[i] * size + 1.5;
        const cy = coords[i + 1] * size + 1.5;
        if (hasRoundRect) ctx.roundRect(cx, cy, sz, sz, sz * 0.25);
        else ctx.rect(cx, cy, sz, sz);
      }
      ctx.fill();
    }
  }

  updateTrails(deltaTime = 16.67) {
    const scaledDecay = this.decayRate * (deltaTime / 16.67);
    for (let i = 0; i < this.grid.length; i++) {
      this.trailGrid[i] =
        this.grid[i] === 1 ? Math.min(1, this.trailGrid[i] + 0.15) : Math.max(0, this.trailGrid[i] - scaledDecay);
    }
  }

  loop(timestamp: number) {
    if (!this.isLooping) return;
    if (!this.lastTick) this.lastTick = timestamp;
    const elapsed = timestamp - this.lastTick;
    if (elapsed >= this.tickRate) {
      this.step();
      this.lastTick = timestamp - (elapsed % this.tickRate);
    }
    const deltaTime = this.lastFrameTime ? timestamp - this.lastFrameTime : 16.67;
    this.lastFrameTime = timestamp;
    this.updateTrails(deltaTime);
    this.draw();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  start() {
    if (this.isLooping) return;
    this.isLooping = true;
    this.lastTick = 0;
    this.lastFrameTime = 0;
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  stop() {
    this.isLooping = false;
    cancelAnimationFrame(this.rafId);
  }

  spawnCluster(mx: number, my: number) {
    if (mx === this.lastMouseCell.x && my === this.lastMouseCell.y) return;
    this.lastMouseCell = { x: mx, y: my };
    for (let dy = -1; dy <= 1; dy++) {
      for (let dx = -1; dx <= 1; dx++) {
        if (Math.random() < 0.45) this.light(mx + dx, my + dy);
      }
    }
  }

  spawnBurst(cx: number, cy: number) {
    const R = 5;
    for (let dy = -R; dy <= R; dy++) {
      for (let dx = -R; dx <= R; dx++) {
        if (dx * dx + dy * dy <= R * R && Math.random() < 0.65) this.light(cx + dx, cy + dy);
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
  const reduced = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const touch = () => window.matchMedia("(pointer: coarse)").matches;

  if (!reduced()) game.start();
  else {
    game.updateTrails();
    game.draw();
  }

  // Pause while the canvas is fully off-screen; resume when it comes back
  let visible = true;
  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (visible && !reduced()) game.start();
    else game.stop();
  });
  visibility.observe(canvas);

  const xTo = gsap.quickTo(canvas, "x", { duration: 1.0, ease: "power2.out" });
  const yTo = gsap.quickTo(canvas, "y", { duration: 1.0, ease: "power2.out" });

  const cellAt = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [Math.floor((e.clientX - rect.left) / game.cellSize), Math.floor((e.clientY - rect.top) / game.cellSize)];
  };
  const onMove = (e: MouseEvent) => {
    const [mx, my] = cellAt(e);
    game.spawnCluster(mx, my);
    if (reduced()) {
      game.updateTrails();
      game.draw();
    } else if (!touch()) {
      xTo((e.clientX / window.innerWidth - 0.5) * 20);
      yTo((e.clientY / window.innerHeight - 0.5) * 20);
    }
  };
  const onClick = (e: MouseEvent) => {
    const [cx, cy] = cellAt(e);
    game.spawnBurst(cx, cy);
    if (reduced()) {
      game.updateTrails();
      game.draw();
    }
  };
  const onLeave = () => {
    game.lastMouseCell = { x: -1, y: -1 };
    if (!touch() && !reduced()) {
      xTo(0);
      yTo(0);
    }
  };
  host.addEventListener("mousemove", onMove);
  host.addEventListener("click", onClick);
  host.addEventListener("mouseleave", onLeave);

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      game.resize();
      if (reduced()) {
        game.updateTrails();
        game.draw();
      }
    }, 150);
  };
  window.addEventListener("resize", onResize);

  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const onMotion = (e: MediaQueryListEvent) => {
    if (e.matches) {
      game.stop();
      game.draw();
    } else if (visible) game.start();
  };
  motion.addEventListener("change", onMotion);

  const recolour = () => {
    game.initColorCaches();
    game.draw();
  };
  const themeObserver = new MutationObserver(recolour);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", recolour);

  return () => {
    game.stop();
    visibility.disconnect();
    host.removeEventListener("mousemove", onMove);
    host.removeEventListener("click", onClick);
    host.removeEventListener("mouseleave", onLeave);
    window.removeEventListener("resize", onResize);
    motion.removeEventListener("change", onMotion);
    themeObserver.disconnect();
    scheme.removeEventListener("change", recolour);
    window.clearTimeout(resizeTimer);
    gsap.set(canvas, { x: 0, y: 0 });
  };
}
