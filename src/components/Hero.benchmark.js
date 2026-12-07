import fs from "node:fs";
import path from "node:path";
import { performance } from "node:perf_hooks";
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
    throw new Error(`Unsupported import in benchmark loader: ${specifier}`);
  };

  new Function("exports", "require", "module", outputText)(
    mod.exports,
    localRequire,
    mod,
  );
  moduleCache.set(abs, mod.exports);
  return mod.exports;
}

function setupGlobals() {
  globalThis.window = {
    devicePixelRatio: 2,
    matchMedia: () => ({
      matches: false,
      addEventListener: () => {},
      removeEventListener: () => {},
    }),
    addEventListener: () => {},
    removeEventListener: () => {},
    setTimeout: () => 1,
    clearTimeout: () => {},
  };
  globalThis.document = {
    documentElement: {
      classList: {
        contains: () => false,
      },
    },
  };
  globalThis.getComputedStyle = () => ({
    getPropertyValue: () => "",
  });
  globalThis.requestAnimationFrame = () => 1;
  globalThis.cancelAnimationFrame = () => {};
  globalThis.MutationObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.IntersectionObserver = class {
    observe() {}
    disconnect() {}
  };
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  };
}

function makeMockCanvas(width, height) {
  const ctx = {
    setTransform: () => {},
    clearRect: () => {},
    fillRect: () => {},
    fillStyle: "",
  };
  return {
    clientWidth: width,
    clientHeight: height,
    width: 0,
    height: 0,
    getContext: () => ctx,
    getBoundingClientRect: () => ({
      left: 0,
      top: 0,
      width,
      height,
      right: width,
      bottom: height,
    }),
  };
}

setupGlobals();
const { GameOfLife } = loadTsModule("src/lib/game-of-life.ts");
const { mountPortraitField } = loadTsModule("src/lib/portrait-field.ts");

console.log("=== GAME OF LIFE & PORTRAIT FIELD BENCHMARK ===");

const resolutions = [
  { name: "1080p", width: 1920, height: 1080 },
  { name: "1440p (2K)", width: 2560, height: 1440 },
  { name: "4K", width: 3840, height: 2160 },
];

for (const res of resolutions) {
  console.log(`\nGameOfLife Resolution: ${res.name} (${res.width}x${res.height})`);
  const game = new GameOfLife(makeMockCanvas(res.width, res.height));
  console.log(`Grid size: ${game.cols} cols x ${game.rows} rows (${game.grid.length} cells)`);

  game.clearGrid();
  for (let i = 0; i < game.grid.length; i++) {
    if (Math.random() < 0.3) {
      game.grid[i] = 1;
      game.toneGrid[i] = i & 0xff;
      game.levelGrid[i] = 14;
    }
  }

  const iterations = 50;
  let totalStep = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.stepGeneration();
    totalStep += performance.now() - t0;
  }

  let totalTrails = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.stepTrails(1);
    totalTrails += performance.now() - t0;
  }

  let totalDraw = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.draw();
    totalDraw += performance.now() - t0;
  }

  const avgStep = totalStep / iterations;
  const avgTrails = totalTrails / iterations;
  const avgDraw = totalDraw / iterations;

  console.log(`Average stepGeneration(): ${avgStep.toFixed(3)} ms`);
  console.log(`Average stepTrails(): ${avgTrails.toFixed(3)} ms`);
  console.log(`Average draw(): ${avgDraw.toFixed(3)} ms`);
  console.log(`Total JS frame processing: ${(avgStep + avgTrails + avgDraw).toFixed(3)} ms`);
}

for (const vp of [
  { name: "Desktop 1440x900", width: 1440, height: 900 },
  { name: "Mobile 390x844", width: 390, height: 844 },
]) {
  const host = {
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
  const field = mountPortraitField(makeMockCanvas(vp.width, vp.height), host);
  const t0 = performance.now();
  const iterations = 25;
  for (let i = 0; i < iterations; i++) {
    field.relayout();
  }
  const avg = (performance.now() - t0) / iterations;
  field.dispose();
  console.log(`\nPortraitField ${vp.name}: ${avg.toFixed(3)} ms avg relayout+draw`);
}
