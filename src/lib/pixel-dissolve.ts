// Shared pixel-dissolve animation for the preloader exit and page
// transitions. Blocks appear/clear in ordered-dither (Bayer) sequence with a
// touch of jitter — the same visual language as the footer's pixel hills.

const BAYER = [
  [0, 8, 2, 10],
  [12, 4, 14, 6],
  [3, 11, 1, 9],
  [15, 7, 13, 5],
];

const CELL = 28;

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
  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(w * dpr);
  canvas.height = Math.floor(h * dpr);
  const ctx = canvas.getContext("2d");
  if (!ctx) return null;
  ctx.scale(dpr, dpr);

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
  // Receives a repaint fn that re-fills the canvas in `color` and replays the
  // cells drawn so far — used to re-colour a running dissolve when the theme
  // flips mid-animation.
  onStart?: (repaint: (color: string) => void) => (() => void) | void,
): Promise<void> {
  return new Promise((resolve) => {
    const { ctx, cols, order, cell } = grid;
    const total = order.length;
    let done = 0;
    const start = performance.now();

    const cleanup = onStart?.((color) => {
      ctx.fillStyle = color;
      ctx.fillRect(0, 0, grid.cols * cell, grid.rows * cell);
      for (let i = 0; i < done; i++) {
        const idx = order[i];
        drawCell(ctx, (idx % cols) * cell, Math.floor(idx / cols) * cell);
      }
    });

    const finish = () => {
      cleanup?.();
      resolve();
    };

    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const target = Math.floor(t * total);
      while (done < target) {
        const idx = order[done++];
        drawCell(ctx, (idx % cols) * cell, Math.floor(idx / cols) * cell);
      }
      if (t < 1) {
        requestAnimationFrame(tick);
      } else {
        finish();
      }
    };
    requestAnimationFrame(tick);
  });
}

/** Fill the canvas block-by-block until fully covered. */
export function pixelCover(
  canvas: HTMLCanvasElement,
  duration = 260,
  color = getBgColor(),
): Promise<void> {
  const grid = prepareGrid(canvas);
  if (!grid) return Promise.resolve();
  grid.ctx.fillStyle = color;
  return animateCells(grid, duration, (ctx, x, y) => {
    ctx.fillRect(x, y, CELL + 0.5, CELL + 0.5);
  });
}

/** Start fully covered, then clear block-by-block to reveal the page. */
export function pixelUncover(
  canvas: HTMLCanvasElement,
  duration = 420,
  color = getBgColor(),
): Promise<void> {
  const grid = prepareGrid(canvas);
  if (!grid) return Promise.resolve();
  grid.ctx.fillStyle = color;
  grid.ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
  return animateCells(grid, duration, (ctx, x, y) => {
    ctx.clearRect(x, y, CELL + 0.5, CELL + 0.5);
  });
}

export function clearCanvas(canvas: HTMLCanvasElement) {
  const ctx = canvas.getContext("2d");
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

/**
 * Cover an element with a bg-colored canvas overlay, ready for a later
 * dissolveCover(). The element must be positioned (relative/absolute).
 *
 * While it waits, the cover is painted by CSS (`var(--color-bg)`) rather than
 * into the bitmap, so a theme switch before the reveal recolours it for free.
 */
export function coverElement(el: HTMLElement): HTMLCanvasElement | null {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return null;

  const canvas = document.createElement("canvas");
  canvas.setAttribute("aria-hidden", "true");
  canvas.style.cssText =
    "position:absolute;inset:0;width:100%;height:100%;z-index:4;pointer-events:none;background:var(--color-bg);";
  el.appendChild(canvas);

  const dpr = window.devicePixelRatio || 1;
  canvas.width = Math.floor(rect.width * dpr);
  canvas.height = Math.floor(rect.height * dpr);
  if (!canvas.getContext("2d")) {
    canvas.remove();
    return null;
  }
  return canvas;
}

/** Dissolve a cover created by coverElement(), removing it when done. */
export function dissolveCover(
  canvas: HTMLCanvasElement,
  duration = 600,
  cell = 18,
): Promise<void> {
  const rect = canvas.getBoundingClientRect();
  const grid = prepareGridFor(canvas, rect.width, rect.height, cell);
  if (!grid) {
    canvas.remove();
    return Promise.resolve();
  }
  // Hand painting over to the bitmap with the colour that's current *now* —
  // the CSS background would otherwise show through every cleared cell.
  grid.ctx.fillStyle = getBgColor();
  grid.ctx.fillRect(0, 0, rect.width, rect.height);
  canvas.style.background = "none";

  return animateCells(
    grid,
    duration,
    (ctx, x, y) => {
      ctx.clearRect(x, y, cell + 0.5, cell + 0.5);
    },
    (repaint) => onThemeChange(() => repaint(getBgColor())),
  ).then(() => {
    canvas.remove();
  });
}

/** Run `cb` whenever the theme class on <html> changes. Returns an unsubscribe. */
function onThemeChange(cb: () => void): () => void {
  const observer = new MutationObserver(cb);
  observer.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ["class"],
  });
  const media = window.matchMedia("(prefers-color-scheme: dark)");
  media.addEventListener("change", cb);
  return () => {
    observer.disconnect();
    media.removeEventListener("change", cb);
  };
}
