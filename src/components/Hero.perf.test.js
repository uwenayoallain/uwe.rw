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
    throw new Error(`Unsupported import in perf test loader: ${specifier}`);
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

function makeMockHost() {
  return {
    querySelector: () => null,
    addEventListener: () => {},
    removeEventListener: () => {},
  };
}

setupGlobals();
const { GameOfLife } = loadTsModule("src/lib/game-of-life.ts");
const { mountPortraitField } = loadTsModule("src/lib/portrait-field.ts");

const golCanvas = makeMockCanvas(1920, 1080);
const game = new GameOfLife(golCanvas);

for (let i = 0; i < game.grid.length; i++) {
  if (Math.random() < 0.3) {
    game.grid[i] = 1;
    game.toneGrid[i] = i & 0xff;
    game.levelGrid[i] = 14;
  }
}

const golIterations = 500;
const golStart = performance.now();
for (let i = 0; i < golIterations; i++) {
  game.stepGeneration();
  game.stepTrails(1);
  game.draw();
}
const golDuration = performance.now() - golStart;
const golAvg = golDuration / golIterations;

const portraitCanvas = makeMockCanvas(1440, 900);
const field = mountPortraitField(portraitCanvas, makeMockHost());
const portraitIterations = 30;
const portraitStart = performance.now();
for (let i = 0; i < portraitIterations; i++) {
  field.relayout();
}
const portraitDuration = performance.now() - portraitStart;
const portraitAvg = portraitDuration / portraitIterations;
field.dispose();

console.log("=================================================");
console.log("Canvas Performance Verification");
console.log(
  `GameOfLife 1920x1080 (${game.cols}x${game.rows} = ${game.grid.length} cells): ${golAvg.toFixed(3)}ms avg (${(1000 / golAvg).toFixed(1)} fps)`,
);
console.log(
  `PortraitField 1440x900 (${portraitIterations} frames): ${portraitAvg.toFixed(3)}ms avg`,
);
console.log("=================================================");

if (golAvg < 16.67 && portraitAvg < 16.67) {
  console.log("VERDICT: PASS (both under 16.67ms per frame budget)");
  process.exit(0);
} else {
  console.log("VERDICT: FAIL (exceeds 16.67ms per frame budget)");
  process.exit(1);
}
