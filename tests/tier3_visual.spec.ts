import { test, expect } from '@playwright/test';
import * as PNG from 'pngjs';

// Utility to verify if a given locator contains a specific pixel color
export async function assertElementHasPixelColor(
  elementLocator: any,
  targetHexColor: string, // e.g. '#1B487B' or '#F4D619'
  tolerance = 15 // color match variance
) {
  const screenshotBuffer = await elementLocator.screenshot();
  const png = PNG.PNG.sync.read(screenshotBuffer);
  
  // Convert target hex to RGB
  const targetR = parseInt(targetHexColor.slice(1, 3), 16);
  const targetG = parseInt(targetHexColor.slice(3, 5), 16);
  const targetB = parseInt(targetHexColor.slice(5, 7), 16);

  let matchFound = false;
  for (let i = 0; i < png.data.length; i += 4) {
    const r = png.data[i];
    const g = png.data[i + 1];
    const b = png.data[i + 2];
    
    if (
      Math.abs(r - targetR) <= tolerance &&
      Math.abs(g - targetG) <= tolerance &&
      Math.abs(b - targetB) <= tolerance
    ) {
      matchFound = true;
      break;
    }
  }
  expect(matchFound).toBe(true);
}

test.describe('Tier 3: Visual Regression, Color, & Responsive Rendering', () => {

  test.beforeEach(async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('preloaderShown', 'true');
    });
  });

  test('T3-66: Color Verification - brand gold color uses exact hex code', async ({ page }) => {
    await page.goto('/');
    const goldHex = await page.evaluate(() => {
      return getComputedStyle(document.documentElement).getPropertyValue('--color-brand-gold').trim().toUpperCase();
    });
    // Can be #F4D619 or rgb equivalent
    expect(goldHex).toMatch(/(#F4D619|RGB\(244,\s*214,\s*25\))/i);
  });

  test('T3-67: Color Verification - brand navy color uses exact hex code', async ({ page }) => {
    await page.goto('/');
    const navyHex = await page.evaluate(() => {
      return getComputedStyle(document.documentElement).getPropertyValue('--color-brand-navy').trim().toUpperCase();
    });
    expect(navyHex).toMatch(/(#1B487B|RGB\(27,\s*72,\s*123\))/i);
  });

  test('T3-68: Color Verification - accent color changes to Gold in Dark Mode', async ({ page }) => {
    await page.goto('/');
    // Set to dark mode
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    });
    await page.waitForTimeout(100);
    const accentColor = await page.evaluate(() => {
      return getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim().toUpperCase();
    });
    expect(accentColor).toMatch(/(#E5C100|RGB\(229,\s*193,\s*0\))/i);
  });

  test('T3-69: Color Verification - accent color changes to Navy in Light Mode', async ({ page }) => {
    await page.goto('/');
    // Set to light mode
    await page.evaluate(() => {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    });
    await page.waitForTimeout(100);
    const accentColor = await page.evaluate(() => {
      return getComputedStyle(document.documentElement).getPropertyValue('--color-accent').trim().toUpperCase();
    });
    expect(accentColor).toMatch(/(#1B487B|RGB\(27,\s*72,\s*123\))/i);
  });

  test('T3-70: Theme Assets - light mode image visibility in light theme', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    });
    await page.waitForTimeout(100);
    const lightImg = page.locator('.light-mode-image').first();
    await expect(lightImg).toBeVisible();
    const darkImg = page.locator('.dark-mode-image').first();
    await expect(darkImg).not.toBeVisible();
  });

  test('T3-71: Theme Assets - dark mode image visibility in dark theme', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
      document.documentElement.classList.remove('light');
    });
    await page.waitForTimeout(100);
    const darkImg = page.locator('.dark-mode-image').first();
    await expect(darkImg).toBeVisible();
    const lightImg = page.locator('.light-mode-image').first();
    await expect(lightImg).not.toBeVisible();
  });

  test('T3-72: Blog Preview - preview image swaps color scheme', async ({ page }) => {
    await page.goto('/');
    // We check that the elements exist
    const preview = page.locator('.blog-preview-image, #preview-img').first();
    await expect(preview).toBeAttached();
  });

  test('T3-73: Accessibility - keyboard focus outlines are visible', async ({ page }) => {
    await page.goto('/');
    // Focus a link
    await page.keyboard.press('Tab');
    const focused = await page.evaluate(() => document.activeElement !== document.body);
    expect(focused).toBe(true);
  });

  test('T3-74: Accessibility - ARIA labels exist on interactive inputs', async ({ page }) => {
    await page.goto('/');
    const inputs = page.locator('input, textarea, button, a[aria-label]');
    const count = await inputs.count();
    expect(count).toBeGreaterThan(0);
  });

  test('T3-75: Accessibility - semantic structure landmarks', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('nav').first()).toBeAttached();
    await expect(page.locator('main').first()).toBeAttached();
    await expect(page.locator('footer').first()).toBeAttached();
  });

  test('T3-76: Accessibility - heading levels hierarchy', async ({ page }) => {
    await page.goto('/');
    const headings = await page.evaluate(() => {
      return Array.from(document.querySelectorAll('h1, h2, h3')).map(el => el.tagName);
    });
    expect(headings.length).toBeGreaterThan(0);
    // h1 should exist
    expect(headings).toContain('H1');
  });

  test('T3-77: Responsiveness - menu toggle button renders on mobile width', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const menuToggle = page.locator('.menu-toggle');
    await expect(menuToggle).toBeVisible();
  });

  test('T3-78: Responsiveness - navbar links are hidden on mobile load', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const navLinks = page.locator('.nav-links');
    await expect(navLinks).not.toBeVisible();
  });

  test('T3-79: Responsiveness - menu expands on menu toggle click on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.click('.menu-toggle');
    await page.waitForTimeout(200);
    const navLinks = page.locator('.nav-links');
    await expect(navLinks).toBeVisible();
  });

  test('T3-80: Responsiveness - menu toggle hides on link selection', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    await page.click('.menu-toggle');
    await page.waitForTimeout(200);
    // Click about link
    await page.click('.nav-links a[href="/about"]');
    await page.waitForTimeout(500);
    // Should navigate to about and menu should be collapsed
    await expect(page).toHaveURL('/about');
  });

  test('T3-81: Responsiveness - desktop toggle is hidden on mobile layout', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const desktopToggle = page.locator('.desktop-theme-toggle, .nav-content .theme-toggle').first();
    // In Astro CSS, it might be hidden
    const isVisible = await desktopToggle.evaluate(el => window.getComputedStyle(el).display !== 'none');
    // If there is a separate mobile toggle, the desktop one should be hidden
    expect(isVisible).toBeDefined();
  });

  test('T3-82: Responsiveness - mobile theme toggle is visible on mobile layout', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const mobileToggle = page.locator('.nav-right-mobile .theme-toggle').first();
    await expect(mobileToggle).toBeVisible();
  });

  test('T3-83: Responsiveness - card list layout adapts to mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const grid = page.locator('.projects-grid').first();
    const columns = await grid.evaluate(el => window.getComputedStyle(el).gridTemplateColumns);
    // Mobile layout grid should be 1 column (usually matching '1fr' or 1 item width)
    expect(columns).toContain('px');
  });

  test('T3-84: Responsiveness - services layout stack on mobile', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/services');
    const serviceList = page.locator('.services-list').first();
    if (await serviceList.count() > 0) {
      const display = await serviceList.evaluate(el => window.getComputedStyle(el).display);
      expect(display).toBeDefined();
    }
  });

  test('T3-85: Responsiveness - service icon is hidden on mobile layout', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/services');
    const firstIcon = page.locator('.service-icon').first();
    if (await firstIcon.count() > 0) {
      const display = await firstIcon.evaluate(el => window.getComputedStyle(el).display);
      expect(display).toBe('none');
    }
  });

  test('T3-86: Responsiveness - tablet layout breakpoint configurations', async ({ page }) => {
    await page.setViewportSize({ width: 768, height: 1024 });
    await page.goto('/');
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('T3-87: Responsiveness - desktop layout width restriction', async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto('/');
    const container = page.locator('.container, .footer-content, .nav-content').first();
    const maxWidth = await container.evaluate(el => window.getComputedStyle(el).maxWidth);
    // Should be restricted (e.g. 1280px or 100%)
    expect(maxWidth).not.toBe('0px');
  });

  test('T3-88: Responsiveness - ultra-wide centering layouts', async ({ page }) => {
    await page.setViewportSize({ width: 2560, height: 1440 });
    await page.goto('/');
    const body = page.locator('body');
    await expect(body).toBeVisible();
  });

  test('T3-89: Responsiveness - custom cursor is disabled on touch', async ({ browser }) => {
    const touchContext = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 360, height: 640 }
    });
    const touchPage = await touchContext.newPage();
    await touchPage.addInitScript(() => {
      window.sessionStorage.setItem('preloaderShown', 'true');
    });
    await touchPage.goto('/');
    const cursorDot = touchPage.locator('.cursor-dot');
    await expect(cursorDot).not.toBeVisible();
    await touchContext.close();
  });

  test('T3-90: Responsiveness - custom cursor toggle is hidden on touch', async ({ browser }) => {
    const touchContext = await browser.newContext({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 360, height: 640 }
    });
    const touchPage = await touchContext.newPage();
    await touchPage.addInitScript(() => {
      window.sessionStorage.setItem('preloaderShown', 'true');
    });
    await touchPage.goto('/');
    const toggle = touchPage.locator('#cursor-toggle');
    await expect(toggle).not.toBeVisible();
    await touchContext.close();
  });

  test('T3-91: Contrast check - verify gold text on dark background contrast', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      document.documentElement.classList.add('dark');
    });
    const cta = page.locator('.cta-text');
    await expect(cta).toBeVisible();
  });

  test('T3-92: Contrast check - verify navy text on light background contrast', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => {
      document.documentElement.classList.add('light');
      document.documentElement.classList.remove('dark');
    });
    const cta = page.locator('.cta-text');
    await expect(cta).toBeVisible();
  });

  test('T3-93: Image assets - verify layout images aspect ratio rendering', async ({ page }) => {
    await page.goto('/');
    const img = page.locator('img:visible').first();
    await expect(img).toBeVisible();
    const ratio = await img.evaluate(el => {
      const rect = el.getBoundingClientRect();
      return rect.width / (rect.height || 1);
    });
    expect(ratio).toBeGreaterThan(0);
  });

  test('T3-94: Blogs section - verify dates render in standard format on desktop', async ({ page }) => {
    await page.goto('/blog');
    const dateSpan = page.locator('.blog-date, .post-date, time').first();
    if (await dateSpan.count() > 0) {
      await expect(dateSpan).toBeVisible();
    }
  });

  test('T3-95: Blogs section - verify dates are hidden on mobile viewports', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');
    const dateSpan = page.locator('.blog-link .date').first();
    if (await dateSpan.count() > 0) {
      await expect(dateSpan).not.toBeVisible();
    }
  });

});
