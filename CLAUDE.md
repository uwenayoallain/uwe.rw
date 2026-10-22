# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal portfolio website for UWENAYO Alain Pacifique at uwe.rw. Built with Astro 6, Tailwind CSS 4, GSAP animations, and Lenis smooth scrolling. Dark/light theme support with a cinematic dark-first aesthetic.

## Development Commands

- `pnpm dev` — dev server at localhost:4321
- `pnpm build` — production build to `dist/`
- `pnpm preview` — serve production build locally
- `pnpm astro check` — TypeScript and accessibility checks (run before committing)

## Architecture

### Content System

Two content sources with different patterns:

- **Blog posts**: Astro Content Collections using MDX files in `src/content/posts/`. Schema defined in `src/content.config.ts` (title, description, pubDate, heroImage with optional dark variant, tags). Routes via `src/pages/blog/[...slug].astro`.
- **Projects**: Static TypeScript data in `src/data/projects.ts` (not content collections). Each project has a `cover` (an inline SVG component in `src/components/covers/`, drawn with `src/lib/pixel-art.ts` and coloured through the `--cv-*` variables so light and dark are one drawing), a `tagline`, `summary`, verifiable `highlights` and `facts`, and a `featured` flag (home page shows featured only; `/works` shows all). Routes via `src/pages/projects/[slug].astro` using `getStaticPaths()`. The about-page shell (`uwe.sh`) reads the same data through an inline JSON script, so `projects`, `project n` and `timeline` never drift from the site.
- **Services**: `src/data/services.ts`, shared by the home section and `/services`. Each service lists `proof` project slugs that are rendered as evidence links.
- **Page openers**: every top-level page uses `src/components/PageHero.astro` (mono eyebrow with the section index, uppercase title, one-line subtitle, pixel rule). Home sections use the same eyebrow pattern (`01 — Work`, `02 — Services`, `03 — About`, `04 — Writing`).

### Content rule

Every claim on the site must be checkable: project copy against the repos on disk under `/home/rca/projects/personal/`, stack lists against what those repos actually use, numbers against counts or audit files in them. No invented stats, stock taglines, or services the work does not demonstrate.

### Animation System

The animation architecture has two layers that must coordinate with Astro's View Transitions (`ClientRouter`):

1. **Global animations** (`src/lib/animations.js`): Central init/cleanup lifecycle. `initAnimations()` runs on `astro:page-load`, `cleanupAnimations()` runs on `astro:before-swap`. Manages Lenis smooth scrolling, ScrollTrigger instances, fade-up animations (`.fade-up` CSS class), magnetic links, and project card staggering. Important: component scripts register their own ScrollTriggers *before* `initAnimations()` runs — do not add cleanup at the start of init.

2. **Page-level animations**: Individual `<script>` blocks in detail pages (`blog/[...slug].astro`, `projects/[slug].astro`) register their own GSAP/ScrollTrigger animations on `astro:page-load`. These include progress bars, parallax hero images, and content reveal animations.

**FOUC prevention**: CSS in `global.css` hides `.fade-up` elements when `.js` class is present but `.js-loaded` is not (first load only). The `.js` class is added synchronously via inline script in Layout.astro; `.js-loaded` is added after first animation init. Page-level scripts use scoped `:global(.js)` styles for the same purpose.

### Theming

Three-state theme system (light/dark/system) with CSS custom properties:

- Variables defined in `src/styles/variables.css` — dark theme is `:root` default, light via `:root.light` or `prefers-color-scheme: light` on `:root:not(.dark)`
- Brand colors in `src/styles/global.css` — gold (#F4D619), navy (#1B487B), blush (#EACAAF)
- Theme-aware images use `.light-mode-image`/`.dark-mode-image` CSS classes toggled by `:root.light`
- Hero figure: the face as a 3D wireframe. `scripts/face-mesh.py` fits MediaPipe's face mesh to a portrait photo kept out of the repo and writes `src/data/face-mesh.ts` (478 landmarks with depth, 1,322 tesselation edges); `src/lib/portrait-field.ts` draws it still, in the pixel palette, with the points and edges under the pointer lighting up and an assembling intro on the first visit. The eyes are anchored to the first line of the name. The Game of Life (`src/lib/game-of-life.ts`) runs behind the about page's bio.
- Hero name: the site's own pixel handwriting. `initNameHand` in `src/components/Hero.astro` draws each letter of the Caveat face into a tiny buffer on a coarse grid, dithers the edge and scales it up with smoothing off; hover (or tap) resolves it into the clean hand from the pointer outward. The real text stays in the DOM, transparent, so selection, search and assistive tech see it.
- Page frame: `.page-frame` in Layout draws a hairline rail down each side of the content column with hatched gutters outside, fixed and full height; `.container` is sized to sit between the rails. The drifting pixel rule is reserved for section openers (PageHero, home section headers); cards and ledgers use plain hairlines.
- Covers: `src/components/covers/CoverFrame.astro` is the shared stage (ground, grid, accent glow, crosshairs, index strip); scenes animate on hover through `cv-anim-*` classes defined in global.css, on hosts marked `.cv-hover` (or `.cv-live` for the home blog preview). Posts get covers through `src/data/post-covers.ts`.
- Pixel palette: `--pixel-ink/gold/navy/blush/violet` in `variables.css` per theme, read by `src/lib/pixel-palette.ts` for canvas code. Pixel dust (sparse and faint, behind everything at z-index -1, no cursor trail), the dissolve front on element reveals, the pixel rule's gold tick and the hero automaton draw from it; full-page wipes are short and in the page colour only; the footer horizon keeps its own time-of-day palette.
- Theme preference stored in `localStorage("theme")`, applied via inline script in Layout.astro head to prevent flash

### Utility Libraries (`src/lib/utils/`)

Barrel-exported from `src/lib/utils/index.ts`:
- `math.ts` — clamp, lerp, map range
- `animation.ts` — RAF loop manager, Lenis factory, GSAP timeline helpers, `animateIn`, `scrubValue`, lazy-loaded `scrollTo`
- `dom.ts` — event listener cleanup helpers (`on`, `onResize`, `onIntersect`), scroll lock, CSS var setter, media query checks

### Layout

Single layout (`src/layouts/Layout.astro`) wraps all pages. Includes: SEO meta, `ClientRouter` for view transitions, theme init script, global chrome (Navbar, Footer, Preloader, custom Cursor, GridBackground), and the animation lifecycle script.

## Styling

- Tailwind CSS 4 integrated via Vite plugin (not Astro integration) — configured in `astro.config.mjs`
- Custom font families registered in `global.css` `@theme` block: `--font-family-sans` (Space Grotesk), `--font-family-display` (Jersey 25)
- Fluid type scale using `clamp()` in CSS custom properties (`--text-xs` through `--text-giant`)
- Component styles use Astro's scoped `<style>` blocks; use `:global()` when targeting child content or animation states

## Key Conventions

- 2-space indentation everywhere
- PascalCase components, kebab-case routes/pages
- Astro strict TypeScript config
- `sharp` is included for Astro image optimization
- MDX support via `@astrojs/mdx` integration
- Sitemap generation via `@astrojs/sitemap` (site: https://uwe.rw)
