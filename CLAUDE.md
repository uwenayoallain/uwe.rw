# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

Personal portfolio website for UWENAYO Alain Pacifique at uwe.rw. Built with Astro 7, Tailwind CSS 4, GSAP animations, and Lenis smooth scrolling. Dark/light theme support with a cinematic dark-first aesthetic.

## Development Commands

- `pnpm dev`: dev server at localhost:4321
- `pnpm build`: production build to `dist/`
- `pnpm preview`: serve production build locally
- `pnpm astro check`: TypeScript and accessibility checks (run before committing)
- `node src/components/Hero.test.js`: unit tests for `GameOfLife` and `PortraitField` (`Hero.perf.test.js` and `Hero.benchmark.js` check frame budgets)

## Architecture

### Content System

Two content sources with different patterns:

- **Blog posts**: Astro Content Collections using MDX files in `src/content/posts/`. Schema defined in `src/content.config.ts` (title, description, pubDate, heroImage with optional dark variant, tags). Routes via `src/pages/blog/[...slug].astro`.
- **Projects**: Static TypeScript data in `src/data/projects.ts` (not content collections). Each project has a `cover` (an inline SVG component in `src/components/covers/`, drawn with `src/lib/pixel-art.ts` and coloured through the `--cv-*` variables so light and dark are one drawing), a `tagline`, `summary`, verifiable `highlights` and `facts`, and a `featured` flag (home page shows featured only; `/works` shows all). Routes via `src/pages/projects/[slug].astro` using `getStaticPaths()`. The about-page shell (`uwe.sh`) reads the same data through an inline JSON script, so `projects`, `project <n>`, and `timeline` never drift from the site.
- **Services**: `src/data/services.ts`, shared by the home section and `/services`. Each service lists `proof` project slugs that are rendered as evidence links.
- **Page openers**: every top-level page uses `src/components/PageHero.astro` (mono eyebrow with the section index, uppercase title, one-line subtitle, pixel rule). Home sections use the same eyebrow pattern (`01 / Work`, `02 / Services`, `03 / About`, `04 / Writing`).

### Content rule

Every claim on the site must be checkable: project copy against the repos on disk under `/home/rca/projects/personal/`, stack lists against what those repos actually use, numbers against counts or audit files in them. No invented stats, stock taglines, or services the work does not demonstrate.

### Animation System

The animation architecture has two layers that must coordinate with Astro's View Transitions (`ClientRouter`):

