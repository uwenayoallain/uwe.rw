// The pixel hand: the site's own pixel handwriting, made at runtime.
//
// Each letter of the hand face is drawn into a tiny buffer on a coarse grid,
// its edge alpha is put through the same Bayer dither the dissolves use, and
// the tile is blown back up with smoothing off. A stroke under the fill keeps
// the hand at an even pixel weight; a one-cell shadow in navy gives it the
// lettering of the site's own artwork. Every letter keeps its own tilt and
// baseline, so a row is never uniform. On hover the grid resolves, letter by
// letter from the pointer outward, into the clean hand, and coarsens again
// when the pointer leaves; on touch, a tap does the same.
//
// The real text stays in the DOM, transparent (see .pixel-hand in
// global.css), for selection, search and assistive tech. The element must be
// split into .line > ... > .char elements first (SplitType); one canvas per
// line paints the letters at their own rects, so any layout works, and a
// letter's ink and shadow come from --name-ink / --name-shadow on the char.

import { hexToRgb } from "./pixel-palette";

// The same stack as --font-hand, so the raster and the text it sits on are
// measured in one face even before Caveat has loaded
const HAND_FONT = "'Caveat Variable', 'Caveat Fallback', 'Segoe Script', cursive";
const HAND_WEIGHT = 700;
const CELLS_PER_EM = 20; // coarse enough to read as blocks at hero size
const STROKE_CELLS = 0.45;
const SHADOW_ALPHA = 0.55;
const RESOLVE_MS = 280;
const RESOLVE_SPREAD_MS = 24;
const BAYER4 = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

interface HandChar {
  el: HTMLElement;
  glyph: string;
  tilt: number; // degrees
  lift: number; // em
  res: number; // 0 coarse grid … 1 clean hand
  from: number;
  target: number;
  start: number;
}

interface HandLine {
  el: HTMLElement;
  canvas: HTMLCanvasElement;
  ctx: CanvasRenderingContext2D;
  chars: HandChar[];
}

export interface PixelHand {
  /** Repaint every line, e.g. after a letter's ink changed. */
  redraw: () => void;
  /** Resolve (1) or coarsen (0) the grid in a wave from `pointerX`. */
  resolve: (target: 0 | 1, pointerX: number) => void;
  dispose: () => void;
}

// Stable per-letter noise, so the tilt does not change between renders
function letterNoise(n: number) {
  const x = Math.sin(n * 12.9898 + 78.233) * 43758.5453;
  return x - Math.floor(x);
}

// One instance per element: a second mount (a restored page, a double
// init) disposes the first, so a line can never carry two rasters.
const instances = new WeakMap<HTMLElement, PixelHand>();

