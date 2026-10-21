// Build-time helpers for the project covers: pixel art authored as rows of
// characters, turned into merged <rect>s on a cell grid. Runs on the server
// inside Astro frontmatter, so the browser only ever receives the rects.

export interface PixelRect {
  x: number;
  y: number;
  w: number;
  h: number;
  fill: string;
}

/**
 * Rows of glyphs → rects. `legend` maps a glyph to a fill (a CSS colour or a
 * var()); glyphs not in the legend, '.' and ' ' are empty. Horizontal runs
 * of one glyph merge into a single rect.
 */
export function bitmap(
  rows: readonly string[],
  legend: Record<string, string>,
  cell: number,
  x0 = 0,
  y0 = 0,
): PixelRect[] {
  const out: PixelRect[] = [];
  rows.forEach((row, r) => {
    let c = 0;
    while (c < row.length) {
      const g = row[c];
      const fill = legend[g];
      if (!fill) {
        c++;
        continue;
      }
      let end = c + 1;
      while (end < row.length && row[end] === g) end++;
      out.push({ x: x0 + c * cell, y: y0 + r * cell, w: (end - c) * cell, h: cell, fill });
      c = end;
    }
  });
  return out;
}

/**
 * Add a one-cell outline glyph around every filled cell (4-neighbour), the
 * pixel-art ink line the site's own artwork uses. Returns new rows.
 */
export function outline(rows: readonly string[], outlineGlyph = "O"): string[] {
  const h = rows.length;
  const w = Math.max(...rows.map((r) => r.length));
  const grid = rows.map((r) => r.padEnd(w, ".").split(""));
  const filled = (r: number, c: number) =>
    r >= 0 && r < h && c >= 0 && c < w && grid[r][c] !== "." && grid[r][c] !== " " && grid[r][c] !== outlineGlyph;
  const out = grid.map((r) => [...r]);
  for (let r = -1; r <= h; r++) {
    for (let c = -1; c <= w; c++) {
      if (filled(r, c)) continue;
      const near = filled(r - 1, c) || filled(r + 1, c) || filled(r, c - 1) || filled(r, c + 1);
      if (!near) continue;
      if (r < 0 || r >= h || c < 0 || c >= w) continue; // keep within the sprite box
      out[r][c] = outlineGlyph;
    }
  }
  return out.map((r) => r.join(""));
}

/** Rects → SVG markup, in one string. */
export function rectsToSvg(rects: PixelRect[], shapeRendering = "crispEdges"): string {
  return rects
    .map((r) => `<rect x="${r.x}" y="${r.y}" width="${r.w}" height="${r.h}" fill="${r.fill}" shape-rendering="${shapeRendering}"/>`)
    .join("");
}
