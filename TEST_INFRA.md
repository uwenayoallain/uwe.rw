# E2E Testing Infrastructure

This document outlines the testing architecture and components implemented to verify the interactive features, layouts, animations, and transitions of the `uwe.rw` portfolio.

## 1. Testing Framework: Playwright
We utilize **Playwright** as our primary E2E testing framework because of its:
- Native integration with Astro projects.
- Parallel execution capabilities.
- Robust cursor movement and click simulation APIs.
- Built-in headless execution support.
- Network routing/intercepting functionality.

### Configuration
The test configuration is defined in `playwright.config.ts`:
- **Test Directory**: `./tests`
- **Browsers**: Chromium (main browser target).
- **Execution**: Fully parallel with automatic web server start (`pnpm build && pnpm preview`) pointing to `http://localhost:4321`.
- **Retries**: 1 retry allowed on failure.
- **Trace**: Enabled on the first retry for visual debugging.

---

## 2. Advanced E2E Testing Techniques

### A. Network Interception (Formspree Mocking)
To prevent spamming the live Formspree endpoint (`https://formspree.io/f/mdkjrdgq`) during E2E test runs, Playwright's network routing API is used to intercept all `POST` requests targeting the form action.
- **Success mock**: Returns HTTP 200 with `{ "ok": true }`.
- **Failure mock**: Returns HTTP 500 with `{ "error": "Internal Server Error" }`.

### B. Pixel Color Extraction (Computed Styles & Screenshot Buffer Analysis)
To verify correct application of brand colors (Navy `#1B487B` and Gold `#F4D619`/`#E5C100`) across components, especially on the Conway's Game of Life `<canvas>` element:
- We capture screenshot buffers of target elements.
- Analyze the pixel buffer programmatically using `pngjs` to verify that exact RGB color pixels exist within a small tolerance boundary.

### C. Canvas Parallax Offset Verification
GSAP parallax transitions shift the Game of Life `<canvas>` element coordinate offsets on cursor mouse moves:
- E2E tests trigger cursor movements to exact positions.
- Inspect the inline `style` or computed `transform` matrix values on the `#hero-game-of-life` element to assert the coordinates have translated from `0`.

---

## 3. Scope and Coverage Boundaries
As defined in key constraints, the test suite operates entirely in opaque-box/E2E mode:
- **No changes to `src/` or `public/`**: Original source files are strictly read-only.
- **Test files isolated**: All tests reside under the `tests/` directory at the project root.