export function createPixelHand(root: HTMLElement, lineEls: HTMLElement[]): PixelHand | null {
  instances.get(root)?.dispose();
  instances.delete(root);
  const buffer = document.createElement("canvas");
  const shadowBuffer = document.createElement("canvas");
  const maybeTileCtx = buffer.getContext("2d", { willReadFrequently: true });
  const maybeShadowCtx = shadowBuffer.getContext("2d");
  if (!maybeTileCtx || !maybeShadowCtx) return null;
  const bctx: CanvasRenderingContext2D = maybeTileCtx;
  const sctx: CanvasRenderingContext2D = maybeShadowCtx;

  const lines: HandLine[] = [];
  let index = 0;
  for (const el of lineEls) {
    const charEls = Array.from(el.querySelectorAll<HTMLElement>(".char"));
    if (charEls.length === 0) continue;
    el.querySelectorAll(".pixel-hand-raster").forEach((old) => old.remove());
    const canvas = document.createElement("canvas");
    canvas.className = "pixel-hand-raster";
    canvas.setAttribute("aria-hidden", "true");
    const ctx = canvas.getContext("2d");
    if (!ctx) continue;
    el.appendChild(canvas);
    lines.push({
      el,
      canvas,
      ctx,
      chars: charEls.map((charEl) => {
        const i = index++;
        return {
          el: charEl,
          glyph: charEl.textContent ?? "",
          tilt: (letterNoise(i) * 2 - 1) * 4,
          lift: (letterNoise(i + 97) * 2 - 1) * 0.05,
          res: 0,
          from: 0,
          target: 0,
          start: 0,
        };
      }),
    });
  }
  if (lines.length === 0) return null;
  const allChars = lines.flatMap((l) => l.chars);

  function drawChar(
    line: HandLine,
    ch: HandChar,
    lineRect: DOMRect,
    fontSize: number,
    cellMax: number,
    dpr: number,
    bleedX: number,
    bleedY: number,
  ) {
    const r = ch.el.getBoundingClientRect();
    const styles = getComputedStyle(ch.el);
    const ink = hexToRgb(styles.getPropertyValue("--name-ink").trim()) ?? [243, 243, 243];
    const shadow = hexToRgb(styles.getPropertyValue("--name-shadow").trim()) ?? [76, 130, 192];
    const x = r.left - lineRect.left + bleedX;
    const y = r.top - lineRect.top + bleedY;
    // The em box sits centred in the inline-block char; half-leading above
    const emTop = y + (r.height - fontSize) / 2;
    const cx = x + r.width / 2;
    const cy = emTop + fontSize * 0.5;
    const baseline = emTop + ch.lift * fontSize;
    const cell = Math.max(1, Math.round(cellMax + (1 - cellMax) * ch.res));
    const font = `${HAND_WEIGHT} ${fontSize}px ${HAND_FONT}`;

    if (cell === 1) {
      // Fully resolved: the clean hand, straight onto the line canvas
      const ctx = line.ctx;
      ctx.save();
      ctx.scale(dpr, dpr);
      ctx.translate(cx, cy);
      ctx.rotate((ch.tilt * Math.PI) / 180);
      ctx.translate(-cx, -cy);
      ctx.font = font;
      ctx.textBaseline = "top";
      ctx.fillStyle = `rgb(${ink[0]},${ink[1]},${ink[2]})`;
      ctx.fillText(ch.glyph, x, baseline);
      ctx.restore();
      return;
    }

    // A tile on the shared grid (multiples of the cell from the line's left
    // edge), generously padded so slanted cursive ascenders (like 'd' in
    // "hard") and their pixel shadow never clip at the glyph box edge
    const pad = Math.max(cell * 3, Math.ceil(fontSize * 0.3));
    const tx = Math.floor((x - pad) / cell) * cell;
    const ty = Math.floor((y - pad) / cell) * cell;
    const tw = Math.ceil((r.width + pad * 2) / cell) + 1;
    const th = Math.ceil((r.height + pad * 2) / cell) + 1;
    buffer.width = tw;
    buffer.height = th;
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.clearRect(0, 0, tw, th);
    // One buffer pixel per cell: draw in CSS px, scaled down by the cell
    bctx.scale(1 / cell, 1 / cell);
    bctx.translate(-tx, -ty);
    bctx.translate(cx, cy);
    bctx.rotate((ch.tilt * Math.PI) / 180);
    bctx.translate(-cx, -cy);
    bctx.font = font;
    bctx.textBaseline = "top";
    bctx.lineJoin = "round";
    bctx.lineWidth = Math.max(0.85, STROKE_CELLS * cell);
    bctx.strokeStyle = "#000";
    bctx.fillStyle = "#000";
    bctx.strokeText(ch.glyph, x, baseline);
    bctx.fillText(ch.glyph, x, baseline);

    // Edge alpha through a light ordered dither: solid stays solid, the
    // anti-aliased rim breaks into the Bayer pattern. The same mask is
    // written twice: the letter in its ink, and its shadow.
    const img = bctx.getImageData(0, 0, tw, th);
    const d = img.data;
    shadowBuffer.width = tw;
    shadowBuffer.height = th;
    const shadowImg = sctx.createImageData(tw, th);
    const sd = shadowImg.data;
    const shadowA = Math.round(255 * SHADOW_ALPHA * (1 - ch.res));
    for (let py = 0; py < th; py++) {
      for (let px = 0; px < tw; px++) {
        const i = (py * tw + px) * 4;
        const threshold = 104 + (BAYER4[py & 3][px & 3] / 16) * 48;
        const on = d[i + 3] > threshold;
        d[i] = ink[0];
        d[i + 1] = ink[1];
        d[i + 2] = ink[2];
        d[i + 3] = on ? 255 : 0;
        sd[i] = shadow[0];
        sd[i + 1] = shadow[1];
        sd[i + 2] = shadow[2];
        sd[i + 3] = on ? shadowA : 0;
      }
    }
    bctx.setTransform(1, 0, 0, 1, 0, 0);
    bctx.putImageData(img, 0, 0);
    sctx.putImageData(shadowImg, 0, 0);

    const ctx = line.ctx;
    ctx.imageSmoothingEnabled = false;
    const dx = tx * dpr;
    const dy = ty * dpr;
    const dw = tw * cell * dpr;
    const dh = th * cell * dpr;
    if (shadowA > 0) ctx.drawImage(shadowBuffer, 0, 0, tw, th, dx + cell * dpr, dy + cell * dpr, dw, dh);
    ctx.drawImage(buffer, 0, 0, tw, th, dx, dy, dw, dh);
  }

  function drawLine(line: HandLine) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const lineRect = line.el.getBoundingClientRect();
    const w = Math.ceil(lineRect.width);
    const h = Math.ceil(lineRect.height);
    if (w === 0 || h === 0) return;
    const fontSize = parseFloat(getComputedStyle(line.el).fontSize);
    const bleedX = Math.ceil(fontSize * 0.35);
    const bleedY = Math.ceil(fontSize * 0.24);
    const cw = w + bleedX * 2;
    const chH = h + bleedY * 2;
    line.canvas.style.left = `${-bleedX}px`;
    line.canvas.style.top = `${-bleedY}px`;
    line.canvas.style.width = `${cw}px`;
    line.canvas.style.height = `${chH}px`;
    if (line.canvas.width !== Math.floor(cw * dpr) || line.canvas.height !== Math.floor(chH * dpr)) {
      line.canvas.width = Math.floor(cw * dpr);
      line.canvas.height = Math.floor(chH * dpr);
    }
    const ctx = line.ctx;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, line.canvas.width, line.canvas.height);
    const cellMax = Math.max(2, Math.round(fontSize / CELLS_PER_EM));
    for (const ch of line.chars) drawChar(line, ch, lineRect, fontSize, cellMax, dpr, bleedX, bleedY);
  }

  const redraw = () => lines.forEach(drawLine);

  // Resolve wave: the letter under the pointer goes first, the rest follow
  // in order of distance
  let raf = 0;
  const tick = (now: number) => {
    let busy = false;
    for (const ch of allChars) {
      if (ch.res === ch.target && ch.start <= now) continue;
      const t = (now - ch.start) / RESOLVE_MS;
      if (t < 0) {
        busy = true;
        continue;
      }
      const e = Math.min(1, t);
      const k = 1 - Math.pow(1 - e, 3);
      ch.res = e >= 1 ? ch.target : ch.from + (ch.target - ch.from) * k;
      if (e < 1) busy = true;
    }
    redraw();
    raf = busy ? requestAnimationFrame(tick) : 0;
  };

  let resolved = false;
  const resolve = (target: 0 | 1, pointerX: number) => {
    resolved = target === 1;
    let origin = 0;
    let best = Infinity;
    allChars.forEach((ch, i) => {
      const r = ch.el.getBoundingClientRect();
      const d = Math.abs(r.left + r.width / 2 - pointerX);
      if (d < best) {
        best = d;
        origin = i;
      }
    });
    const now = performance.now();
    allChars.forEach((ch, i) => {
      ch.from = ch.res;
      ch.target = target;
      ch.start = now + Math.abs(i - origin) * RESOLVE_SPREAD_MS;
    });
    if (!raf) raf = requestAnimationFrame(tick);
  };

  const cleanups: (() => void)[] = [];
  if (window.matchMedia("(any-pointer: fine)").matches) {
    const onEnter = (e: MouseEvent) => resolve(1, e.clientX);
    const onMove = (e: MouseEvent) => {
      if (!resolved) resolve(1, e.clientX);
    };
    const onLeave = (e: MouseEvent) => resolve(0, e.clientX);
    root.addEventListener("mouseenter", onEnter);
    root.addEventListener("mousemove", onMove, { passive: true });
    root.addEventListener("mouseleave", onLeave);
    cleanups.push(() => {
      root.removeEventListener("mouseenter", onEnter);
      root.removeEventListener("mousemove", onMove);
      root.removeEventListener("mouseleave", onLeave);
    });
  } else {
    const onTap = (e: MouseEvent) => resolve(resolved ? 0 : 1, e.clientX);
    root.addEventListener("click", onTap);
    cleanups.push(() => root.removeEventListener("click", onTap));
  }

  // First paint once the hand face is in; redraw on resize and theme
  redraw();
  document.fonts?.load(`${HAND_WEIGHT} 32px ${HAND_FONT}`).then(redraw, redraw);
  const resizeObserver = new ResizeObserver(redraw);
  resizeObserver.observe(root);
  const themeObserver = new MutationObserver(redraw);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", redraw);

  const hand: PixelHand = {
    redraw,
    resolve,
    dispose: () => {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      cleanups.forEach((fn) => fn());
      resizeObserver.disconnect();
      themeObserver.disconnect();
      scheme.removeEventListener("change", redraw);
      // The canvases go with the SplitType revert; drop them here too in
      // case the caller keeps the split
      lines.forEach((l) => l.canvas.remove());
      if (instances.get(root) === hand) instances.delete(root);
    },
  };
  instances.set(root, hand);
  return hand;
}
