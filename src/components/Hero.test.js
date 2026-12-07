import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const moduleCache = new Map();

function loadTsModule(filePath) {
  const abs = path.resolve(filePath);
  if (moduleCache.has(abs)) return moduleCache.get(abs);

  const source = fs.readFileSync(abs, "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    },
  });

  const mod = { exports: {} };
  moduleCache.set(abs, mod.exports);

  const localRequire = (specifier) => {
    const resolvedBase = path.resolve(path.dirname(abs), specifier);
    const tsTarget = fs.existsSync(`${resolvedBase}.ts`) ? `${resolvedBase}.ts` : resolvedBase;
    if (tsTarget.endsWith(".ts")) return loadTsModule(tsTarget);
    throw new Error(`Unsupported import in test loader: ${specifier}`);
  };

  new Function("exports", "require", "module", outputText)(
    mod.exports,
    localRequire,
    mod,
  );
  moduleCache.set(abs, mod.exports);
  return mod.exports;
}

class MockContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.fillStyle = "";
    this.rects = [];
    this.cleared = false;
  }

  setTransform() {}
  clearRect() {
    this.cleared = true;
  }
  fillRect(x, y, w, h) {
    this.rects.push({ x, y, w, h, style: this.fillStyle });
  }
}

class MockCanvas {
  constructor(width = 480, height = 360) {
    this.clientWidth = width;
    this.clientHeight = height;
    this.width = width;
    this.height = height;
    this.ctx = new MockContext(this);
  }

  getContext() {
    return this.ctx;
  }

  getBoundingClientRect() {
    return {
      left: 0,
      top: 0,
      width: this.clientWidth,
      height: this.clientHeight,
      right: this.clientWidth,
      bottom: this.clientHeight,
    };
  }
}

class MockHost {
  constructor() {
    this.listeners = new Map();
  }

  querySelector() {
    return null;
  }

  addEventListener(type, fn) {
    if (!this.listeners.has(type)) this.listeners.set(type, new Set());
    this.listeners.get(type).add(fn);
  }

  removeEventListener(type, fn) {
    this.listeners.get(type)?.delete(fn);
  }

  dispatch(type, event) {
    for (const fn of this.listeners.get(type) ?? []) {
      fn(event);
    }
  }
}

function setupGlobals() {
  const classSet = new Set();
  const observers = [];
  const windowListeners = new Map();

  globalThis.window = {
    devicePixelRatio: 2,
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
    addEventListener: (type, fn) => {
      if (!windowListeners.has(type)) windowListeners.set(type, new Set());
      windowListeners.get(type).add(fn);
    },
    removeEventListener: (type, fn) => {
      windowListeners.get(type)?.delete(fn);
    },
    setTimeout: () => 1,
    clearTimeout: () => {},
  };

  globalThis.document = {
    documentElement: {
      classList: {
        contains: (name) => classSet.has(name),
        add: (name) => classSet.add(name),
        remove: (name) => classSet.delete(name),
      },
    },
  };

  globalThis.getComputedStyle = () => ({
    getPropertyValue: (prop) => {
      const light = classSet.has("light");
      const map = light
        ? {
            "--pixel-ink": "#1A1A1A",
            "--pixel-gold": "#C9A80C",
            "--pixel-navy": "#1B487B",
            "--pixel-blush": "#D49A6A",
            "--pixel-violet": "#6D28D9",
          }
        : {
            "--pixel-ink": "#F3F3F3",
            "--pixel-gold": "#F4D619",
            "--pixel-navy": "#4C82C0",
            "--pixel-blush": "#EACAAF",
            "--pixel-violet": "#A78BFA",
          };
      return map[prop] || "";
    },
  });

  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};

  globalThis.MutationObserver = class {
    constructor(cb) {
      this.cb = cb;
      observers.push(this);
    }
    observe() {}
    disconnect() {
      this.disconnected = true;
    }
    trigger() {
      this.cb();
    }
  };

  globalThis.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };

  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };

  return { classSet, observers, windowListeners };
}

const env = setupGlobals();
const { GameOfLife, mountGameOfLife } = loadTsModule("src/lib/game-of-life.ts");
const { mountPortraitField } = loadTsModule("src/lib/portrait-field.ts");

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test("GameOfLife initialization, 12px grid sizing, and UWE seed", () => {
  const canvas = new MockCanvas(480, 360);
  const game = new GameOfLife(canvas);

  assert.equal(game.cellSize, 12);
  assert.equal(game.cols, 40);
  assert.equal(game.rows, 30);
  assert.equal(game.grid.length, 1200);

  const liveCount = game.grid.reduce((acc, v) => acc + v, 0);
  assert.ok(liveCount > 20, `Expected seeded UWE cells, got ${liveCount}`);
});

