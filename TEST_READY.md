# E2E Test Suite Readiness Attestation

This document certifies that the comprehensive opaque-box E2E test suite for the `uwe.rw` project has been fully set up, implemented, and is ready for validation.

## 1. Running the Test Suite

### Restore Dependencies & Install Playwright
```bash
pnpm install
pnpm playwright install --with-deps
```

### Execute All Tests
```bash
pnpm playwright test
```

### Run Specific Spec Tiers
```bash
# Tier 1: Smoke Tests
pnpm playwright test tests/tier1_smoke.spec.ts

# Tier 2: Interaction & Animation Tests
pnpm playwright test tests/tier2_interaction.spec.ts

# Tier 3: Visual Regression & Responsiveness Tests
pnpm playwright test tests/tier3_visual.spec.ts

# Tier 4: Edge Cases & Resiliency Tests
pnpm playwright test tests/tier4_resiliency.spec.ts
```

---

## 2. Test Case Directory and Distribution
A total of **121 E2E test cases** have been implemented and grouped cleanly into four spec files under the `./tests` directory:

### Spec Files
1. **`tests/tier1_smoke.spec.ts` (30 Cases)**: Verifies navigation paths, static page rendering, theme toggle operations, header scroll state updates, form validation structure, preloader session settings, and router fallback cache.
2. **`tests/tier2_interaction.spec.ts` (35 Cases)**: Verifies custom mouse cursor following physics, cursor scaling over buttons/links, pointer-following background spotlight coordinates, magnetic translation factors on grid hover, service list hover classes, and preloader stagger timeline.
3. **`tests/tier3_visual.spec.ts` (30 Cases)**: Verifies brand color constants compliance, light/dark mode profile asset visibility toggles, accessibility semantic elements, tab-focus indicators, and mobile/tablet/desktop responsive break points.
4. **`tests/tier4_resiliency.spec.ts` (26 Cases)**: Verifies Conway's Game of Life `<canvas>` rendering and cell generation colors (Navy `#1B487B`, Gold `#E5C100`), mouse click bursts, GSAP parallax coordinates, View Transitions lifecycle page swaps, reduced motion query behavior, and cookie-disabled fallbacks.

---

## 3. Inventory of the 121 Test Cases

### Tier 1: Smoke, Navigation, and Core Lifecycles (30 Cases)
- **T1-01**: Navigation Route - Index page loads successfully.
- **T1-02**: Navigation Route - Selected Works page loads successfully.
- **T1-03**: Navigation Route - Services page loads successfully.
- **T1-04**: Navigation Route - About page loads successfully.
- **T1-05**: Navigation Route - Blog Index page loads successfully.
- **T1-06**: Navigation Route - dynamic project sub-pages load.
- **T1-07**: Navigation Route - dynamic blog post sub-pages load.
- **T1-08**: Navigation Route - 404 error routing layout.
- **T1-09**: Preloader Lifecycle - preloader block is visible on initial load.
- **T1-10**: Preloader Lifecycle - preloader text spans slide up.
- **T1-11**: Preloader Lifecycle - preloader sets sessionStorage shown flag.
- **T1-12**: Preloader Lifecycle - preloader bypass on subsequent page load.
- **T1-13**: Theme Toggle - theme toggle defaults to system scheme or storage.
- **T1-14**: Theme Toggle - cycle button clicks update theme class.
- **T1-15**: Theme Toggle - light theme class is applied dynamically.
- **T1-16**: Theme Toggle - dark theme class is applied dynamically.
- **T1-17**: Theme Toggle - theme selection persists in storage.
- **T1-18**: Navbar - logo presence and navigation action.
- **T1-19**: Navbar - active route marks correct link element.
- **T1-20**: Navbar - navbar background scroll response.
- **T1-21**: Navbar - navbar hides on scroll down delta threshold.
- **T1-22**: Navbar - navbar reveals on scroll up delta.
- **T1-23**: Footer Contact - form elements exist with exact attributes.
- **T1-24**: Footer Contact - submit button sends message on validation pass (mocked).
- **T1-25**: Footer Contact - success state overlay is displayed.
- **T1-26**: Footer Contact - validation prevents submission of empty fields.
- **T1-27**: Footer Contact - error state message is displayed on API failure (mocked).
- **T1-28**: 404 Route - return home button returns client.
- **T1-29**: Astro Transitions - back/forward history navigation cache.
- **T1-30**: Viewport - scroll offset is reset to zero on navigation.

