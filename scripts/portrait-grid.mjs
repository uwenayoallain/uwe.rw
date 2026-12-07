// Build src/data/portrait.ts from the white-knockout portrait photo (433x577).
//
// Produces two subject-aware tone rasters at 216 columns:
// 1. PORTRAIT_DARK_HEX (1..f = illumination for dark ground #030303:
//    1 = sparse deep shadow … f = dense key highlight, shirt attenuated).
// 2. PORTRAIT_LIGHT_HEX (1..f = ink darkness for light ground #F9F9F9:
//    1 = airy paper highlight … f = dense ink shadow on hair/eyes/brows/lips,
//    with the light blue-grey shirt kept light and crisp in its folds).
//
//   node scripts/portrait-grid.mjs /home/rca/Downloads/passport.png [cols]
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const [input, colsArg] = process.argv.slice(2);
if (!input) {
  console.error("usage: node scripts/portrait-grid.mjs <input.png> [cols]");
  process.exit(1);
}

const cols = Number(colsArg || 216);
const { data: fullRgb, info } = await sharp(input)
  .removeAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const W = info.width;
const H = info.height;
const rows = Math.round((cols * H) / W);

// 1. Build full-resolution foreground mask via border-connected flood fill
//    so interior bright spots (shirt buttons, eye catchlights) are never
//    mistaken for the white knockout background, then erode 3px inward.
const isBgCandidate = new Uint8Array(W * H);
for (let y = 0; y < H; y++) {
  for (let x = 0; x < W; x++) {
    const i = (y * W + x) * 3;
    const R = fullRgb[i];
    const G = fullRgb[i + 1];
    const B = fullRgb[i + 2];
    const isWhite = R > 230 && G > 230 && B > 230;
    const isRedWallFringe = x < W * 0.14 && y > H * 0.7 && R - B > 38 && R > 130;
    if (isWhite || isRedWallFringe) {
      isBgCandidate[y * W + x] = 1;
    }
  }
}

const isExteriorBg = new Uint8Array(W * H);
const queue = new Int32Array(W * H);
let qHead = 0;
let qTail = 0;
const pushBg = (x, y) => {
  const idx = y * W + x;
  if (!isBgCandidate[idx] || isExteriorBg[idx]) return;
  isExteriorBg[idx] = 1;
  queue[qTail++] = idx;
};
for (let x = 0; x < W; x++) {
  pushBg(x, 0);
}
for (let y = 0; y < Math.floor(H * 0.8); y++) {
  pushBg(0, y);
  pushBg(W - 1, y);
}
while (qHead < qTail) {
  const cur = queue[qHead++];
  const cx = cur % W;
  const cy = (cur - cx) / W;
  if (cx > 0) pushBg(cx - 1, cy);
  if (cx + 1 < W) pushBg(cx + 1, cy);
  if (cy > 0) pushBg(cx, cy - 1);
  if (cy + 1 < H) pushBg(cx, cy + 1);
}

const rawMask = new Uint8Array(W * H);
for (let p = 0; p < W * H; p++) {
  if (!isExteriorBg[p]) rawMask[p] = 255;
}

function erodeMask(src, width, height, radius) {
  const dst = new Uint8Array(width * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (!src[y * width + x]) continue;
      let ok = true;
      for (let dy = -radius; dy <= radius && ok; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= height) continue;
        for (let dx = -radius; dx <= radius; dx++) {
          const nx = x + dx;
          if (nx < 0 || nx >= width) continue;
          if (!src[ny * width + nx]) {
            ok = false;
            break;
          }
        }
      }
      if (ok) dst[y * width + x] = 255;
    }
  }
  return dst;
}

const cleanMask = erodeMask(rawMask, W, H, 3);

// 2. Replace background pixels in the full-res RGB buffer with deep neutral
//    before downsampling and sharpening so no white halo can ever ring.
const decontaminatedRgb = Buffer.from(fullRgb);
for (let p = 0; p < W * H; p++) {
  if (!cleanMask[p]) {
    decontaminatedRgb[p * 3] = 20;
    decontaminatedRgb[p * 3 + 1] = 20;
    decontaminatedRgb[p * 3 + 2] = 22;
  }
}

const gridRgb = await sharp(decontaminatedRgb, {
  raw: { width: W, height: H, channels: 3 },
})
  .resize(cols, rows, { fit: "fill", kernel: "lanczos3" })
  .raw()
  .toBuffer();

const gridSharp = await sharp(decontaminatedRgb, {
  raw: { width: W, height: H, channels: 3 },
})
  .resize(cols, rows, { fit: "fill", kernel: "lanczos3" })
  .greyscale()
  .sharpen({ sigma: 1.25, m1: 1.4, m2: 3.0 })
  .raw()
  .toBuffer();

const gridMask = await sharp(Buffer.from(cleanMask.buffer), {
  raw: { width: W, height: H, channels: 1 },
})
  .resize(cols, rows, { fit: "fill", kernel: "lanczos3" })
  .toColourspace("b-w")
  .raw()
  .toBuffer();

const FACE_CX = 0.49433;
const FACE_CY = 0.545;
const FACE_RX = 0.185;
const FACE_RY = 0.195;
const EYE_Y = 0.4901;

const darkLines = [];
const lightLines = [];

