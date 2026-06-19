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
// Strip class property types like "canvas: HTMLCanvasElement;" or "grid!: Uint8Array;"
classCode = classCode.replace(/^\s*[a-zA-Z0-9_]+!?:[^=;\n]+;/gm, '');

// Strip typescript parameter type annotations like "(canvas: HTMLCanvasElement)" -> "(canvas)"
classCode = classCode.replace(/\(([^)]+)\)/g, (match, p1) => {
  return '(' + p1.replace(/:[^,)]+/g, '') + ')';
});

// Strip non-null assertion operators like "!)" or "!;"
classCode = classCode.replace(/!;/g, ';').replace(/!\)/g, ')').replace(/\s+as\s+[a-zA-Z0-9_]+/g, '');

// Mock DOM & canvas environment
class MockCanvas {
  constructor(width = 800, height = 600) {
    this.clientWidth = width;
    this.clientHeight = height;
    this.width = width;
    this.height = height;
    this.getContextCalled = false;
    this.scaleCalled = false;
    this.scaleX = 1;
    this.scaleY = 1;
  }

  getContext(type, options) {
    this.getContextCalled = true;
    return new MockContext(this);
  }
}

class MockContext {
  constructor(canvas) {
    this.canvas = canvas;
    this.fillStyle = '';
    this.strokeStyle = '';
    this.lineWidth = 0;
    this.rects = [];
    this.cleared = false;
  }

  restore() {}
  save() {}
  scale(sx, sy) {
    this.canvas.scaleX = sx;
    this.canvas.scaleY = sy;
    this.canvas.scaleCalled = true;
  }
  clearRect(x, y, w, h) {
    this.cleared = true;
  }
  fillRect(x, y, w, h) {
    this.rects.push({ type: 'fill', x, y, w, h, style: this.fillStyle });
  }
  strokeRect(x, y, w, h) {
    this.rects.push({ type: 'stroke', x, y, w, h, style: this.strokeStyle });
  }
}

// Set up global mocks for the class execution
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

// Evaluate the GameOfLife class in this context
let GameOfLife;
try {
  // We wrap it in an IIFE returning the class to assign it
  const evalString = `(function() { 
    ${classCode}
    return GameOfLife;
  })()`;
  GameOfLife = eval(evalString);
} catch (err) {
  console.error("Failed to parse and evaluate GameOfLife class:", err);
  console.error("Processed code excerpt:\n", classCode.slice(0, 1000));
  process.exit(1);
}

// 2. Define our test suite
const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test('Initialization and grid sizes', () => {
  const canvas = new MockCanvas(120, 120); // 120x120 pixels
  const game = new GameOfLife(canvas);
  
  // Cell size is 16. cols = Math.ceil(width / cellSize) = 8. rows = Math.ceil(height / cellSize) = 8.
  if (game.cols !== 8) throw new Error(`Expected 8 cols, got ${game.cols}`);
  if (game.rows !== 8) throw new Error(`Expected 8 rows, got ${game.rows}`);
  if (game.grid.length !== 64) throw new Error(`Expected grid of 64 cells, got ${game.grid.length}`);
});

test('Underpopulation rule (cell dies with < 2 neighbors)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // Clear the seeded UWE for testing
  game.grid.fill(0);
  
  // Set cell at (5, 5) alive with 0 neighbors
  game.grid[5 * game.cols + 5] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 0) {
    throw new Error('Live cell with 0 neighbors should die');
  }

  // Set cell at (5, 5) alive with 1 neighbor
  game.grid.fill(0);
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 0) {
    throw new Error('Live cell with 1 neighbor should die');
  }
});

test('Survival rule (cell survives with 2 or 3 neighbors)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // 2 neighbors
  game.grid.fill(0);
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 1) {
    throw new Error('Live cell with 2 neighbors should survive');
  }

  // 3 neighbors
  game.grid.fill(0);
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 1) {
    throw new Error('Live cell with 3 neighbors should survive');
  }
});

test('Overpopulation rule (cell dies with > 3 neighbors)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // 4 neighbors
  game.grid.fill(0);
  game.grid[5 * game.cols + 5] = 1;
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.grid[6 * game.cols + 5] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 0) {
    throw new Error('Live cell with 4 neighbors should die');
  }
});

test('Reproduction rule (dead cell becomes alive with exactly 3 neighbors)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // 3 neighbors
  game.grid.fill(0);
  // (5,5) is dead
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.grid[4 * game.cols + 5] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 1) {
    throw new Error('Dead cell with exactly 3 neighbors should become alive');
  }

  // 2 neighbors (should stay dead)
  game.grid.fill(0);
  game.grid[5 * game.cols + 6] = 1;
  game.grid[5 * game.cols + 4] = 1;
  game.step();
  
  if (game.grid[5 * game.cols + 5] !== 0) {
    throw new Error('Dead cell with 2 neighbors should stay dead');
  }
});

