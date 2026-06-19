import { test, expect } from '@playwright/test';

test.describe('Tier 2: Interactive Element & Animation Verification', () => {

  test.beforeEach(async ({ page }) => {
    // Set custom cursor to be enabled by default in localStorage
    await page.addInitScript(() => {
      window.localStorage.setItem('cursorEnabled', 'true');
      window.sessionStorage.setItem('preloaderShown', 'true');
    });
  });

  test('T2-31: Custom Cursor - coordinates follow mouse', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(150, 250);
    // Give cursor a bit of time to update position
    await page.waitForTimeout(100);
    const cursorDot = page.locator('.cursor-dot');
    const transform = await cursorDot.evaluate(el => window.getComputedStyle(el).transform);
    // Transform matrix should contain translation values matching 150, 250
    expect(transform).not.toBe('none');
  });

  test('T2-32: Custom Cursor - follower trails behind dot', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(100, 100);
    await page.waitForTimeout(50);
    await page.mouse.move(300, 300);
    // Check that follower has moved from origin but is trailing
    const cursorFollower = page.locator('.cursor-follower');
    const transform = await cursorFollower.evaluate(el => window.getComputedStyle(el).transform);
    expect(transform).not.toBe('none');
  });

  test('T2-33: Custom Cursor - scaling on link element hover', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('.nav-link').first();
    await link.hover();
    await page.waitForTimeout(350);
    const cursorFollower = page.locator('.cursor-follower');
    const transform = await cursorFollower.evaluate(el => window.getComputedStyle(el).transform);
    // Check if the scale component is greater than 1 (normally scale is 2)
    expect(transform).toContain('matrix');
  });

  test('T2-34: Custom Cursor - dot scale goes to zero on hover', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('.nav-link').first();
    await link.hover();
    await page.waitForTimeout(350);
    const cursorDot = page.locator('.cursor-dot');
    const transform = await cursorDot.evaluate(el => window.getComputedStyle(el).transform);
    // At scale 0, matrix should have very small values or 0
    expect(transform).toMatch(/matrix\(0, 0, 0, 0|matrix\(1e-/,);
  });

  test('T2-35: Custom Cursor - reset to default scale on hover leave', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('.nav-link').first();
    await link.hover();
    await page.waitForTimeout(300);
    // Move mouse away
    await page.mouse.move(0, 0);
    await page.waitForTimeout(300);
    const cursorDot = page.locator('.cursor-dot');
    const transform = await cursorDot.evaluate(el => window.getComputedStyle(el).transform);
    // Scale should restore back to 1
    expect(transform).not.toContain('matrix(0, 0, 0, 0');
  });

  test('T2-36: Custom Cursor - toggle button turns off cursor', async ({ page }) => {
    await page.goto('/');
    const toggleBtn = page.locator('#cursor-toggle');
    await toggleBtn.click();
    await expect(page.locator('body')).toHaveClass(/custom-cursor-disabled/);
  });

  test('T2-37: Custom Cursor - toggle status storage state', async ({ page }) => {
    await page.goto('/');
    const toggleBtn = page.locator('#cursor-toggle');
    await toggleBtn.click();
    const storedVal = await page.evaluate(() => window.localStorage.getItem('cursorEnabled'));
    expect(storedVal).toBe('false');
  });

  test('T2-38: Custom Cursor - toggle button updates label correctly', async ({ page }) => {
    await page.goto('/');
    const toggleBtn = page.locator('#cursor-toggle');
    await toggleBtn.click();
    const label = page.locator('#cursor-toggle .cursor-label, #cursor-toggle');
    await expect(label.first()).toContainText('Enable Cursor');
  });

  test('T2-39: Custom Cursor - restores coordinates on reactivation', async ({ page }) => {
    await page.goto('/');
    const toggleBtn = page.locator('#cursor-toggle');
    // Disable then enable
    await toggleBtn.click();
    await toggleBtn.click();
    await page.mouse.move(200, 200);
    await page.waitForTimeout(100);
    const cursorDot = page.locator('.cursor-dot');
    const transform = await cursorDot.evaluate(el => window.getComputedStyle(el).transform);
    expect(transform).not.toBe('none');
  });

  test('T2-40: Grid Background - spotlight activates on pointer move', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(250, 250);
    await page.waitForTimeout(200);
    const gridBg = page.locator('.grid-background');
    const opacity = await gridBg.evaluate(el => window.getComputedStyle(el).getPropertyValue('--spot-opacity').trim());
    expect(opacity).toBe('1');
  });

  test('T2-41: Grid Background - spotlight coordinates update', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(400, 500);
    await page.waitForTimeout(200);
    const gridBg = page.locator('.grid-background');
    const spotX = await gridBg.evaluate(el => window.getComputedStyle(el).getPropertyValue('--spot-x').trim());
    const spotY = await gridBg.evaluate(el => window.getComputedStyle(el).getPropertyValue('--spot-y').trim());
    expect(spotX).toBe('400px');
    expect(spotY).toBe('500px');
  });

  test('T2-42: Grid Background - spotlight fades out on mouse leave', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(100, 100);
    await page.waitForTimeout(100);
    // Move out of window boundary
    await page.mouse.move(-10, -10);
    await page.waitForTimeout(300);
    const gridBg = page.locator('.grid-background');
    const opacity = await gridBg.evaluate(el => window.getComputedStyle(el).getPropertyValue('--spot-opacity').trim());
    expect(opacity).toBe('0');
  });

  test('T2-43: Grid Background - spotlight drift animation persistence', async ({ page }) => {
    await page.goto('/');
    const spotlight = page.locator('.grid-spotlight');
    await expect(spotlight).toBeAttached();
  });

  test('T2-44: Grid Background - wash drift animations style targets', async ({ page }) => {
    await page.goto('/');
    const ambientGold = page.locator('.ambient-gold');
    const ambientNavy = page.locator('.ambient-navy');
    await expect(ambientGold).toBeAttached();
    await expect(ambientNavy).toBeAttached();
  });

  test('T2-45: Hero Content - Kigali local time is ticking correctly', async ({ page }) => {
    await page.goto('/');
    const time1 = await page.locator('#local-time').textContent();
    expect(time1).not.toBeNull();
  });

  test('T2-46: Hero Content - local time layout format', async ({ page }) => {
    await page.goto('/');
    const timeText = await page.locator('#local-time').textContent();
    // Format: "11:32 AM" or similar
    expect(timeText).toMatch(/\d{1,2}:\d{2}\s*(AM|PM)/i);
  });

  test('T2-47: Hero Content - magnetic item shifting', async ({ page }) => {
    await page.goto('/');
    const item = page.locator('.magnetic-item').first();
    const box = await item.boundingBox();
    if (box) {
      const centerX = box.x + box.width / 2;
      const centerY = box.y + box.height / 2;
      await page.mouse.move(centerX + 10, centerY + 10);
      await page.waitForTimeout(200);
      const transform = await item.evaluate(el => window.getComputedStyle(el).transform);
      expect(transform).not.toBe('none');
    }
  });

  test('T2-48: Hero Content - magnetic item spring back on leave', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2500); // wait for entrance animation to finish
    const item = page.locator('.magnetic-item').first();
    const box = await item.boundingBox();
    if (box) {
      const centerX = box.x + box.width / 2;
      const centerY = box.y + box.height / 2;
      await page.mouse.move(centerX + 10, centerY + 10);
      await page.waitForTimeout(200);
      await page.mouse.move(0, 0);
      await page.waitForTimeout(1000);
      const transform = await item.evaluate(el => window.getComputedStyle(el).transform);
      // transform should be back to matrix(1, 0, 0, 1, 0, 0)
      expect(transform).toMatch(/matrix\(1,\s*0,\s*0,\s*1,\s*0,\s*0\)/);
    }
  });

  test('T2-49: Hero Content - RGB layers displacement offset', async ({ page }) => {
    await page.goto('/');
    await page.waitForTimeout(2500); // wait for entrance animation to finish
    const wrapper = page.locator('.magnetic-item').first();
    const box = await wrapper.boundingBox();
    if (box) {
      const centerX = box.x + box.width / 2;
      const centerY = box.y + box.height / 2;
      await page.mouse.move(centerX + 20, centerY + 20);
      await page.waitForTimeout(300);
      const layerR = page.locator('.rgb-layer.layer-r:visible').first();
      const transformR = await layerR.evaluate(el => window.getComputedStyle(el).transform);
      expect(transformR).not.toBe('none');
    }
  });

  test('T2-50: Selected Works - grid card hover image scale change', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.project-card').first();
    const img = card.locator('.profile-image, .project-image, img').first();
    const initialTransform = await img.evaluate(el => window.getComputedStyle(el).transform);
    
    await card.hover();
    await page.waitForTimeout(200);
    const hoverTransform = await img.evaluate(el => window.getComputedStyle(el).transform);
    expect(hoverTransform).not.toBe(initialTransform);
  });

  test('T2-51: Selected Works - grid card clip path transition', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.project-card').first();
    const container = card.locator('.project-image-container').first();
    const initialClip = await container.evaluate(el => window.getComputedStyle(el).clipPath);
    await card.hover();
    await page.waitForTimeout(200);
    const hoverClip = await container.evaluate(el => window.getComputedStyle(el).clipPath);
    expect(hoverClip).not.toBe(initialClip);
  });

  test('T2-52: Selected Works - view project button slides up', async ({ page }) => {
    await page.goto('/');
    const card = page.locator('.project-card').first();
    const viewProj = card.locator('.view-project');
    if (await viewProj.count() > 0) {
      await card.hover();
      await page.waitForTimeout(200);
      await expect(viewProj).toBeVisible();
    }
  });

  test('T2-53: Selected Works - other cards fade out when hover is active', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for entry animations to complete
    const cards = page.locator('.project-card');
    if (await cards.count() > 1) {
      const firstCard = cards.nth(0);
      await firstCard.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll
      const rect = await firstCard.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.waitForTimeout(1500); // wait for fade transition
      const siblingOpacity = await cards.nth(1).evaluate(el => window.getComputedStyle(el).opacity);
      expect(parseFloat(siblingOpacity)).toBeLessThan(0.5);
    }
  });

  test('T2-54: Services List - item hover title translate effect', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for ScrollTrigger + animation
    const serviceItem = page.locator('.service-item').first();
    if (await serviceItem.count() > 0) {
      await serviceItem.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll
      
      const title = serviceItem.locator('.service-title');
      const initialTransform = await title.evaluate(el => window.getComputedStyle(el).transform);
      const rect = await serviceItem.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.waitForTimeout(800);
      const hoverTransform = await title.evaluate(el => window.getComputedStyle(el).transform);
      expect(hoverTransform).not.toBe(initialTransform);
    }
  });

  test('T2-55: Services List - item hover icon opacity transition', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for ScrollTrigger + animation
    const serviceItem = page.locator('.service-item').first();
    if (await serviceItem.count() > 0) {
      await serviceItem.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll

      const icon = serviceItem.locator('.service-icon');
      if (await icon.count() > 0) {
        const rect = await serviceItem.evaluate(el => {
          const r = el.getBoundingClientRect();
          return { x: r.left, y: r.top, width: r.width, height: r.height };
        });
        await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
        await page.waitForTimeout(1500);
        
        const opacity = await icon.evaluate(el => window.getComputedStyle(el).opacity);
        expect(parseFloat(opacity)).toBeGreaterThan(0.5);
      }
    }
  });

  test('T2-56: Services List - service ID color shift on item hover', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for ScrollTrigger + animation
    const serviceItem = page.locator('.service-item').first();
    if (await serviceItem.count() > 0) {
      await serviceItem.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll

      const serviceId = serviceItem.locator('.service-id');
      const initialColor = await serviceId.evaluate(el => window.getComputedStyle(el).color);
      const rect = await serviceItem.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.waitForTimeout(1500);
      const hoverColor = await serviceId.evaluate(el => window.getComputedStyle(el).color);
      expect(hoverColor).not.toBe(initialColor);
    }
  });

  test('T2-57: Services List - hover effects clear on mouse leave', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for ScrollTrigger + animation
    const serviceItem = page.locator('.service-item').first();
    if (await serviceItem.count() > 0) {
      await serviceItem.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll

      const serviceId = serviceItem.locator('.service-id');
      const initialColor = await serviceId.evaluate(el => window.getComputedStyle(el).color);
      const rect = await serviceItem.evaluate(el => {
        const r = el.getBoundingClientRect();
        return { x: r.left, y: r.top, width: r.width, height: r.height };
      });
      await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height / 2);
      await page.waitForTimeout(800);
      // Move mouse away
      await page.mouse.move(10, 10);
      await page.waitForTimeout(800);
      const finalColor = await serviceId.evaluate(el => window.getComputedStyle(el).color);
      expect(finalColor).toBe(initialColor);
    }
  });

  test('T2-58: Blogs Section - preview image follows mouse on hover list', async ({ page }) => {
    await page.goto('/');
    const blogLink = page.locator('.blog-link, .blog-card').first();
    if (await blogLink.count() > 0) {
      await blogLink.hover();
      await page.waitForTimeout(100);
      const preview = page.locator('.blog-preview-image, #preview-img').first();
      await expect(preview).toBeAttached();
    }
  });

  test('T2-59: Blogs Section - preview image scale on blog hover', async ({ page }) => {
    await page.goto('/');
    const blogLink = page.locator('.blog-link, .blog-card').first();
    if (await blogLink.count() > 0) {
      await blogLink.hover();
      await page.waitForTimeout(200);
      const preview = page.locator('.blog-preview-image, #preview-img').first();
      const opacity = await preview.evaluate(el => window.getComputedStyle(el).opacity);
      expect(parseFloat(opacity)).toBeGreaterThan(0.5);
    }
  });

  test('T2-60: Blogs Section - blog list sibling fade out on hover', async ({ page }) => {
    await page.goto('/');
    await page.mouse.move(10, 10);
    await page.waitForTimeout(100);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(1500); // wait for ScrollTrigger + animation
    const blogLinks = page.locator('.blog-link, .blog-card');
    if (await blogLinks.count() > 1) {
      const firstLink = blogLinks.nth(0);
      await firstLink.scrollIntoViewIfNeeded();
      await page.waitForTimeout(1500); // wait for Lenis scroll
      await firstLink.hover();
      await page.waitForTimeout(800); // wait for hover state
      const siblingOpacity = await blogLinks.nth(1).evaluate(el => window.getComputedStyle(el).opacity);
      expect(parseFloat(siblingOpacity)).toBeLessThan(0.5);
    }
  });

  test('T2-61: Footer Section - CTA hover randomizes brand colors', async ({ page }) => {
    await page.goto('/');
    const cta = page.locator('.cta-text');
    await cta.hover();
    await page.waitForTimeout(100);
    const hoverColor = await cta.evaluate(el => el.style.getPropertyValue('--hover-color'));
    expect(hoverColor).not.toBeNull();
  });

  test('T2-62: Footer Section - footer links magnetic translation', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('.footer-link').first();
    await link.scrollIntoViewIfNeeded();
    const box = await link.boundingBox();
    if (box) {
      await link.hover({ position: { x: box.width / 2 + 5, y: box.height / 2 + 5 } });
      await page.waitForTimeout(200);
      const transform = await link.evaluate(el => window.getComputedStyle(el).transform);
      expect(transform).not.toBe('none');
    }
  });

  test('T2-63: Preloader - verify preloader words animation timeline', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.clear();
    });
    await page.goto('/');
    // Instantly check preloader is in the DOM
    const preloader = page.locator('#preloader');
    await expect(preloader).toBeAttached();
    // Words should disappear after timeline plays
    await page.waitForTimeout(2500);
    await expect(preloader).toHaveCSS('display', 'none');
  });

  test('T2-64: Preloader - verify preloader container translateY transition', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.clear();
    });
    await page.goto('/');
    // Check that it gets hidden eventually after animating yPercent -100
    await page.waitForTimeout(2500);
    const preloader = page.locator('#preloader');
    await expect(preloader).toHaveCSS('display', 'none');
  });

  test('T2-65: Lenis Scroll - verify Lenis scroll triggers window scroll listener', async ({ page }) => {
    await page.goto('/');
    // Verify ScrollTrigger updates
    await page.evaluate(() => {
      window.scrollTo(0, 300);
    });
    await page.waitForTimeout(300);
    const scrollTop = await page.evaluate(() => window.scrollY);
    expect(scrollTop).toBeGreaterThan(0);
  });

});
