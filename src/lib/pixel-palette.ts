// The pixel palette: every pixel element on the site (background dust,
// dissolves and reveals, section rules, the hero automaton, the footer
// horizon) draws from these five inks so the block language reads as one
// identity instead of a scatter of grey squares. The colours live in
// variables.css per theme; this module reads them for canvas code.

export type RGB = [number, number, number];

export interface PixelPalette {
  ink: RGB;
  gold: RGB;
  navy: RGB;
  blush: RGB;
  violet: RGB;
}

const NAMES = ["ink", "gold", "navy", "blush", "violet"] as const;

const FALLBACK: PixelPalette = {
  ink: [243, 243, 243],
  gold: [244, 214, 25],
  navy: [76, 130, 192],
  blush: [234, 202, 175],
  violet: [167, 139, 250],
};

export function hexToRgb(hex: string): RGB | null {
  const h = hex.replace("#", "");
  if (h.length !== 3 && h.length !== 6) return null;
  const full = h.length === 3 ? h.split("").map((x) => x + x).join("") : h;
  const n = parseInt(full, 16);
  if (Number.isNaN(n)) return null;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Read the current theme's pixel inks from the --pixel-* custom properties. */
export function readPixelPalette(): PixelPalette {
  const styles = getComputedStyle(document.documentElement);
  const out: PixelPalette = { ...FALLBACK };
  for (const name of NAMES) {
    const rgb = hexToRgb(styles.getPropertyValue(`--pixel-${name}`).trim());
    if (rgb) out[name] = rgb;
  }
  return out;
}

export function rgba(c: RGB, alpha: number): string {
  return `rgba(${c[0]},${c[1]},${c[2]},${alpha.toFixed(3)})`;
}

/**
 * A deterministic tint for a cell index: gold and navy carry the pattern,
 * blush and violet are the occasional bright bit. Deterministic so a repaint
 * of the same cells lands on the same colours.
 */
export function tintFor(p: PixelPalette, i: number): RGB {
  const k = (i * 10) % 11;
  if (k < 4) return p.gold;
  if (k < 8) return p.navy;
  if (k < 10) return p.blush;
  return p.violet;
}

export type InkName = keyof PixelPalette;

/**
 * A deterministic tint drawn from a chosen subset of inks, for surfaces that
 * want a narrower front (the terminal flashes gold and ink, not the full set).
 */
export function tintFromInks(p: PixelPalette, inks: readonly InkName[], i: number): RGB {
  return p[inks[((i * 10) % 11) % inks.length]];
}

/** A random tint with the same weighting, for motes that are spawned once. */
export function randomTint(p: PixelPalette): RGB {
  const r = Math.random();
  if (r < 0.36) return p.gold;
  if (r < 0.72) return p.navy;
  if (r < 0.9) return p.blush;
  return p.violet;
}