test("GameOfLife underpopulation rule (< 2 neighbors dies)", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));

  game.clearGrid();
  game.grid[5 * game.cols + 5] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 0);

  game.clearGrid();
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 0);
});

test("GameOfLife survival rule (2 or 3 neighbors survives)", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));

  game.clearGrid();
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 1);

  game.clearGrid();
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 1);
});

test("GameOfLife overpopulation rule (> 3 neighbors dies)", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));

  game.clearGrid();
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.grid[6 * game.cols + 5] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 0);
});

test("GameOfLife reproduction rule (dead cell with 3 neighbors lives)", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));

  game.clearGrid();
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 1);

  game.clearGrid();
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.stepGeneration();
  assert.equal(game.grid[5 * game.cols + 5], 0);
});

test("GameOfLife toroidal border wrapping", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));
  const lastCol = game.cols - 1;
  const lastRow = game.rows - 1;

  game.clearGrid();
  game.grid[lastCol] = 1;
  game.grid[lastRow * game.cols] = 1;
  game.grid[lastRow * game.cols + lastCol] = 1;

  assert.equal(game.countNeighbors(0, 0), 3);
  game.stepGeneration();
  assert.equal(game.grid[0], 1);
});

test("GameOfLife quantised Bayer trail decay and draw output", () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);

  game.clearGrid();
  const idx = 5 * game.cols + 5;
  game.grid[idx] = 1;
  game.stepTrails(1);
  assert.equal(game.levelGrid[idx], 10);

  game.grid[idx] = 0;
  game.stepTrails(1);
  assert.equal(game.levelGrid[idx], 8);

  canvas.ctx.rects.length = 0;
  game.draw();
  assert.ok(canvas.ctx.rects.length > 0, "Expected dither dots to be drawn");
  assert.equal(canvas.ctx.rects[0].w, 2);
  assert.equal(canvas.ctx.rects[0].h, 2);
});

test("GameOfLife pointer spawnTrail and spawnBurst", () => {
  const game = new GameOfLife(new MockCanvas(120, 120));

  game.clearGrid();
  game.spawnTrail(5, 5);
  assert.equal(game.grid[5 * game.cols + 5], 1);
  assert.equal(game.levelGrid[5 * game.cols + 5], 14);

  game.clearGrid();
  game.spawnBurst(5, 5);
  let active = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (game.grid[(5 + dy) * game.cols + (5 + dx)] === 1) active++;
    }
  }
  assert.ok(active >= 1);
});

test("mountGameOfLife attaches and cleans up host listeners", () => {
  const canvas = new MockCanvas(480, 360);
  const host = new MockHost();
  const dispose = mountGameOfLife(canvas, host);

  assert.equal(host.listeners.get("mousemove")?.size, 1);
  assert.equal(host.listeners.get("click")?.size, 1);

  dispose();
  assert.equal(host.listeners.get("mousemove")?.size, 0);
  assert.equal(host.listeners.get("click")?.size, 0);
});

test("mountPortraitField renders Bayer portrait, repaints on theme change, and disposes", () => {
  env.classSet.clear();
  const canvas = new MockCanvas(1440, 900);
  const host = new MockHost();
  const field = mountPortraitField(canvas, host);

  const darkRects = canvas.ctx.rects.length;
  assert.ok(darkRects > 1000, `Expected portrait dots on desktop canvas, got ${darkRects}`);

  env.classSet.add("light");
  canvas.ctx.rects.length = 0;
  env.observers.at(-1).trigger();
  const lightRects = canvas.ctx.rects.length;
  assert.ok(lightRects > 1000, `Expected light-mode portrait dots, got ${lightRects}`);

  const hasDarkInk = canvas.ctx.rects.some(
    (r) => r.style.startsWith("rgba(26,26,26") || r.style.startsWith("rgba(27,72,123"),
  );
  assert.ok(hasDarkInk, "Expected engraved ink/navy palette in light mode");

  host.dispatch("mousemove", { clientX: 900, clientY: 360 });
  host.dispatch("click", { clientX: 900, clientY: 360 });

  field.dispose();
  assert.equal(host.listeners.get("mousemove")?.size, 0);
  assert.equal(host.listeners.get("click")?.size, 0);
  env.classSet.clear();
});

console.log("Running GameOfLife and PortraitField tests...");
let failed = false;
for (const t of tests) {
  try {
    t.fn();
    console.log(`[PASS] ${t.name}`);
  } catch (err) {
    console.error(`[FAIL] ${t.name}`);
    console.error(err);
    failed = true;
  }
}

process.exit(failed ? 1 : 0);
