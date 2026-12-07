# AGENTS.md: `uwe.rw` Agent Guide & Session Memory

This file is the primary architectural and design reference for AI agents working on **uwe.rw** (personal portfolio of **UWENAYO Alain Pacifique**, software developer in Kigali, Rwanda). Read this before making changes so every edit stays faithful to the site's visual language, motion system, and content integrity rules.

---

## 1. Core Philosophy & Content Rules

### Verifiable Truth Only ("No Invented Claims")
- **Every claim on the site must be checkable** against the repositories on disk under `/home/rca/projects/personal/` and public GitHub (`@uwenayoallain`).
- Project highlights, scale figures (`facts`), and tech stack lists in `src/data/projects.ts` must point to real, verifiable engineering in those repositories (e.g., line counts, route counts, test counts, benchmark audit numbers, SQL/worker architectures).
- Never invent statistics, job timelines, stock marketing taglines, or services that are not directly backed by shipped projects (`proof` slugs in `src/data/services.ts`).
- The core positioning is: **"Full-stack developer. I build web apps where the data is the hard part."**

### Single Source of Truth for Project & Service Data
- **`src/data/projects.ts`** drives:
  1. Home page (`SelectedWorks.astro`, filters by `featured: true`)
  2. Full work index (`src/pages/works.astro`, all projects)
  3. Project detail pages (`src/pages/projects/[slug].astro`)
  4. Services proof links (`src/pages/services.astro`)
  5. The interactive shell (`uwe.sh` in `src/pages/about.astro`) via `#about-term-data` inline JSON (`projects`, `project <n>`, `compare`, `timeline`, and the virtual `/works/<slug>.md` filesystem).
- **`src/data/services.ts`** drives both the home section (`Services.astro`) and `/services` (`src/pages/services.astro`).
- **Blog posts** live in `src/content/posts/*.mdx` (schema in `src/content.config.ts`). Posts default to `draft: true`. `src/config/site.ts` (`shouldShowPost`) shows drafts only in `import.meta.env.DEV` (labeled `Local draft`) and hides them in production builds. If no posts are visible, the `Writing` nav link and home section hide automatically.

---

## 2. Visual & Design Language ("Cinematic Dark-First + Ordered-Dither Pixel Craft")

The site pairs an editorial, high-contrast typographic layout with a cohesive **pixel / ordered-dither / architectural plate** craft system. Nothing is generic glass-and-gradients; every decorative or interactive detail speaks the same block-and-rail language:

### The Five-Ink Pixel Palette
Defined in `src/styles/variables.css` per theme and read by canvas modules via `src/lib/pixel-palette.ts`:
- `--pixel-ink`: `#F3F3F3` (dark) / `#1A1A1A` (light)
- `--pixel-gold`: `#F4D619` (dark) / `#C9A80C` (light), primary brand accent
- `--pixel-navy`: `#4C82C0` (dark, lifted) / `#1B487B` (light, brand navy)
- `--pixel-blush`: `#EACAAF` (dark) / `#D49A6A` (light)
- `--pixel-violet`: `#A78BFA` (dark) / `#6D28D9` (light)

### Structural Chrome & Layout Motifs
1. **Page Frame (`.page-frame` in `Layout.astro` & `global.css`)**:
   - Fixed full-height hairline vertical rails flanking the content column (`max-width: min(var(--container-width), 100% - 2 * var(--frame-gutter))`), with a 315deg diagonal hatch in the **right-hand gutter only**.
   - The footer (`z-index: 1`, `background: var(--color-bg)`) sits above the frame and background dust on its own ground.
