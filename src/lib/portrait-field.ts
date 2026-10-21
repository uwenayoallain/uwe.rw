// The hero's figure: a portrait photo reduced to a cell grid (see
// scripts/portrait-grid.mjs → src/data/portrait.ts) and drawn as squares in
// the pixel palette. At rest it is a faint ghost. The cells under the
// pointer light up and fade back, the way the Game of Life trails did; a
// click (or a tap) lights a wider burst. On the first visit the figure
// morphs together from scattered cells.

import gsap from "gsap";
import { PORTRAIT_COLS, PORTRAIT_EYE_ROW, PORTRAIT_ROWS, PORTRAIT_ROWS_HEX } from "../data/portrait";
import { readPixelPalette, rgba, type PixelPalette, type RGB } from "./pixel-palette";

const HOVER_RADIUS = 7; // cells
const BURST_RADIUS = 15; // cells
const LIT_DECAY = 0.022; // per frame at 60fps
const MORPH_MS = 1500;
const MORPH_SPREAD_MS = 700;

interface Cell {
  c: number;
  r: number;
  tone: number; // 1 darkest … 15 lightest
  lit: number; // 0 rest … 1 full
  // Morph: where the cell starts, and when it settles
  sx: number;
  sy: number;
  delay: number;
}

export interface PortraitFieldOptions {
  /**
   * Where the eyes should sit, as a y in canvas px, read at every layout.
   * Without it the figure hangs from a fifth of the way down.
   */
  eyeLine?: () => number | null;
}

export interface PortraitField {
  /** Assemble the figure from scattered cells (first visit). */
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

export function mountPortraitField(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  options: PortraitFieldOptions = {},
): PortraitField {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return { morph: () => {}, relayout: () => {}, dispose: () => {} };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const fine = window.matchMedia("(pointer: fine)").matches;

  // Cells, from the grid; '0' is background
  const cells: Cell[] = [];
  PORTRAIT_ROWS_HEX.forEach((row, r) => {
    for (let c = 0; c < row.length; c++) {
      const tone = parseInt(row[c], 16);
      if (tone > 0) cells.push({ c, r, tone, lit: 0, sx: 0, sy: 0, delay: 0 });
    }
  });

  let palette: PixelPalette = readPixelPalette();
  let light = isLightTheme();
  let cell = 8; // px
  let ox = 0; // figure origin in canvas px
  let oy = 0;
  let width = 0;
  let height = 0;

  // Tone → ink: dark into navy, mid into gold, light into blush, so a lit
  // patch of the figure is posterised in the brand inks
  const inkFor = (tone: number): RGB => (tone <= 5 ? palette.navy : tone <= 10 ? palette.gold : palette.blush);

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    // The figure fills most of the height and sits against the right edge;
    // on narrow screens it takes the width instead and sits lower
    const narrow = width < 768;
    const byHeight = (height * (narrow ? 0.62 : 0.9)) / PORTRAIT_ROWS;
    const byWidth = (width * (narrow ? 0.78 : 0.46)) / PORTRAIT_COLS;
    cell = Math.max(3, Math.floor(Math.min(byHeight, byWidth)));
    const figureW = cell * PORTRAIT_COLS;
    const figureH = cell * PORTRAIT_ROWS;
    ox = narrow ? Math.round((width - figureW) / 2) : width - figureW - Math.round(width * 0.03);
    // The eyes sit level with the first line of the name, to its right; the
    // shoulders run under the second line and off the bottom of the hero
    const eyeLine = narrow ? null : options.eyeLine?.() ?? null;
    oy = narrow
      ? height - figureH
      : eyeLine != null
        ? Math.round(eyeLine - PORTRAIT_EYE_ROW * cell)
        : Math.round(height * 0.22);
  }

  function draw(morphT = 1) {
    const c2 = ctx!;
    c2.clearRect(0, 0, width, height);
    const restAlpha = light ? 0.16 : 0.11;
    const size = Math.max(1, cell - 1);
    for (const cl of cells) {
      // Settle each cell on its own schedule during the morph
      let x = ox + cl.c * cell;
      let y = oy + cl.r * cell;
      let presence = 1;
      if (morphT < 1) {
        const t = Math.min(1, Math.max(0, (morphT * (MORPH_MS + MORPH_SPREAD_MS) - cl.delay) / MORPH_MS));
        const k = 1 - Math.pow(1 - t, 3);
        x = cl.sx + (x - cl.sx) * k;
        y = cl.sy + (y - cl.sy) * k;
        presence = t;
        if (t <= 0) continue;
      }
      const ink = inkFor(cl.tone);
      const alpha = (restAlpha + (1 - restAlpha) * cl.lit) * presence;
      if (cl.lit > 0.35) {
        // A glow around lit cells, like the automaton's
        c2.fillStyle = rgba(ink, 0.18 * cl.lit * presence);
        c2.fillRect(x - 2, y - 2, size + 4, size + 4);
      }
      c2.fillStyle = rgba(ink, alpha);
      c2.fillRect(x, y, size, size);
    }
  }

