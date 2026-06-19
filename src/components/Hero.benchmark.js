import fs from 'fs';
import path from 'path';
import { performance } from 'perf_hooks';

// 1. Read Hero.astro and extract the GameOfLife class
const heroAstroPath = path.resolve('src/components/Hero.astro');
const fileContent = fs.readFileSync(heroAstroPath, 'utf8');

// Find the GameOfLife class definition inside the <script> block
const classMatch = fileContent.match(/class GameOfLife[\s\S]+?\n  \}\n\s*(?=function updateTime)/) || fileContent.match(/class GameOfLife[\s\S]+?\}\n\s*\}\n/);
if (!classMatch) {
  console.error("Failed to find GameOfLife class in Hero.astro");
  process.exit(1);
}

let classCode = classMatch[0];

// Strip TypeScript annotations
classCode = classCode.replace(/^\s*[a-zA-Z0-9_]+!?:[^=;\n]+;/gm, '');
classCode = classCode.replace(/\(([^)]+)\)/g, (match, p1) => {
  return '(' + p1.replace(/:[^,)]+/g, '') + ')';
});
classCode = classCode.replace(/!;/g, ';').replace(/!\)/g, ')').replace(/\s+as\s+[a-zA-Z0-9_]+/g, '');

// Mock DOM & canvas environment for benchmarking JS overhead
class MockCanvas {
  constructor(width, height) {
    this.clientWidth = width;
    this.clientHeight = height;
    this.width = width;
    this.height = height;
  }
  getContext() {
    return new MockContext(this);
  }
}

class MockContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.fillStyle = '';
    this.strokeStyle = '';
    this.lineWidth = 0;
  }
  restore() {}
  save() {}
  scale() {}
  clearRect() {}
  fillRect() {}
  strokeRect() {}
  beginPath() {}
  rect() {}
  roundRect() {}
  fill() {}
  stroke() {}
}

globalThis.window = {
  devicePixelRatio: 2,
  matchMedia: () => ({ matches: false, addEventListener: () => {}, removeEventListener: () => {} })
};
globalThis.document = {
  documentElement: {
    classList: {
      contains: () => false
    }
  }
};
globalThis.requestAnimationFrame = () => 0;
globalThis.cancelAnimationFrame = () => {};

let GameOfLife;
try {
  const evalString = `(function() { 
    ${classCode}
    return GameOfLife;
  })()`;
  GameOfLife = eval(evalString);
} catch (err) {
  console.error("Failed to parse and evaluate GameOfLife class for benchmark:", err);
  process.exit(1);
}

console.log("=== GAME OF LIFE PERFORMANCE BENCHMARK ===");

// We will simulate 3 resolutions: 1080p, 1440p (2K), and 4K
const resolutions = [
  { name: '1080p', width: 1920, height: 1080 },
  { name: '1440p (2K)', width: 2560, height: 1440 },
  { name: '4K', width: 3840, height: 2160 }
];

resolutions.forEach(res => {
  console.log(`\nResolution: ${res.name} (${res.width}x${res.height})`);
  const canvas = new MockCanvas(res.width, res.height);
  const game = new GameOfLife(canvas);
  
  console.log(`Grid size: ${game.cols} cols x ${game.rows} rows (${game.grid.length} cells)`);
  
  // 1. Benchmark step() computation under full/heavy grid load
  // Fill 30% of the grid with active cells randomly
  game.grid.fill(0);
  for (let i = 0; i < game.grid.length; i++) {
    if (Math.random() < 0.3) {
      game.grid[i] = 1;
      game.ageGrid[i] = Math.floor(Math.random() * 8) + 1;
      game.trailGrid[i] = Math.random();
    }
  }
  
  // Benchmark step()
  let totalStepTime = 0;
  const iterations = 50;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.step();
    const t1 = performance.now();
    totalStepTime += (t1 - t0);
  }
  const avgStepTime = totalStepTime / iterations;
  console.log(`Average step() execution time: ${avgStepTime.toFixed(3)} ms`);
  
  // 2. Benchmark updateTrails()
  let totalTrailTime = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.updateTrails();
    const t1 = performance.now();
    totalTrailTime += (t1 - t0);
  }
  const avgTrailTime = totalTrailTime / iterations;
  console.log(`Average updateTrails() execution time: ${avgTrailTime.toFixed(3)} ms`);
  
  // 3. Benchmark draw() (pure JS overhead with mock canvas)
  // Set trails to positive values so they are actually processed for drawing
  let activeTrailsCount = 0;
  for (let i = 0; i < game.grid.length; i++) {
    if (Math.random() < 0.3) {
      game.trailGrid[i] = 0.8;
      activeTrailsCount++;
    } else {
      game.trailGrid[i] = 0.0;
    }
  }
  
  let totalDrawTime = 0;
  for (let i = 0; i < iterations; i++) {
    const t0 = performance.now();
    game.draw();
    const t1 = performance.now();
    totalDrawTime += (t1 - t0);
  }
  const avgDrawTime = totalDrawTime / iterations;
  console.log(`Average draw() JS/Mock execution time (${activeTrailsCount} active trails): ${avgDrawTime.toFixed(3)} ms`);
  console.log(`Total JS frame processing time (updateTrails + draw): ${(avgTrailTime + avgDrawTime).toFixed(3)} ms`);
  
  // Estimate canvas drawing overhead:
  // At 60fps, the budget for a frame is 16.67ms.
  // The browser needs to handle layout, paint, composite, and other scripts.
  // The JS engine budget for a smooth 60fps is generally recommended to be < 10ms.
});