2. **Drifting Pixel Rules (`--pixel-rule`) vs. Hairlines**:
   - The pixel rule is a row of 2px squares with a gold tick every 8th square that slowly drifts horizontally. It is an empty `<span class='pixel-rule'>` (`pixel-rule-top` for a top edge) inside a `position: relative` host that keeps a `2px` transparent border; the squares are drawn on the span's oversized `::before` from `--pixel-rule-tick` and `--pixel-rule-dot`, and the drift is a `transform` keyframe (`pixel-rule-drift` in `global.css`) that stays on the compositor. Do not drive it from a custom property on `:root`: that restyled the whole document every frame.
   - **Rule of restraint**: Reserve the pixel rule for section openers (`PageHero.astro`, home section headers, blog list rows), detail navigation dividers, and `Hero.astro`'s `.intro-wrapper` top rule (scoped under `.intro-wrapper` on desktop; `Hero.astro` has no `.gradient-orb` layer since `GridBackground.astro` owns `.ambient-navy`). Nav links use a solid `1.5px` underline (`::after`); cards, detail plates, facts ledgers, highlights, and form fields use **still 1px solid hairlines** (`var(--color-border)`). The marquee uses `--pixel-rule-static`.
3. **Indexed Ledgers & Eyebrows**:
   - Top-level pages open with `PageHero.astro` (`01 / Work`, `02 / Services`, `03 / About`, `04 / Writing`), matching home section eyebrows; `/404` opens with a monospace `404 / Not found` eyebrow above `404` rendered in `Jersey 25` (`--font-family-display`).
   - Lists, project highlights, facts (`<dl>` on `/projects/[slug]`, home `About.astro`, and the verifiable 4-row `<dl class="about-ledger">` pairing `/about`'s bio and profile image), contact form fields (`01 Name`, `02 Email`, `03 Message`), and footer social channels (`01` to `04`) use zero-padded monospace indices (`Space Grotesk`) and clean tabular alignment.
4. **Architectural Corners & Pill Affordances**:
   - Project card plates (`.project-image-container`), detail hero plates (`.hero-image-wrapper`), `.about-profile`, `.footer-form`, and the mobile nav drawer share sharp `2px` architectural corners (`border-radius: 2px`) and `1px solid var(--color-border)` hairlines with crisp accent borders on hover/focus instead of drop shadows.
   - Interactive action buttons and links (`All N projects`, `<- All work`, `Enable Cursor`, `esc`, `Send message`) share a `100px`-radius pill shape with subtle press feedback and explicit `:focus-visible` outlines. `Footer.astro` uses the unified uppercase monospace `Send message` pill CTA (`.submit-btn`) and a balanced `.copyright` + `Kigali, Rwanda` (`.footer-location`) colophon; `uwe.sh` styles `.term-close` (`esc`) as a matching `100px`-radius pill button.
5. **Navbar (`Navbar.astro`)**:
   - Full-width at top of page; condenses on scroll (`> 50px`) into a centered floating pill with `backdrop-filter: blur(16px)`, `1px solid var(--nav-border)`, and `var(--nav-shadow)`. Hides on downward scroll, reveals on upward scroll.
   - Desktop `.nav-link` hover animates text color and a solid `1.5px` `currentColor` underline (`::after`); the mobile drawer (`<= 768px`) uses `2px` architectural corners with `01..04` indices (`.nav-index`), hover arrows (`.nav-arrow`), and `Escape` restoring focus to `.menu-toggle`.

### Custom Pixel & Canvas Pieces
1. **Pixel Handwriting (`src/lib/pixel-hand.ts` + `.pixel-hand` in `global.css`)**:
   - Used on the Hero name (`Hero.astro`) and Footer CTA (`Bring the hard part` in `Footer.astro`).
   - Splits text via `SplitType` (`lines,words,chars`). The real DOM text stays `color: transparent` (preserving copy/paste, SEO, and screen readers), while one `<canvas class="pixel-hand-raster">` per line renders each letter of `Caveat Variable` into an offscreen buffer at a coarse grid (`CELLS_PER_EM = 20`), runs the edge alpha through a 4x4 Bayer ordered dither with a 1-cell navy shadow, and scales it up with `imageSmoothingEnabled = false`.
   - Each character gets deterministic per-index tilt and baseline lift.
   - **Interaction**: On hover (or tap on coarse pointers), a wave radiates outward from the pointer, resolving `cell` size down to `1` (clean handwriting) and coarsening back on leave. In the footer CTA, hovering individual letters also cycles `--name-ink` between `--pixel-gold` and `--pixel-navy`.
2. **Hero Ordered-Dither Portrait & Stepped Square Dither Trail (`src/lib/portrait-field.ts`, `src/data/portrait.ts`)**:
   - Generated by `scripts/portrait-grid.mjs /home/rca/Downloads/passport.png 216`: a `216x201` trimmed cell grid with two dedicated rasters (`PORTRAIT_ROWS_HEX` for dark mode illumination and `PORTRAIT_LIGHT_ROWS_HEX` for light mode engraved ink density).
   - Drawn still in `Hero.astro` (`#hero-portrait`) using an **8x8 Bayer ordered-dither matrix (`BAYER8`)** out of small uniform pixel squares:
     - **Dark mode**: Light dots (`navy`, `blush`, `gold`, `ink`) over `#030303`.
     - **Light mode**: Engraved duotone (`ink` `#1A1A1A` + `navy` `#1B487B`) Bayer dither over `#F9F9F9` paper so dark features (hair, brows, eyes, nostrils, lips) stay bold and highlights open cleanly to the paper ground.
   - **Eye-line anchoring**: On desktop (`>= 768px`), the bust sits on the right side with its eyes (`PORTRAIT_EYE_ROW`) vertically anchored to the first line of the hero name (`eyeLine` callback). On mobile (`< 768px`), it sits low and centered.
   - **Stepped Square Dither Trail**: Moving the cursor snaps to a discrete grid of `4x4`-dot square tiles (`TILE_CELLS = 4`) using square Chebyshev bounds (never circles or smooth gradients). Each trailed square steps down on a quantised `42ms` beat (`14 -> 12 -> 10 -> 8 -> 6 -> 4 -> 2 -> 0`) through `BAYER4[r & 3][c & 3] < level`.
3. **Conway's Game of Life (`src/lib/game-of-life.ts`)**:
   - Runs behind the bio section on `/about` (`#about-game-of-life`), seeded on load with the letters **U W E** at center.
   - Uses the exact same **stepped 4x4 Bayer dither square** language and scale as the Hero pointer trail (`DOT_PITCH = 3px`, `DOT_SIDE = 2px`, `TILE_DOTS = 4` -> `12px x 12px` square tiles made of `4x4` crisp `2px` dither dots).
   - Living cells hold a high Bayer level (`14`); when a cell dies, its level steps down on a quantised `45ms` beat (`14 -> 12 -> 10 -> 8 -> 6 -> 4 -> 2 -> 0`) through `BAYER4[dr][dc] < level` with zero rounded rects or smooth alpha blurs.
   - Pointer movement interpolates a tight 1-tile-wide trail (`spawnTrail`) and clicks stamp a `3x3`-tile square burst (`spawnBurst`). Pauses via `IntersectionObserver` when off-screen.
4. **Ordered-Dither Pixel Dissolves (`src/lib/pixel-dissolve.ts`)**:
   - Strictly used for full-page view-transition wipes and the preloader exit (`getBgColor`, `pixelCover`, `pixelUncover`, `clearCanvas`), honoring `prefers-reduced-motion: reduce`:
     - Uses a 4x4 Bayer matrix with slight jitter across `28px` cells (`140-220ms`), painted in `--color-bg` **without** a colored front so page transitions in `Layout.astro` (`#pixel-transition`) and `Preloader.astro` read as crisp cuts.
     - Element-level and terminal-line pixel dissolves are not used.
5. **Themed Inline SVG Covers (`src/components/covers/` + `src/lib/pixel-art.ts`)**:
   - The four portfolio applications (`TheEasyAppCover`, `ChessGodCover`, `TheRecordsAppCover`, `TheGreatCMSCover`) and blog cover (`HelloWorldCover`) are authored as minimal, sculptural Astro SVG components wrapped in `CoverFrame.astro` (`1280x800` viewBox, `preserveAspectRatio="xMidYMid meet"`).
   - **Calm Architectural Plate Rules**:
     - Do **not** replicate dense app UI chrome, dashboards, toolbars, or walls of text.
     - Every cover shares the same breathable stage: `#070709` dark / `#F4F4F5` light ground (`--cv-bg`), `#0E0E12` / `#FFFFFF` inner surfaces (`--cv-panel`), subtle `32px` grid, radial accent glow, four `12px` corner L-brackets + `4px` square corner markers, a shared left typographic anchor (`figure` in `--font-family-display`, `caption` in `--font-mono`, hairline at `y=416`), a bottom-left `[4px square] index / NAME` strip (`01 / THEEASYAPP` .. `04 / THEGREATCMS`), and **one clean high-level technical diagram** on the right with **zero** `+12px` offset shadows or beige paper tint.
   - Styled via `--cv-*` custom properties in `global.css` so light and dark themes render from the exact same drawing.
   - **Non-destructive choreography**: Every cover is 100% complete and legible when static and runs calm CSS motion when a `.cv-hover` card host is hovered/focused (`SelectedWorks.astro`, `/works`, `/blog`) or automatically on `.cv-live` hosts (`projects/[slug].astro`, `blog/[...slug].astro`, and `Blogs.astro` floating preview).
6. **Ambient Grid, Spotlight & Pixel Dust (`GridBackground.astro`)**:
   - Fixed `z-index: -1` layer with compositor-animated 100px grid lines (`translate3d`), a pointer-following radial spotlight (lerped in RAF, sleeping once converged), and a 24fps `<canvas class="pixel-dust">` where sparse 10px motes on an 18px grid fade in/out in quantised 8-step `sin^2` envelopes.
7. **Footer Signal Horizon (`Footer.astro`)**:
   - Five layered sine-wave ridges rendered onto a 9px dot-matrix grid (`7px` squares) in a single composited pass (`Float32Array` cell buffer, zero overdraw).
   - **Time-of-day tint**: Reads `new Date().getHours()` to blend a subtle wash into the navy/gold waves: blush at dawn (05:00-09:00), gold at dusk (17:00-21:00), deep navy at night (21:00-05:00).
   - **Cursor peak**: Columns under the pointer rise in quantised row steps (`Math.exp` Gaussian falloff). Pauses via `IntersectionObserver` when the footer is off-screen.
8. **`uwe.sh` Minimal Easter-Egg Shell (`src/pages/about.astro`)**:
   - Stays hidden as an Easter egg opened only via the subtle `>_` `.easter-egg-trigger` button below the bio on `/about` or by pressing backtick (`` ` ``) anywhere on `/about`.
   - Opens and closes with a fast CSS opacity/display transition (`200ms`, respecting `prefers-reduced-motion`, zero `pixel-dissolve`).
   - Framed by `.term-frame` (repeating the site's `.page-frame` vertical hairline rails and right-hand 315deg diagonal hatch), a clean `.term-topbar` (`uwe.sh` `~/uwe.rw` + `esc` exit pill), scrollback, and an inline `~/uwe.rw >` prompt with measured block cursor (`#about-term-cursor`), ghost autocomplete hint (`.term-ghost`), virtual directory tree (`ls`, `cd`, `cat`, `pwd`, `tree`, `open`), project inspection (`projects`, `project <n>`, `compare`, `timeline`), `skills`, `neofetch`, `theme light|dark|system`, `sudo`, tab completion, and history (no chip bars, separate composers, splash screens, or bottom status bars).
   - **Important DOM detail**: Reparented to `document.body` on init so transformed scroll-reveal ancestors do not trap `position: fixed`, and explicitly removed on cleanup.

---

## 3. Animation & View Transitions Lifecycle

The site uses Astro's `<ClientRouter />` (View Transitions), GSAP + `ScrollTrigger`, `Lenis` smooth scrolling, and `SplitType`. Stateful lifecycle coordination is critical:

1. **Execution Order on Navigation**:
   - `astro:before-preparation` -> `Layout.astro` runs `pixelCover(#pixel-transition, 140)` in parallel with the fetch of the next page, and swaps when both are done.
   - `astro:before-swap` -> Global `cleanupAnimations()` (`src/lib/animations.js`) and component cleanup handlers (`cleanupHero`, `cleanupNavbar`, `cleanupCursor`, `cleanupGrid`, `cleanupFooter`, `cleanupBlogs`, etc.) run. They **must** kill ScrollTriggers, revert `SplitType` instances, cancel RAF loops, disconnect observers, and remove window/document listeners.
   - `astro:page-load` -> Component scripts and `initAnimations()` run, and `Layout.astro` runs `pixelUncover(#pixel-transition, 220)`.
   - **Guard pattern**: Component scripts use a `lastBody` guard (`if (document.body === lastBody) return; lastBody = document.body;`) so initial load + `astro:page-load` never double-initialize on the same `<body>`.
   - **Important**: Component scripts register their own `ScrollTrigger` instances *before* `initAnimations()` runs. **Never** call `ScrollTrigger.getAll().forEach(t => t.kill())` inside `initAnimations()` (only in `cleanupAnimations()`).
2. **First Load vs. View Transition (`js` / `js-loaded`)**:
   - Inline `<head>` script adds `.js` to `<html>`. CSS `:root.js:not(.js-loaded) .fade-up` pre-hides `.fade-up` elements on first load to prevent FOUC.
   - If `#preloader` is active (first visit in `sessionStorage`), `initAnimations()` and `Hero.astro` wait for the custom `"preloader-complete"` event before starting entrance timelines.
   - Once `setupAnimations()` runs, `.js-loaded` is added to `<html>`. On subsequent view transitions, elements already in the viewport are shown immediately rather than re-animating from blank.
3. **Touch & Reduced Motion Safety**:
   - **Touch devices (`isTouchDevice()` / `(pointer: coarse)`)**: Lenis smooth scrolling, scrub parallax (`initProjectImageParallax`, hero parallax), custom cursor, and grid spotlight are **disabled** so native momentum scrolling stays smooth and aligned.
   - **Reduced motion (`prefers-reduced-motion: reduce`)**: Disables pixel wipes, drift animations, GSAP scroll entrances (immediately revealing `.fade-up` at full opacity; project/blog detail facts and prose are never scroll-revealed in any mode), and continuous canvas loops (rendering a single settled frame instead).
4. **Responsive Tiers**:
   - **Desktop (`>= 1025px`)**: Full fluid type scale, staggered even cards on home `SelectedWorks`, 2-column grids.
   - **Tablet (`769px-1024px`)**: Dedicated `@media (min-width: 769px) and (max-width: 1024px)` rules tighten container padding (`32px`), cap hero display type so `.indent` never clips, and remove card stagger.
   - **Mobile (`<= 768px`)**: Single-column grids, left-aligned stacked hero name (`margin-left: 0` on `.indent`), mobile nav drawer.

---

## 4. Theming System

- **Theme preference**: `system` (default), `light`, or `dark`, persisted in `localStorage.getItem("theme")`. `ThemeToggle.astro` renders a 2-icon dark/light button following OS `prefers-color-scheme` by default and toggling between `dark` and `light`.
- **Dark-first CSS**: `:root` in `src/styles/variables.css` defines the dark palette. Light mode activates via `:root.light` or `@media (prefers-color-scheme: light) { :root:not(.dark) { ... } }`.
- **Canvas & JS theme detection**: Always check both `.light` class and system preference when `.dark` is not set:
  ```ts
  const isLight =
    root.classList.contains("light") ||
    (!root.classList.contains("dark") && window.matchMedia("(prefers-color-scheme: light)").matches);
  ```
- **Live re-colouring**: Canvas components observe `<html class>` via `MutationObserver` and `matchMedia("(prefers-color-scheme: dark)")` so toggling the theme repaints canvases immediately without reload.

---

## 5. Project Structure & Key Files

```text
scripts/
└── portrait-grid.mjs        # Generates 216x201 dark/light Bayer portrait rasters in src/data/portrait.ts

src/
├── assets/                  # Authored raster images (profile light/dark variants)
├── components/
│   ├── covers/              # Inline themed SVG plates (CoverFrame + project/blog covers)
│   ├── About.astro          # Home about summary & checkable facts ledger
│   ├── Blogs.astro          # Home writing index with cursor-following .cv-live cover preview
│   ├── Cursor.astro         # Custom square pixel dot + rounded locking follower (opt-in via toggle)
│   ├── Footer.astro         # Pixel-hand CTA, Formspree form, flip links, Signal Horizon canvas
│   ├── GridBackground.astro # Drifting grid lines + pointer spotlight + 24fps pixel dust canvas
│   ├── Hero.astro           # Ordered-dither portrait canvas + pixel-hand name + entrance timeline
│   ├── Hero.test.js         # Unit & theme-repaint tests for GameOfLife and PortraitField
│   ├── Hero.perf.test.js    # Frame-budget performance test for GameOfLife and PortraitField
│   ├── Hero.benchmark.js    # Iteration timing benchmark for GameOfLife and PortraitField
│   ├── Marquee.astro        # Navy/gold ticker strip above footer
│   ├── Navbar.astro         # Scroll-condensing pill nav with blur(16px) backdrop & 1.5px link underlines
│   ├── PageHero.astro       # Shared top-level page header (eyebrow, title, subtitle, pixel rule)
│   ├── Preloader.astro      # Once-per-session word reveal + pixelUncover exit wipe
│   ├── SelectedWorks.astro  # Home featured projects grid (.cv-hover cards)
│   ├── Services.astro       # Home services ledger rows
│   └── ThemeToggle.astro    # Dark/light theme toggle button
├── config/site.ts           # Draft post visibility helper (shouldShowPost)
├── content/posts/           # MDX blog posts (schema in src/content.config.ts)
├── data/
│   ├── portrait.ts          # 216x201 dark/light hex rasters + PORTRAIT_EYE_ROW from scripts/portrait-grid.mjs
│   ├── post-covers.ts       # Maps blog post IDs to SVG cover components
│   ├── projects.ts          # Verified project metadata, highlights, facts, and cover components
│   └── services.ts          # Services and proof project slugs
├── layouts/Layout.astro     # Global shell, SEO, ClientRouter, .page-frame, #pixel-transition
├── lib/
│   ├── animations.js        # Global Lenis, ScrollTrigger, SplitType, fade-up, card stagger/glow parallax (no whole-section parallax)
│   ├── game-of-life.ts      # Conway's Game of Life canvas engine (used behind bio on /about)
│   ├── pixel-art.ts         # Build-time ASCII bitmap -> merged SVG <rect> helper for covers
│   ├── pixel-dissolve.ts    # Full-page & preloader ordered-dither canvas wipes (pixelCover/pixelUncover)
│   ├── pixel-hand.ts        # Runtime Bayer-dithered pixel handwriting canvas renderer
│   ├── pixel-palette.ts     # Reads --pixel-* CSS variables into RGB tuples for canvases
│   ├── portrait-field.ts    # Hero ordered-dither portrait & 4x4 square trail canvas renderer
│   └── utils/               # Math, animation, and DOM helpers
├── pages/                   # Astro routes (index, works, services, about, 404, projects/[slug], blog/*)
└── styles/
    ├── variables.css        # Theme colors, --pixel-* palette, fluid type clamp(), --pixel-rule-tick/dot, motion tokens
    ├── global.css           # Tailwind 4 @theme, Lenis, .page-frame, .pixel-hand, .project-cover animations
    └── reset.css            # CSS reset
```

---

## 6. Commands & Workflow Checklist

- `pnpm dev`: Start Astro dev server at `http://localhost:4321`
- `pnpm astro check`: Run TypeScript and Astro diagnostics (**always run before finishing a task**)
- `node src/components/Hero.test.js`: Run `GameOfLife` and `PortraitField` unit tests (`Hero.perf.test.js` and `Hero.benchmark.js` cover perf & timings)
- `pnpm build`: Build production output to `dist/`
- `pnpm preview`: Preview production build locally

### Agent Coding Rules
1. **2-space indentation** across all `.astro`, `.ts`, `.js`, and `.css` files.
2. **Do not add narration comments** describing what you changed (follow `.agent/rules/rules.md`). Write comments only to explain *why* non-obvious invariants exist (e.g., browser rendering quirks, lifecycle order, math). Also never use U+2014 em dashes in prose, comments, UI text, or docs.
3. **Preserve View Transition & Theme safety**: Any new interactive script, observer, or canvas must clean up on `astro:before-swap`, re-init cleanly on `astro:page-load`, respect `prefers-reduced-motion`, and repaint on theme changes.
4. **Keep performance tight**: Avoid CSS `filter: blur()` on large animated layers; pause off-screen canvases with `IntersectionObserver`; let idle pointer RAF loops sleep once lerps converge.