  // Animation: runs only while something is changing
  let raf = 0;
  let morphStart = 0;
  let morphing = false;
  let lastFrame = 0;
  const tick = (now: number) => {
    const dt = lastFrame ? Math.min(3, (now - lastFrame) / 16.67) : 1;
    lastFrame = now;
    let busy = false;
    for (const cl of cells) {
      if (cl.lit > 0) {
        cl.lit = Math.max(0, cl.lit - LIT_DECAY * dt);
        busy = true;
      }
    }
    let morphT = 1;
    if (morphing) {
      morphT = Math.min(1, (now - morphStart) / (MORPH_MS + MORPH_SPREAD_MS));
      if (morphT >= 1) morphing = false;
      else busy = true;
    }
    draw(morphT);
    raf = busy ? requestAnimationFrame(tick) : 0;
    if (!busy) lastFrame = 0;
  };
  const wake = () => {
    if (!raf) raf = requestAnimationFrame(tick);
  };

  function lightAround(px: number, py: number, radius: number, full: boolean) {
    const cc = (px - ox) / cell;
    const cr = (py - oy) / cell;
    for (const cl of cells) {
      const dx = cl.c + 0.5 - cc;
      const dy = cl.r + 0.5 - cr;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > radius) continue;
      const strength = full ? 1 : 1 - d / radius;
      if (strength > cl.lit) cl.lit = strength;
    }
    wake();
  }

  // Pointer: the figure lights up under the cursor; the canvas drifts a
  // little with it on fine pointers
  const xTo = gsap.quickTo(canvas, "x", { duration: 1.0, ease: "power2.out" });
  const yTo = gsap.quickTo(canvas, "y", { duration: 1.0, ease: "power2.out" });
  const local = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  const onMove = (e: MouseEvent) => {
    const [px, py] = local(e);
    lightAround(px, py, HOVER_RADIUS, false);
    if (fine && !reduced) {
      xTo((e.clientX / window.innerWidth - 0.5) * 16);
      yTo((e.clientY / window.innerHeight - 0.5) * 16);
    }
  };
  const onClick = (e: MouseEvent) => {
    const [px, py] = local(e);
    lightAround(px, py, BURST_RADIUS, true);
  };
  const onLeave = () => {
    if (fine && !reduced) {
      xTo(0);
      yTo(0);
    }
  };
  host.addEventListener("mousemove", onMove);
  host.addEventListener("click", onClick);
  host.addEventListener("mouseleave", onLeave);

  // Layout, theme, resize
  layout();
  const startMorph = () => {
    for (const cl of cells) {
      cl.sx = Math.random() * width;
      cl.sy = Math.random() * height;
      // Top of the figure settles first, with a little scatter
      cl.delay = (cl.r / PORTRAIT_ROWS) * MORPH_SPREAD_MS + Math.random() * 220;
      cl.lit = 0.9;
    }
    morphing = true;
    morphStart = performance.now();
    wake();
  };
  draw(1);

  let resizeTimer = 0;
  const onResize = () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => {
      layout();
      draw(morphing ? 0 : 1);
      wake();
    }, 120);
  };
  window.addEventListener("resize", onResize);

  const recolour = () => {
    palette = readPixelPalette();
    light = isLightTheme();
    draw(1);
  };
  const themeObserver = new MutationObserver(recolour);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", recolour);

  // Stop the loop while the hero is off-screen
  const visibility = new IntersectionObserver((entries) => {
    if (!entries[0].isIntersecting) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
    } else wake();
  });
  visibility.observe(canvas);

  const dispose = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    host.removeEventListener("mousemove", onMove);
    host.removeEventListener("click", onClick);
    host.removeEventListener("mouseleave", onLeave);
    window.removeEventListener("resize", onResize);
    window.clearTimeout(resizeTimer);
    themeObserver.disconnect();
    scheme.removeEventListener("change", recolour);
    visibility.disconnect();
    gsap.set(canvas, { x: 0, y: 0 });
  };

  return {
    morph: () => {
      if (reduced) return;
      startMorph();
    },
    relayout: () => {
      layout();
      draw(morphing ? 0 : 1);
    },
    dispose,
  };
}

export { PORTRAIT_COLS, PORTRAIT_ROWS };