for (let r = 0; r < rows; r++) {
  let darkLine = "";
  let lightLine = "";
  const ny = (r + 0.5) / rows;
  for (let c = 0; c < cols; c++) {
    const coverage = gridMask[r * cols + c];
    if (coverage < 135) {
      darkLine += "0";
      lightLine += "0";
      continue;
    }
    const nx = (c + 0.5) / cols;
    const idx = (r * cols + c) * 3;
    const R = gridRgb[idx];
    const G = gridRgb[idx + 1];
    const B = gridRgb[idx + 2];
    const baseLum = 0.299 * R + 0.587 * G + 0.114 * B;
    const detailLum = gridSharp[r * cols + c];
    const v = 0.42 * baseLum + 0.58 * detailLum;

    const dx = (nx - FACE_CX) / FACE_RX;
    const dy = (ny - FACE_CY) / FACE_RY;
    const faceDist = Math.sqrt(dx * dx + dy * dy);
    const inFace = Math.max(0, Math.min(1, 1.35 - faceDist * 0.75));

    // --- A. Dark-mode tone (1 = shadow … 15 = highlight) --------------------
    const faceLightNorm = Math.max(0, Math.min(1, (v - 26) / 130));
    const faceLightCurved = Math.pow(faceLightNorm, 0.82);
    const shirtLightNorm = Math.max(0, Math.min(1, (v - 55) / 145)) * 0.5;
    let darkTone = inFace * faceLightCurved + (1 - inFace) * shirtLightNorm;

    // --- B. Light-mode ink density (1 = airy highlight … 15 = deep ink) -----
    // On white paper (#F9F9F9), dark features (hair, brows, eyes, nostrils,
    // lips, collar shadow) need strong ink density (11..15), mid-skin sits at
    // (5..10), facial highlights open up to paper (2..4), and the light shirt
    // stays airy (2..6) with crisp folds (7..10).
    const faceInkNorm = 1 - Math.max(0, Math.min(1, (v - 22) / 136));
    const faceInkCurved = Math.pow(faceInkNorm, 1.08);
    const shirtInkNorm = (1 - Math.max(0, Math.min(1, (v - 45) / 145))) * 0.62;
    let lightInk = inFace * faceInkCurved + (1 - inFace) * shirtInkNorm;

    if (coverage < 220) {
      const edgeScale = 0.55 + 0.45 * ((coverage - 135) / 85);
      darkTone *= edgeScale;
      lightInk *= edgeScale;
    }

    if (ny > 0.88) {
      const fade = Math.max(0.12, 1 - (ny - 0.88) / 0.13);
      darkTone *= fade;
      lightInk *= fade;
    }

    const darkLevel = Math.max(1, Math.min(15, 1 + Math.round(darkTone * 14)));
    const lightLevel = Math.max(1, Math.min(15, 1 + Math.round(lightInk * 14)));
    darkLine += darkLevel.toString(16);
    lightLine += lightLevel.toString(16);
  }
  darkLines.push(darkLine);
  lightLines.push(lightLine);
}

const isEmptyRow = (l) => /^0*$/.test(l);
let top = 0;
while (top < darkLines.length && isEmptyRow(darkLines[top])) top++;
let bottom = darkLines.length;
while (bottom > top && isEmptyRow(darkLines[bottom - 1])) bottom--;
let left = cols;
let right = 0;
for (const l of darkLines.slice(top, bottom)) {
  const first = l.search(/[^0]/);
  const last = l.length - 1 - [...l].reverse().join("").search(/[^0]/);
  if (first >= 0) {
    left = Math.min(left, first);
    right = Math.max(right, last + 1);
  }
}

const trimmedDark = darkLines.slice(top, bottom).map((l) => l.slice(left, right));
const trimmedLight = lightLines.slice(top, bottom).map((l) => l.slice(left, right));
const eyeRow = EYE_Y * rows - top;

function encodeRle(rows) {
  const flat = rows.join("");
  let out = "";
  for (let i = 0; i < flat.length; ) {
    const ch = flat[i];
    let j = i + 1;
    while (j < flat.length && flat[j] === ch) j++;
    const n = j - i;
    if (n >= 3) {
      if (n <= 22) out += ch + String.fromCharCode(103 + (n - 3));
      else out += ch + "G" + n.toString(36) + ".";
    } else {
      out += ch.repeat(n);
    }
    i = j;
  }
  return out;
}

const out = `// Generated by scripts/portrait-grid.mjs - do not edit by hand.
// ${right - left}×${bottom - top} cells trimmed from a ${cols}×${rows} raster of the ${W}×${H} portrait.
export const PORTRAIT_SOURCE_COLS = ${cols};
export const PORTRAIT_SOURCE_ROWS = ${rows};
export const PORTRAIT_TRIM = { left: ${left}, top: ${top}, right: ${right}, bottom: ${bottom} };
export const PORTRAIT_COLS = ${right - left};
export const PORTRAIT_ROWS = ${bottom - top};
/** Eye line row inside the trimmed grid. */
export const PORTRAIT_EYE_ROW = ${eyeRow.toFixed(3)};
/** RLE-encoded dark-mode illumination (0 = empty, 1 = deep shadow ... f = key highlight). */
export const PORTRAIT_DARK_RLE = "${encodeRle(trimmedDark)}";
/** RLE-encoded light-mode ink darkness (0 = empty, 1 = airy highlight ... f = deep ink shadow). */
export const PORTRAIT_LIGHT_RLE = "${encodeRle(trimmedLight)}";
`;

writeFileSync(new URL("../src/data/portrait.ts", import.meta.url), out);
console.log(
  `wrote ${right - left}×${bottom - top} dark+light grids (from ${cols}×${rows}), eyes on row ${eyeRow.toFixed(2)}`,
);
