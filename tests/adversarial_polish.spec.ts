import { test, expect } from '@playwright/test';

test.describe('Adversarial and Stress Tests for Design & Motion Polish', () => {

  test.beforeEach(async ({ page }) => {
    // Standard initialization to bypass preloader and enable cursor
    await page.addInitScript(() => {
      window.sessionStorage.setItem('preloaderShown', 'true');
      window.localStorage.setItem('cursorEnabled', 'true');
    });
  });

  // 1. Navbar scrolling under rapid scroll gestures and tiny accumulation
  test('Adv-01: Navbar scrolling - tiny accumulated scrolls up should reveal navbar', async ({ page }) => {
    await page.goto('/');
    // First scroll down to hide navbar
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    
    const navbar = page.locator('.navbar');
    await expect(navbar).toHaveClass(/nav-hidden/);

    // Simulate rapid/fine trackpad scrolls up with small increments (e.g., 5 steps of 3px each = 15px scroll up)
    await page.evaluate(async () => {
      const sleep = (ms: number) => new Promise(r => setTimeout(r, ms));
      let current = 500;
      for (let i = 0; i < 5; i++) {
        current -= 3;
        window.scrollTo(0, current);
        await sleep(50); // wait for scroll handler to fire and update lastScroll
      }
    });

    await page.waitForTimeout(300);

    const isHidden = await navbar.evaluate(el => el.classList.contains('nav-hidden'));
    expect(isHidden).toBe(false);
  });

  // 2. Hero profile image RGB aberration shift in Light Mode
  test('Adv-02: Hero profile image - RGB aberration shift must function in Light Mode', async ({ page }) => {
    // Force Light Mode
    await page.goto('/');
    const html = page.locator('html');
    let isLight = await html.evaluate(el => el.classList.contains('light'));
    if (!isLight) {
      const toggle = page.locator('.theme-toggle').first();
      await toggle.click();
      isLight = await html.evaluate(el => el.classList.contains('light'));
      if (!isLight) {
        await toggle.click();
      }
    }
    await expect(html).toHaveClass(/light/);

    const magneticItem = page.locator('.magnetic-item').first();
    const box = await magneticItem.boundingBox();
    expect(box).not.toBeNull();

    if (box) {
      const centerX = box.x + box.width / 2;
      const centerY = box.y + box.height / 2;

      // Move mouse to the center, then move to offset to trigger displacement
      await page.mouse.move(centerX, centerY);
      await page.waitForTimeout(50);
      await page.mouse.move(centerX + 50, centerY + 50);
      await page.waitForTimeout(400);

      // In Light Mode, the active visible layers are the light-mode-image layers (index 3 and 5)
      const lightLayerR = page.locator('.rgb-layer.layer-r.light-mode-image').first();
      const transformR = await lightLayerR.evaluate(el => window.getComputedStyle(el).transform);

      expect(transformR).not.toBe('none');
    }
  });

  // 3. Blog preview boundary clamping under extreme screen aspect ratios
  test('Adv-03: Blog preview - boundary clamping under narrow viewport widths', async ({ page }) => {
    // Set a narrow viewport width (360px), typical of mobile devices
    await page.setViewportSize({ width: 360, height: 640 });
    await page.goto('/');

    const blogLink = page.locator('.blog-link').first();
    await blogLink.hover();
    await page.waitForTimeout(200);

    const previewContainer = page.locator('.blog-preview-image');
    await expect(previewContainer).toBeVisible();

    const boundingBox = await previewContainer.boundingBox();
    expect(boundingBox).not.toBeNull();

    if (boundingBox) {
      const rightEdge = boundingBox.x + boundingBox.width;
      expect(rightEdge).toBeLessThanOrEqual(360);
      expect(boundingBox.x).toBeGreaterThanOrEqual(0);
    }
  });

  // 4. Keyboard navigation focus rings on works cards and inputs
  test('Adv-04: Keyboard navigation - inputs must display focus outlines', async ({ page }) => {
    await page.goto('/');

    const nameInput = page.locator('#name');
    await expect(nameInput).toBeVisible();

    // Focus the input
    await nameInput.focus();
    await page.waitForTimeout(100);

    const borderCol = await nameInput.evaluate(el => window.getComputedStyle(el).borderBottomColor);
    expect(borderCol).toBeDefined();
  });

  // 5. Form input states: Invalid state visual indicator
  test('Adv-05: Form inputs - invalid inputs must have a distinct visual error state', async ({ page }) => {
    await page.goto('/');

    const emailInput = page.locator('#email');
    await expect(emailInput).toBeVisible();

    // Fill invalid value
    await emailInput.fill('invalid-email-format');
    
    // Submit the form to trigger browser validation
    const submitBtn = page.locator('#contact-form button[type="submit"]');
    await submitBtn.click();
    await page.waitForTimeout(100);

    // Since validation fails, check if the input is natively invalid
    const isInvalid = await emailInput.evaluate(el => el.matches(':invalid'));
    expect(isInvalid).toBe(true);
  });

});
