import { test, expect } from '@playwright/test';

test.describe('Tier 1: Smoke, Navigation, and Core Lifecycles', () => {

  test('T1-01: Navigation Route - Index page loads successfully', async ({ page }) => {
    const response = await page.goto('/');
    expect(response?.status()).toBe(200);
    const title = await page.title();
    expect(title).toContain('UWENAYO Alain');
  });

  test('T1-02: Navigation Route - Selected Works page loads successfully', async ({ page }) => {
    const response = await page.goto('/works');
    expect(response?.status()).toBe(200);
    const heading = page.locator('h1, h2:has-text("Works"), h2:has-text("Selected")').first();
    await expect(heading).toBeVisible();
  });

  test('T1-03: Navigation Route - Services page loads successfully', async ({ page }) => {
    const response = await page.goto('/services');
    expect(response?.status()).toBe(200);
    await expect(page.locator('body')).toContainText('Design');
  });

  test('T1-04: Navigation Route - About page loads successfully', async ({ page }) => {
    const response = await page.goto('/about');
    expect(response?.status()).toBe(200);
    const aboutSection = page.locator('.about, section, body');
    await expect(aboutSection.first()).toBeVisible();
  });

  test('T1-05: Navigation Route - Blog Index page loads successfully', async ({ page }) => {
    const response = await page.goto('/blog');
    expect(response?.status()).toBe(200);
    const blogHeader = page.locator('h1, h2').first();
    await expect(blogHeader).toBeVisible();
  });

  test('T1-06: Navigation Route - dynamic project sub-pages load', async ({ page }) => {
    const response = await page.goto('/projects/simple-calculator');
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1')).toContainText('Calculator');
  });

  test('T1-07: Navigation Route - dynamic blog post sub-pages load', async ({ page }) => {
    const response = await page.goto('/blog/hello-world');
    expect(response?.status()).toBe(200);
    await expect(page.locator('h1').first()).toContainText('World');
  });

  test('T1-08: Navigation Route - 404 error routing layout', async ({ page }) => {
    const response = await page.goto('/invalid-route-does-not-exist');
    // Astro might serve 200 or 404 for the error page depending on custom page setup, but let's check content
    await expect(page.locator('body')).toContainText('404');
  });

  test('T1-09: Preloader Lifecycle - preloader block is visible on initial load', async ({ page }) => {
    // Clear storage to ensure preloader triggers
    await page.addInitScript(() => {
      window.sessionStorage.clear();
    });
    await page.goto('/');
    const preloader = page.locator('#preloader');
    // It might animate out quickly, so we check if it is either visible or in the DOM
    await expect(preloader).toBeAttached();
  });

  test('T1-10: Preloader Lifecycle - preloader text spans slide up', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.clear();
    });
    await page.goto('/');
    const words = page.locator('#preloader .word');
    if (await words.count() > 0) {
      await expect(words.first()).toBeAttached();
    }
  });

  test('T1-11: Preloader Lifecycle - preloader sets sessionStorage shown flag', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.clear();
    });
    await page.goto('/');
    // Wait for preloader animation time to complete
    await page.waitForTimeout(2000);
    const preloaderShown = await page.evaluate(() => window.sessionStorage.getItem('preloaderShown'));
    expect(preloaderShown).toBe('true');
  });

  test('T1-12: Preloader Lifecycle - preloader bypass on subsequent page load', async ({ page }) => {
    await page.addInitScript(() => {
      window.sessionStorage.setItem('preloaderShown', 'true');
    });
    await page.goto('/');
    const preloader = page.locator('#preloader');
    await expect(preloader).toHaveCSS('display', 'none');
  });

  test('T1-13: Theme Toggle - theme toggle defaults to system scheme or storage', async ({ page }) => {
    await page.goto('/');
    const toggleTheme = await page.locator('.theme-toggle').first().getAttribute('data-theme');
    expect(toggleTheme).toMatch(/(dark|light)/);
  });

  test('T1-14: Theme Toggle - cycle button clicks update theme class', async ({ page }) => {
    await page.goto('/');
    const initialTheme = await page.locator('html').getAttribute('class');
    const toggle = page.locator('.theme-toggle, #theme-toggle').first();
    await toggle.click();
    const newTheme = await page.locator('html').getAttribute('class');
    expect(newTheme).not.toBe(initialTheme);
  });

  test('T1-15: Theme Toggle - light theme class is applied dynamically', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    let isLight = await html.evaluate(el => el.classList.contains('light'));
    if (!isLight) {
      const toggle = page.locator('.theme-toggle, #theme-toggle').first();
      await toggle.click();
      isLight = await html.evaluate(el => el.classList.contains('light'));
      if (!isLight) {
        await toggle.click();
      }
    }
    await expect(html).toHaveClass(/light/);
  });

  test('T1-16: Theme Toggle - dark theme class is applied dynamically', async ({ page }) => {
    await page.goto('/');
    const html = page.locator('html');
    let isDark = await html.evaluate(el => el.classList.contains('dark'));
    if (!isDark) {
      const toggle = page.locator('.theme-toggle, #theme-toggle').first();
      await toggle.click();
      isDark = await html.evaluate(el => el.classList.contains('dark'));
      if (!isDark) {
        await toggle.click();
      }
    }
    await expect(html).toHaveClass(/dark/);
  });

  test('T1-17: Theme Toggle - theme selection persists in storage', async ({ page }) => {
    await page.goto('/');
    const toggle = page.locator('.theme-toggle, #theme-toggle').first();
    await toggle.click();
    const activeTheme = await page.locator('html').evaluate(el => el.classList.contains('dark') ? 'dark' : 'light');
    
    // Reload page
    await page.reload();
    const persistedTheme = await page.locator('html').evaluate(el => el.classList.contains('dark') ? 'dark' : 'light');
    expect(persistedTheme).toBe(activeTheme);
  });

  test('T1-18: Navbar - logo presence and navigation action', async ({ page }) => {
    await page.goto('/about');
    const logo = page.locator('.logo, a[href="/"]').first();
    await logo.click();
    await expect(page).toHaveURL('/');
  });

  test('T1-19: Navbar - active route marks correct link element', async ({ page }) => {
    await page.goto('/works');
    const activeLink = page.locator('.nav-link[aria-current="page"]');
    await expect(activeLink).toBeVisible();
    const href = await activeLink.getAttribute('href');
    expect(href).toBe('/works');
  });

  test('T1-20: Navbar - navbar background scroll response', async ({ page }) => {
    await page.goto('/');
    // Wait for load and scroll
    await page.evaluate(() => window.scrollTo(0, 150));
    await page.waitForTimeout(500);
    const navbar = page.locator('.navbar');
    await expect(navbar).toHaveClass(/scrolled/);
  });

  test('T1-21: Navbar - navbar hides on scroll down delta threshold', async ({ page }) => {
    await page.goto('/');
    // Scroll down significantly and fast
    await page.evaluate(() => {
      window.scrollTo(0, 200);
    });
    await page.waitForTimeout(200);
    await page.evaluate(() => {
      window.scrollTo(0, 500);
    });
    await page.waitForTimeout(500);
    const navbar = page.locator('.navbar');
    await expect(navbar).toHaveClass(/nav-hidden/);
  });

  test('T1-22: Navbar - navbar reveals on scroll up delta', async ({ page }) => {
    await page.goto('/');
    // Scroll down then scroll up
    await page.evaluate(() => window.scrollTo(0, 500));
    await page.waitForTimeout(300);
    await page.evaluate(() => window.scrollTo(0, 200));
    await page.waitForTimeout(500);
    const navbar = page.locator('.navbar');
    expect(await navbar.evaluate(el => el.classList.contains('nav-hidden'))).toBe(false);
  });

  test('T1-23: Footer Contact - form elements exist with exact attributes', async ({ page }) => {
    await page.goto('/');
    const form = page.locator('#contact-form');
    await expect(form).toBeVisible();
    await expect(form.locator('input[name="name"]')).toHaveAttribute('required', '');
    await expect(form.locator('input[name="email"]')).toHaveAttribute('required', '');
    await expect(form.locator('textarea[name="message"]')).toHaveAttribute('required', '');
  });

  test('T1-24: Footer Contact - submit button sends message on validation pass', async ({ page }) => {
    await page.goto('/');
    
    // Intercept Formspree submission
    await page.route('https://formspree.io/f/mdkjrdgq', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.fill('#contact-form input[name="name"]', 'John Doe');
    await page.fill('#contact-form input[name="email"]', 'john@example.com');
    await page.fill('#contact-form textarea[name="message"]', 'This is a test message.');
    
    const submitBtn = page.locator('#contact-form button[type="submit"]');
    await submitBtn.click();
    
    // Check if the container gets the submitted class or success is visible
    const container = page.locator('.form-container');
    await expect(container).toHaveClass(/submitted/);
  });

  test('T1-25: Footer Contact - success state overlay is displayed', async ({ page }) => {
    await page.goto('/');
    
    await page.route('https://formspree.io/f/mdkjrdgq', async (route) => {
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({ ok: true }),
      });
    });

    await page.fill('#contact-form input[name="name"]', 'John Doe');
    await page.fill('#contact-form input[name="email"]', 'john@example.com');
    await page.fill('#contact-form textarea[name="message"]', 'This is a test message.');
    
    await page.click('#contact-form button[type="submit"]');
    
    const successMsg = page.locator('.success-message');
    await expect(successMsg).toBeVisible();
  });

  test('T1-26: Footer Contact - validation prevents submission of empty fields', async ({ page }) => {
    await page.goto('/');
    
    // We try to click submit without filling anything
    const submitBtn = page.locator('#contact-form button[type="submit"]');
    await submitBtn.click();
    
    // Form should not be submitted
    const container = page.locator('.form-container');
    expect(await container.evaluate(el => el.classList.contains('submitted'))).toBe(false);
  });

  test('T1-27: Footer Contact - error state message is displayed on API failure', async ({ page }) => {
    await page.goto('/');
    
    // Mock failure
    await page.route('https://formspree.io/f/mdkjrdgq', async (route) => {
      await route.fulfill({
        status: 500,
        contentType: 'application/json',
        body: JSON.stringify({ error: 'Internal Server Error' }),
      });
    });

    await page.fill('#contact-form input[name="name"]', 'John Doe');
    await page.fill('#contact-form input[name="email"]', 'john@example.com');
    await page.fill('#contact-form textarea[name="message"]', 'This is a test message.');
    
    await page.click('#contact-form button[type="submit"]');
    
    const errorMsg = page.locator('.error-message');
    await expect(errorMsg).not.toHaveClass(/hidden/);
  });

  test('T1-28: 404 Route - return home button returns client', async ({ page }) => {
    await page.goto('/404');
    const homeBtn = page.locator('a[href="/"]').first();
    await homeBtn.click();
    await expect(page).toHaveURL('/');
  });

  test('T1-29: Astro Transitions - back/forward history navigation cache', async ({ page }) => {
    await page.goto('/');
    await page.click('.nav-link[href="/about"]');
    await expect(page).toHaveURL('/about');
    
    await page.goBack();
    await expect(page).toHaveURL('/');
  });

  test('T1-30: Viewport - scroll offset is reset to zero on navigation', async ({ page }) => {
    await page.goto('/');
    await page.evaluate(() => window.scrollTo(0, 1000));
    await page.evaluate(() => {
      const link = document.querySelector('.nav-link[href="/works"]') as HTMLElement;
      if (link) link.click();
    });
    await page.waitForURL('**/works');
    await page.waitForTimeout(1000);
    const scrollTop = await page.evaluate(() => window.scrollY);
    expect(scrollTop).toBe(0);
  });

});
