# Original User Request

## Initial Request — 2026-06-16T09:26:16Z

Enhance the design and performance of the personal portfolio website uwe.rw, incorporating a high-fidelity interactive Conway's Game of Life background in the Hero section seeded with "UWE" using gold and navy colors, optimizing for smooth 60fps performance and responsive design.

Working directory: /home/rca/projects/personal/uwe.rw
Integrity mode: development

## Requirements

### R1. Interactive "Game of Life" Hero Canvas
- Create a high-performance `<canvas>` background in the Hero section running Conway's Game of Life.
- Seed the simulation on load with a pattern spelling "UWE" at the center.
- Render cells with soft glowing borders and fade-out trails. Introduce a 3D-like parallax shift of the grid based on cursor movement.
- Make the simulation interactive: moving the mouse over the canvas spawns new cells at the cursor position, and clicking triggers a burst of active cells.
- Style cell colors by age: newborn cells start in Navy (`#1B487B`), transitioning to a glowing Gold (`#F4D619` or `#E5C100`) as they survive multiple ticks.
- Ensure full compatibility with the dark/light mode toggle.

### R2. Design & Motion Polish
- Refine the design, typography, spacing, and micro-interactions of the existing website components (Navbar, Hero profile image shift, SelectedWorks, Services, About, Blogs, Footer) to feel more premium, aligned, and polished.
- Ensure all hover and transition states are smooth, satisfying, and modern.

### R3. Performance Optimization
- Optimize rendering pipelines: use requestAnimationFrame, throttle mouse event handlers, and use lightweight canvas state updates to ensure a steady 60fps.
- Verify page performance and visual responsiveness.

## Verification Resources
- Project has no automated test suite yet; rely on `pnpm astro check` and `pnpm build` plus manual smoke tests in `pnpm dev` and `pnpm preview`.

## Acceptance Criteria

### Automated Checks
- [ ] `pnpm astro check` succeeds with zero errors.
- [ ] `pnpm build` succeeds with zero errors.

### Visual Design & Interactive Hero
- [ ] Conway's Game of Life simulation initializes with a clear "UWE" seed pattern in the center.
- [ ] Newborn cells render in Navy; surviving cells transition to Gold.
- [ ] Mouse movement over the Hero area spawns active cells under the cursor.
- [ ] Clicking on the Hero area creates a ripple/burst of newborn cells.
- [ ] The canvas grid shifts slightly with cursor movement to create a 3D parallax depth effect.
- [ ] The canvas is fully responsive and supports dark/light mode color switching.

### Design Polish & Performance
- [ ] Layout, alignment, and hover effects feel polished and premium.
- [ ] Canvas rendering and animations run smoothly at 60fps without stuttering.