test('Border wrapping (toroidal topology)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  const lastCol = game.cols - 1;
  const lastRow = game.rows - 1;
  
  // Set cell at (0, 0) dead, and three neighbors wrapping around
  game.grid.fill(0);
  game.grid[0 * game.cols + lastCol] = 1; // wrapping x left
  game.grid[lastRow * game.cols + 0] = 1; // wrapping y top
  game.grid[lastRow * game.cols + lastCol] = 1; // wrapping diagonal
  
  // (0,0) should have exactly these 3 neighbors wrapping around
  const neighbors = game.countNeighbors(0, 0);
  if (neighbors !== 3) {
    throw new Error(`Expected 3 neighbors at (0,0) due to wrapping, got ${neighbors}`);
  }
  
  game.step();
  if (game.grid[0 * game.cols + 0] !== 1) {
    throw new Error('Dead cell at (0,0) with 3 wrapped neighbors should become alive');
  }
});

test('Cell aging logic', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // Spawn a stable 2x2 block to avoid deaths
  game.grid.fill(0);
  game.ageGrid.fill(0);
  
  // (3,3), (3,4), (4,3), (4,4)
  const blockIdxs = [
    3 * game.cols + 3,
    3 * game.cols + 4,
    4 * game.cols + 3,
    4 * game.cols + 4
  ];
  
  blockIdxs.forEach(idx => {
    game.grid[idx] = 1;
    game.ageGrid[idx] = 1;
  });
  
  // Step once
  game.step();
  blockIdxs.forEach(idx => {
    if (game.grid[idx] !== 1) throw new Error('Block cell died unexpectedly');
    if (game.ageGrid[idx] !== 2) throw new Error(`Expected age 2, got ${game.ageGrid[idx]}`);
  });
  
  // Step 105 more times. Age should cap at 100.
  for (let i = 0; i < 105; i++) {
    game.step();
  }
  
  blockIdxs.forEach(idx => {
    if (game.ageGrid[idx] !== 100) {
      throw new Error(`Expected age to cap at 100, got ${game.ageGrid[idx]}`);
    }
  });
});

test('Trail decay logic', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  game.grid.fill(0);
  game.trailGrid.fill(0);
  
  // Make (5, 5) alive.
  const idx = 5 * game.cols + 5;
  game.grid[idx] = 1;
  
  // Running updateTrails should increase trail value
  game.updateTrails();
  if (Math.abs(game.trailGrid[idx] - 0.15) > 0.0001) {
    throw new Error(`Expected trail to increase to 0.15, got ${game.trailGrid[idx]}`);
  }
  
  // Make (5,5) dead
  game.grid[idx] = 0;
  game.updateTrails();
  // It should decay by decayRate (0.04)
  const expectedTrail = 0.15 - 0.04;
  if (Math.abs(game.trailGrid[idx] - expectedTrail) > 0.0001) {
    throw new Error(`Expected trail to decay to ${expectedTrail}, got ${game.trailGrid[idx]}`);
  }
});

test('Mouse interactions (spawnCluster and spawnBurst)', () => {
  const canvas = new MockCanvas(120, 120);
  const game = new GameOfLife(canvas);
  
  // Test spawnCluster
  game.grid.fill(0);
  game.spawnCluster(5, 5);
  
  // Check that at least some cells around (5,5) are activated
  let activeInCluster = 0;
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -1; dx <= 1; dx++) {
      if (game.grid[(5 + dy) * game.cols + (5 + dx)] === 1) {
        activeInCluster++;
      }
    }
  }
  if (activeInCluster === 0) {
    throw new Error('spawnCluster failed to spawn any cells');
  }

  // Test spawnBurst
  game.grid.fill(0);
  game.spawnBurst(5, 5);
  
  // Check that cells up to distance 5 are activated
  let activeInBurst = 0;
  for (let dy = -5; dy <= 5; dy++) {
    for (let dx = -5; dx <= 5; dx++) {
      if (dx*dx + dy*dy <= 25) {
        if (game.grid[(5 + dy) * game.cols + (5 + dx)] === 1) {
          activeInBurst++;
        }
      }
    }
  }
  if (activeInBurst === 0) {
    throw new Error('spawnBurst failed to spawn any cells');
  }
});

// 3. Run all tests
console.log('Running Conway\'s Game of Life tests...');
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

if (failed) {
  process.exit(1);
} else {
  console.log('All tests passed successfully!');
  process.exit(0);
}