1. **Global animations** (`src/lib/animations.js`): Central init/cleanup lifecycle. `initAnimations()` runs on `astro:page-load`, `cleanupAnimations()` runs on `astro:before-swap`. Manages Lenis smooth scrolling, ScrollTrigger instances, fade-up animations (`.fade-up` CSS class), project card staggering, and subtle inner cover glow parallax. Important: component scripts register their own ScrollTriggers *before* `initAnimations()` runs; do not add cleanup at the start of init.
2. **Page-level animations**: Individual `<script>` blocks in detail pages (`blog/[...slug].astro`, `projects/[slug].astro`) register their own GSAP/ScrollTrigger animations on `astro:page-load` (scroll progress bar, the header's entrance), and reveal content immediately at full opacity when `prefers-reduced-motion: reduce` is set. The body of a post or project page is never scroll-revealed: it is there to be read.

**Motion rules** (apply to anything new):

- Interface feedback stays inside the tokens in `variables.css`: `--duration-press` (0.12s) for `:active`, `--duration-hover` (0.2s, `ease`) for colour changes, `--duration-fast` (0.3s, `--ease-out-expo`) for transforms. Nothing a visitor triggers repeatedly runs longer than 0.3s. `--duration-base` and the GSAP `MOTION` values (0.6s, 24px rise) are for one-off scroll entrances only. No `ease-in`, no `transition: all`.
- One entrance per container: a header whose `.section-title` arrives line by line does not also rise as a `.fade-up` block (`initFadeUpAnimations` skips it).
- Animate `transform` and `opacity`. Never animate a custom property on `:root` or another ancestor: it restyles every descendant on every frame (the old pixel rule cost 0.6s of main thread per 3s idle on desktop and saturated a throttled phone).
- `:hover` rules are wrapped in `@media (hover: hover) and (pointer: fine)` at build time by the plugin in `postcss.config.mjs`, so write hover styles plainly. Touch gets its feedback from `:active`: the pill list and the touch-only dim in `global.css`. The browser tap highlight is off (`reset.css`), so every new tappable element needs an `:active` state.
- A theme flip sets `data-theme-switching` on `<html>` for two frames (`ThemeToggle.astro`), which suspends every transition so the page changes colour in one frame.
- The mobile nav drawer is shown with `visibility` and a transition, not `display` and a keyframe, so it has an exit and can be reversed mid-way.

**FOUC prevention**: CSS in `global.css` hides `.fade-up` elements when `.js` class is present but `.js-loaded` is not (first load only). The `.js` class is added synchronously via inline script in Layout.astro; `.js-loaded` is added after first animation init. Page-level scripts use scoped `:global(.js)` styles for the same purpose.

### Theming

Dark/light theme system following OS `prefers-color-scheme` by default (`localStorage("theme")`) with CSS custom properties:

- Variables defined in `src/styles/variables.css`: dark theme is `:root` default, light via `:root.light` or `prefers-color-scheme: light` on `:root:not(.dark)`
- Brand colors in `src/styles/global.css`: gold (`#F4D619` dark / `#A88400` cover light), navy (`#4C82C0` lifted dark / `#1B487B` light), blush (`#EACAAF` dark / `#D49A6A` light)
- Theme-aware images use `.light-mode-image`/`.dark-mode-image` CSS classes toggled by `:root.light`
- Hero figure: ordered-dither portrait generated by `scripts/portrait-grid.mjs` into `src/data/portrait.ts` (`216x201` trimmed dark and light hex rasters plus `PORTRAIT_EYE_ROW`); `src/lib/portrait-field.ts` renders it still using an 8x8 Bayer matrix with the eyes anchored to the first line of the name and a stepped `4x4`-dot square pointer trail (`BAYER4`). The Game of Life (`src/lib/game-of-life.ts`) runs behind the about page's bio seeded with `U W E`.
- Hero name: the site's own pixel handwriting. `createPixelHand` in `src/lib/pixel-hand.ts` draws each letter of the Caveat face into a tiny buffer on a coarse grid, dithers the edge and scales it up with smoothing off; hover (or tap) resolves it into the clean hand from the pointer outward. The real text stays in the DOM, transparent, so selection, search and assistive tech see it.
- Page frame: `.page-frame` in Layout draws a hairline rail down each side of the content column with hatched gutters outside, fixed and full height; `.container` is sized to sit between the rails. The drifting pixel rule is reserved for section openers (`PageHero`, home section headers, blog rows): the host is `position: relative` with a `2px` transparent border and holds an empty `<span class='pixel-rule'>` (`pixel-rule-top` for a top edge), whose oversized `::before` drifts by `transform` (see `global.css`); cards, detail plates, and ledgers use plain `1px` hairlines and `2px` architectural corners.
- Covers: `src/components/covers/CoverFrame.astro` is the shared architectural stage (`1280x800`, 32px grid, radial glow, 12px corner L-brackets + 4px square markers, index strip); `TheEasyAppCover`, `ChessGodCover`, `TheRecordsAppCover`, `TheGreatCMSCover`, and `HelloWorldCover` animate via CSS on `.cv-hover` card hosts (`SelectedWorks`, `/works`, `/blog`) or `.cv-live` hosts (`projects/[slug]`, `blog/[...slug]`, `Blogs.astro` preview). Posts get covers through `src/data/post-covers.ts`.
- Pixel palette & dissolves: `--pixel-ink/gold/navy/blush/violet` in `variables.css` per theme, read by `src/lib/pixel-palette.ts` for canvas code. Pixel dust (`GridBackground.astro`, sparse and faint behind everything at `z-index: -1`), the pixel rule's gold tick, the hero portrait, and the `/about` Game of Life draw from it. `src/lib/pixel-dissolve.ts` (`pixelCover`/`pixelUncover`) is strictly used for short page-colour navigation wipes (`Layout.astro`) and preloader exit (`Preloader.astro`); the footer horizon keeps its own time-of-day palette.
- Theme preference stored in `localStorage("theme")`, applied via inline script in Layout.astro head to prevent flash.

### Utility Libraries (`src/lib/utils/`)

Barrel-exported from `src/lib/utils/index.ts`:
- `math.ts`: clamp, lerp, map range
- `animation.ts`: RAF loop manager, Lenis factory, GSAP timeline helpers, `animateIn`, `scrubValue`, lazy-loaded `scrollTo`
- `dom.ts`: event listener cleanup helpers (`on`, `onResize`, `onIntersect`), scroll lock, CSS var setter, media query checks

### Layout

Single layout (`src/layouts/Layout.astro`) wraps all pages. Includes: SEO meta, `ClientRouter` for view transitions, theme init script, global chrome (Navbar, Footer, Preloader, custom Cursor, GridBackground), and the animation lifecycle script.

## Styling

- Tailwind CSS 4 integrated via Vite plugin (not Astro integration): configured in `astro.config.mjs`
- `postcss.config.mjs` holds one project plugin that gates every `:hover` rule behind `(hover: hover) and (pointer: fine)`
- Custom font families registered in `global.css` `@theme` block: `--font-family-sans` (Space Grotesk), `--font-family-display` (Jersey 25)
- Fonts: `Layout.astro` preloads the faces the first screen is set in (Inter 400, Space Grotesk 400, plus Caveat on home or Inter 700 elsewhere). `global.css` declares `Inter Fallback`, `Space Grotesk Fallback` and `Caveat Fallback`, Arial resized with `size-adjust` and metric overrides measured from the font files, so the swap does not move the layout. Keep the fallback next to its font in every stack, including `HAND_FONT` in `pixel-hand.ts`
- Fluid type scale using `clamp()` in CSS custom properties (`--text-xs` through `--text-giant`)
- Component styles use Astro's scoped `<style>` blocks; use `:global()` when targeting child content or animation states

## Key Conventions

- 2-space indentation everywhere
- Never use U+2014 em dashes in UI text, prose, comments, or documentation
- PascalCase components, kebab-case routes/pages
- Astro strict TypeScript config
- `sharp` is included for Astro image optimization
- MDX support via `@astrojs/mdx` integration
- Sitemap generation via `@astrojs/sitemap` (site: https://uwe.rw)
