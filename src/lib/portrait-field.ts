// The hero's figure: the face as a 3D wireframe, from MediaPipe's face mesh
// fitted to the portrait photo (scripts/face-mesh.py → src/data/face-mesh.ts):
// 478 landmarks with depth and the 1,322 edges of the face tesselation,
// drawn as lines and points in the pixel palette with a light perspective.
// It holds still. The points and edges under the pointer light up in gold
// and fade back; a click or tap lights a wider burst; on the first visit the
// mesh assembles from scattered points.

import { FACE_BOUNDS, FACE_EDGES, FACE_EYE_Y, FACE_IMAGE, FACE_POINTS } from "../data/face-mesh";
import { readPixelPalette, rgba, type PixelPalette, type RGB } from "./pixel-palette";

const HOVER_PX = 84;
const BURST_PX = 200;
const LIT_DECAY = 0.03; // per frame at 60fps
const MORPH_MS = 1100;
const MORPH_SPREAD_MS = 500;

interface Vertex {
  // Photo px, centred on the face box
  x: number;
  y: number;
  z: number;
  lit: number;
  // Screen px, this layout
  px: number;
  py: number;
  depth: number; // 0 far … 1 near
  // Morph start (screen px) and settle delay
  sx: number;
  sy: number;
  delay: number;
}

export interface PortraitFieldOptions {
  /** Where the eyes should sit, as a y in canvas px, read at every layout. */
  eyeLine?: () => number | null;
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

export function mountPortraitField(
  canvas: HTMLCanvasElement,
  host: HTMLElement,
  options: PortraitFieldOptions = {},
): PortraitField {
  const ctx = canvas.getContext("2d", { alpha: true });
  if (!ctx) return { morph: () => {}, relayout: () => {}, dispose: () => {} };
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // --- Mesh, in photo px centred on the face box ----------------------------
  const W = FACE_IMAGE.width;
  const H = FACE_IMAGE.height;
  const faceCx = ((FACE_BOUNDS.minX + FACE_BOUNDS.maxX) / 2) * W;
  const faceW = (FACE_BOUNDS.maxX - FACE_BOUNDS.minX) * W;
  const faceH = (FACE_BOUNDS.maxY - FACE_BOUNDS.minY) * H;
  const eyeY = FACE_EYE_Y * H;
  const vertices: Vertex[] = FACE_POINTS.map(([x, y, z]) => ({
    x: x * W - faceCx,
    y: y * H - eyeY,
    z: z * W, // smaller is nearer
    lit: 0,
    px: 0,
    py: 0,
    depth: 1,
    sx: 0,
    sy: 0,
    delay: 0,
  }));
  const edges: [Vertex, Vertex][] = FACE_EDGES.map(([a, b]) => [vertices[a], vertices[b]]);
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const v of vertices) {
    minZ = Math.min(minZ, v.z);
    maxZ = Math.max(maxZ, v.z);
  }

  // --- Layout -------------------------------------------------------------------
  let palette: PixelPalette = readPixelPalette();
  let light = isLightTheme();
  let width = 0;
  let height = 0;
  let scale = 1; // screen px per photo px
  let originX = 0; // where the face centre lands
  let originY = 0; // where the eye line lands