### Tier 2: Interactive Element & Animation Verification (35 Cases)
- **T2-31**: Custom Cursor - coordinates follow mouse.
- **T2-32**: Custom Cursor - follower trails behind dot.
- **T2-33**: Custom Cursor - scaling on link element hover.
- **T2-34**: Custom Cursor - dot scale goes to zero on hover.
- **T2-35**: Custom Cursor - reset to default scale on hover leave.
- **T2-36**: Custom Cursor - toggle button turns off cursor.
- **T2-37**: Custom Cursor - toggle status storage state.
- **T2-38**: Custom Cursor - toggle button updates label correctly.
- **T2-39**: Custom Cursor - restores coordinates on reactivation.
- **T2-40**: Grid Background - spotlight activates on pointer move.
- **T2-41**: Grid Background - spotlight coordinates update.
- **T2-42**: Grid Background - spotlight fades out on mouse leave.
- **T2-43**: Grid Background - spotlight drift animation persistence.
- **T2-44**: Grid Background - wash drift animations style targets.
- **T2-45**: Hero Content - Kigali local time is ticking correctly.
- **T2-46**: Hero Content - local time layout format.
- **T2-47**: Hero Content - magnetic item shifting.
- **T2-48**: Hero Content - magnetic item spring back on leave.
- **T2-49**: Hero Content - RGB layers displacement offset.
- **T2-50**: Selected Works - grid card hover image scale change.
- **T2-51**: Selected Works - grid card clip path transition.
- **T2-52**: Selected Works - view project button slides up.
- **T2-53**: Selected Works - other cards fade out when hover is active.
- **T2-54**: Services List - item hover title translate effect.
- **T2-55**: Services List - item hover icon opacity transition.
- **T2-56**: Services List - service ID color shift on item hover.
- **T2-57**: Services List - hover effects clear on mouse leave.
- **T2-58**: Blogs Section - preview image follows mouse on hover list.
- **T2-59**: Blogs Section - preview image scale on blog hover.
- **T2-60**: Blogs Section - blog list sibling fade out on hover.
- **T2-61**: Footer Section - CTA hover randomizes brand colors.
- **T2-62**: Footer Section - footer links magnetic translation.
- **T2-63**: Preloader - verify preloader words animation timeline.
- **T2-64**: Preloader - verify preloader container translateY transition.
- **T2-65**: Lenis Scroll - verify Lenis scroll triggers window scroll listener.

### Tier 3: Visual Regression, Color, & Responsive Rendering (30 Cases)
- **T3-66**: Color Verification - brand gold color uses exact hex code.
- **T3-67**: Color Verification - brand navy color uses exact hex code.
- **T3-68**: Color Verification - accent color changes to Gold in Dark Mode.
- **T3-69**: Color Verification - accent color changes to Navy in Light Mode.
- **T3-70**: Theme Assets - light mode image visibility in light theme.
- **T3-71**: Theme Assets - dark mode image visibility in dark theme.
- **T3-72**: Blog Preview - preview image swaps color scheme.
- **T3-73**: Accessibility - keyboard focus outlines are visible.
- **T3-74**: Accessibility - ARIA labels exist on interactive inputs.
- **T3-75**: Accessibility - semantic structure landmarks.
- **T3-76**: Accessibility - heading levels hierarchy.
- **T3-77**: Responsiveness - menu toggle button renders on mobile width.
- **T3-78**: Responsiveness - navbar links are hidden on mobile load.
- **T3-79**: Responsiveness - menu expands on menu toggle click on mobile.
- **T3-80**: Responsiveness - menu toggle hides on link selection.
- **T3-81**: Responsiveness - desktop toggle is hidden on mobile layout.
- **T3-82**: Responsiveness - mobile theme toggle is visible on mobile layout.
- **T3-83**: Responsiveness - card list layout adapts to mobile.
- **T3-84**: Responsiveness - services layout stack on mobile.
- **T3-85**: Responsiveness - service icon is hidden on mobile layout.
- **T3-86**: Responsiveness - tablet layout breakpoint configurations.
- **T3-87**: Responsiveness - desktop layout width restriction.
- **T3-88**: Responsiveness - ultra-wide centering layouts.
- **T3-89**: Responsiveness - custom cursor is disabled on touch.
- **T3-90**: Responsiveness - custom cursor toggle is hidden on touch.
- **T3-91**: Contrast check - verify gold text on dark background contrast.
- **T3-92**: Contrast check - verify navy text on light background contrast.
- **T3-93**: Image assets - verify layout images aspect ratio rendering.
- **T3-94**: Blogs section - verify dates render in standard format on desktop.
- **T3-95**: Blogs section - verify dates are hidden on mobile viewports.

### Tier 4: Edge Cases, View Transitions, and Resiliency (26 Cases)
- **T4-96**: View Transitions - page swaps occur without full page reloads.
- **T4-97**: View Transitions - animations initialize on target pages.
- **T4-98**: View Transitions - old page ScrollTriggers are destroyed.
- **T4-99**: View Transitions - GSAP timeline variables are cleared.
- **T4-100**: View Transitions - class js-loaded is added on swap.
- **T4-101**: View Transitions - preloader remains hidden on dynamic swap.
- **T4-102**: Conway's Game of Life - canvas exists and is rendered.
- **T4-103**: Conway's Game of Life - "UWE" seed initialization logic.
- **T4-104**: Conway's Game of Life - Mouse interaction spawning cells.
- **T4-105**: Conway's Game of Life - Click burst spawning cells.
- **T4-106**: Conway's Game of Life - Parallax grid shift on mousemove.
- **T4-107**: Lenis Scroll - active on load.
- **T4-108**: Lenis Scroll - teardown on swap.
- **T4-109**: GSAP lagSmoothing - verify lagSmoothing config is applied.
- **T4-110**: SplitType - verify text splitting waits for fonts.
- **T4-111**: Form Validation - invalid email is rejected.
- **T4-112**: Form Validation - characters length limits handling.
- **T4-113**: Reduced Motion - GSAP media query setting check.
- **T4-114**: Reduced Motion - transition durations are zeroed.
- **T4-115**: Storage Resiliency - malformed entries are ignored gracefully.
- **T4-116**: Storage Resiliency - storage disabled does not crash page.
- **T4-117**: Console Validation - zero uncaught exceptions in console logs.
- **T4-118**: Console Validation - zero GSAP warnings in console logs.
- **T4-119**: Network - static assets resolve correctly.
- **T4-120**: Sub-Pages - blog detail title matches list heading.
- **T4-121**: Window Resize - layout recalculates on screen resize.
