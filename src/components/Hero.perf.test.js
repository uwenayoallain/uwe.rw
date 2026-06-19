// src/components/Hero.perf.test.js
// Verification of performance and simulated 1080p load for Conway's Game of Life Canvas in Hero.astro

import fs from 'fs';
import path from 'path';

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

// Strip TypeScript annotations to make it plain JS
classCode = classCode.replace(/^\s*[a-zA-Z0-9_]+!?:[^=;\n]+;/gm, '');
classCode = classCode.replace(/\(([^)]+)\)/g, (match, p1) => {
  return '(' + p1.replace(/:[^,)]+/g, '') + ')';
});
classCode = classCode.replace(/!;/g, ';').replace(/!\)/g, ')').replace(/\s+as\s+[a-zA-Z0-9_]+/g, '');

// Set up global mocks for the class execution
globalThis.window = {
  devicePixelRatio: 2
};
globalThis.document = {
  documentElement: {
    classList: {
      contains: () => false
    }
  }
};

let GameOfLife;
try {
  const evalString = `(function() { 
    ${classCode}
    return GameOfLife;
  })()`;
  GameOfLife = eval(evalString);
} catch (err) {
  console.error("Failed to parse and evaluate GameOfLife class:", err);
  process.exit(1);
}

// Simulated 1920x1080 canvas
const mockCanvas = {
  clientWidth: 1920,
  clientHeight: 1080,
  width: 0,
  height: 0,
  getContext: () => ({
    save: () => {},
    restore: () => {},
    scale: () => {},
    clearRect: () => {},
    fillRect: () => {},
    strokeRect: () => {},
    beginPath: () => {},
    rect: () => {},
    roundRect: () => {},
    fill: () => {},
    stroke: () => {},
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 0
  })
};

const game = new GameOfLife(mockCanvas);

// Seed with random noise so there's active computation and render load
for (let i = 0; i < game.grid.length; i++) {
  if (Math.random() < 0.3) {
    game.grid[i] = 1;
    game.ageGrid[i] = Math.floor(Math.random() * 10) + 1;
    game.trailGrid[i] = Math.random();
  }
}

const iterations = 500;
const start = performance.now();

for (let i = 0; i < iterations; i++) {
  game.step();
  game.updateTrails();
  game.draw();
}

const end = performance.now();
const duration = end - start;
const avgFrameTime = duration / iterations;
const simulatedFps = 1000 / avgFrameTime;

console.log("=================================================");
console.log("Conway's Game of Life Performance Verification");
console.log(`Resolution: 1920x1080 (Grid: ${game.cols}x${game.rows} = ${game.grid.length} cells)`);
console.log(`Total time for ${iterations} frames: ${duration.toFixed(2)}ms`);
console.log(`Average execution time per frame: ${avgFrameTime.toFixed(3)}ms`);
console.log(`Simulated Maximum Framerate: ${simulatedFps.toFixed(1)} fps`);
console.log("=================================================");

if (avgFrameTime < 16.67) {
  console.log("VERDICT: PASS (under 16.67ms per frame budget)");
  process.exit(0);
} else {
  console.log("VERDICT: FAIL (exceeds 16.67ms per frame budget)");
  process.exit(1);
}