  function layout() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const rect = canvas.getBoundingClientRect();
    width = Math.round(rect.width);
    height = Math.round(rect.height);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx!.setTransform(dpr, 0, 0, dpr, 0, 0);
    const narrow = width < 768;
    // The face takes about half the hero's height on wide screens and sits
    // against the right edge; on narrow screens it sits low and centred
    const byHeight = (height * (narrow ? 0.36 : 0.6)) / faceH;
    const byWidth = (width * (narrow ? 0.72 : 0.4)) / faceW;
    scale = Math.min(byHeight, byWidth);
    const eyeLine = narrow ? null : options.eyeLine?.() ?? null;
    originX = narrow ? width / 2 : width - (faceW * scale) / 2 - width * 0.1;
    originY = narrow
      ? height - faceH * scale * 0.55
      : eyeLine != null
        ? eyeLine
        : height * 0.3;
    project();
  }

  function project() {
    // A light perspective so the relief reads as depth, nothing more
    const focal = faceH * 2.2;
    for (const v of vertices) {
      const k = focal / (focal + (v.z - minZ));
      v.px = originX + v.x * scale * k;
      v.py = originY + v.y * scale * k;
      v.depth = 1 - (v.z - minZ) / Math.max(1, maxZ - minZ);
    }
  }

  // --- Drawing ----------------------------------------------------------------------
  let morphT = 1;
  const pos = (v: Vertex): [number, number, number] => {
    if (morphT >= 1) return [v.px, v.py, 1];
    const t = Math.min(1, Math.max(0, (morphT * (MORPH_MS + MORPH_SPREAD_MS) - v.delay) / MORPH_MS));
    const k = 1 - Math.pow(1 - t, 3);
    return [v.sx + (v.px - v.sx) * k, v.sy + (v.py - v.sy) * k, t];
  };

  function draw() {
    const c2 = ctx!;
    c2.clearRect(0, 0, width, height);
    const line: RGB = palette.navy;
    const gold: RGB = palette.gold;
    const lineAlpha = light ? 0.42 : 0.5;
    const pointAlpha = light ? 0.7 : 0.8;

    // Edges in depth bands, far faint to near full
    c2.lineWidth = 1;
    const bands = 5;
    for (let b = 0; b < bands; b++) {
      c2.strokeStyle = rgba(line, lineAlpha * (0.3 + (0.7 * (b + 1)) / bands));
      c2.beginPath();
      for (const [a, z] of edges) {
        if (a.lit > 0.08 || z.lit > 0.08) continue;
        const band = Math.min(bands - 1, Math.floor(((a.depth + z.depth) / 2) * bands));
        if (band !== b) continue;
        const [ax, ay, ap] = pos(a);
        const [zx, zy, zp] = pos(z);
        if (ap <= 0 || zp <= 0) continue;
        c2.moveTo(ax, ay);
        c2.lineTo(zx, zy);
      }
      c2.stroke();
    }
    // Lit edges on top, in gold
    c2.beginPath();
    let anyLit = false;
    for (const [a, z] of edges) {
      const l = Math.max(a.lit, z.lit);
      if (l <= 0.08) continue;
      const [ax, ay, ap] = pos(a);
      const [zx, zy, zp] = pos(z);
      if (ap <= 0 || zp <= 0) continue;
      anyLit = true;
      c2.moveTo(ax, ay);
      c2.lineTo(zx, zy);
    }
    if (anyLit) {
      c2.strokeStyle = rgba(gold, 0.9);
      c2.lineWidth = 1.25;
      c2.stroke();
      c2.lineWidth = 1;
    }

    // Landmarks as squares, gold with a glow where lit
    for (const v of vertices) {
      const [x, y, p] = pos(v);
      if (p <= 0) continue;
      if (v.lit > 0.08) {
        c2.fillStyle = rgba(gold, 0.25 * v.lit);
        c2.fillRect(x - 4, y - 4, 8, 8);
        c2.fillStyle = rgba(gold, 0.6 + 0.4 * v.lit);
        c2.fillRect(x - 1.5, y - 1.5, 3, 3);
      } else {
        c2.fillStyle = rgba(line, pointAlpha * (0.35 + 0.65 * v.depth) * p);
        c2.fillRect(x - 1, y - 1, 2, 2);
      }
    }
  }

  // --- Loop: runs only while something is lit or assembling -----------------
  let raf = 0;
  let visible = true;
  let morphing = false;
  let morphStart = 0;
  let lastFrame = 0;
  const tick = (now: number) => {
    const dt = lastFrame ? Math.min(3, (now - lastFrame) / 16.67) : 1;
    lastFrame = now;
    let busy = false;
    for (const v of vertices) {
      if (v.lit > 0) {
        v.lit = Math.max(0, v.lit - LIT_DECAY * dt);
        busy = true;
      }
    }
    if (morphing) {
      morphT = Math.min(1, (now - morphStart) / (MORPH_MS + MORPH_SPREAD_MS));
      if (morphT >= 1) morphing = false;
      else busy = true;
    }
    draw();
    raf = busy && visible ? requestAnimationFrame(tick) : 0;
    if (!raf) lastFrame = 0;
  };
  const wake = () => {
    if (!raf && visible) raf = requestAnimationFrame(tick);
  };

  function lightNear(px: number, py: number, radius: number, full: boolean) {
    for (const v of vertices) {
      const dx = v.px - px;
      const dy = v.py - py;
      const d = Math.sqrt(dx * dx + dy * dy);
      if (d > radius) continue;
      const strength = full ? 1 : 1 - d / radius;
      if (strength > v.lit) v.lit = strength;
    }
    wake();
  }

  // --- Pointer --------------------------------------------------------------------
  const local = (e: MouseEvent) => {
    const rect = canvas.getBoundingClientRect();
    return [e.clientX - rect.left, e.clientY - rect.top];
  };
  const onMove = (e: MouseEvent) => {
    const [px, py] = local(e);
    lightNear(px, py, HOVER_PX, false);
  };
  const onClick = (e: MouseEvent) => {
    const [px, py] = local(e);
    lightNear(px, py, BURST_PX, true);
  };
  host.addEventListener("mousemove", onMove);
  host.addEventListener("click", onClick);

  // --- Lifecycle ----------------------------------------------------------------
  layout();
  draw();

  const startMorph = () => {
    // Each point starts in a loose cloud around its own place, so the face
    // condenses rather than flying in from the corners
    const cloudX = faceW * scale * 0.9;
    const cloudY = faceH * scale * 0.6;
    for (const v of vertices) {
      v.sx = v.px + (Math.random() - 0.5) * cloudX;
      v.sy = v.py + (Math.random() - 0.5) * cloudY;
      v.delay = ((v.y + faceH * 0.5) / faceH) * MORPH_SPREAD_MS + Math.random() * 160;
      v.lit = 0.5;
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
      layout();
      draw();
    }, 120);
  };
  window.addEventListener("resize", onResize);

  const recolour = () => {
    palette = readPixelPalette();
    light = isLightTheme();
    draw();
  };
  const themeObserver = new MutationObserver(recolour);
  themeObserver.observe(document.documentElement, { attributes: true, attributeFilter: ["class"] });
  const scheme = window.matchMedia("(prefers-color-scheme: dark)");
  scheme.addEventListener("change", recolour);

  const visibility = new IntersectionObserver((entries) => {
    visible = entries[0].isIntersecting;
    if (!visible) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      lastFrame = 0;
    } else wake();
  });
  visibility.observe(canvas);

  const dispose = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    host.removeEventListener("mousemove", onMove);
    host.removeEventListener("click", onClick);
    window.removeEventListener("resize", onResize);
    window.clearTimeout(resizeTimer);
    themeObserver.disconnect();
    scheme.removeEventListener("change", recolour);
    visibility.disconnect();
  };

  return {
    morph: () => {
      if (reduced) return;
      startMorph();
    },
    relayout: () => {
      layout();
      draw();
    },
    dispose,
  };
}
