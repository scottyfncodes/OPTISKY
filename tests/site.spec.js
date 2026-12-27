import { test, expect } from '@playwright/test';

const PHONE = 'tel:+19728482022';
const LISTINGS = 'https://www.controller.com/listings/for-sale/optisky/aircraft/?AccountCRMID=614910';

const isMobile = (testInfo) => testInfo.project.name === 'iphone';

// Page views from a test are not visits, and Pulse's host turns away a browser that loads this often.
test.beforeEach(({ page }) => page.route('https://haveanapp-pulse-collect.vercel.app/**', (route) => (
  route.fulfill({ contentType: 'application/javascript', body: '' })
)));

test.describe('OptiSky home page', () => {
  test('loads without console errors or failed requests', async ({ page }) => {
    const problems = [];
    page.on('console', (msg) => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', (err) => problems.push(err.message));
    page.on('requestfailed', (req) => problems.push(`failed: ${req.url()}`));
    page.on('response', (res) => { if (res.status() >= 400) problems.push(`${res.status()}: ${res.url()}`); });

    await page.goto('/', { waitUntil: 'networkidle' });
    // Bring lazy images into view so their requests are covered too.
    await page.locator('#aircraft').scrollIntoViewIfNeeded();
    await page.locator('.site-footer').scrollIntoViewIfNeeded();
    await page.waitForLoadState('networkidle');

    expect(problems).toEqual([]);
    await expect(page.locator('script[src="https://haveanapp-pulse-collect.vercel.app/p.js"]')).toHaveCount(1);
    await expect(page).toHaveTitle(/OptiSky/);
    await expect(page.locator('h1')).toHaveText('Turnkey Solutions for the Sky');
    await expect(page.locator('#expertise-title')).toHaveText(/Expert guidance\s+for every\s+mile\s+ahead\./);
  });

  test('every image renders', async ({ page }) => {
    await page.goto('/');
    for (const img of await page.locator('img').all()) {
      await img.scrollIntoViewIfNeeded();
      await expect.poll(() => img.evaluate((el) => el.complete && el.naturalWidth > 0)).toBe(true);
    }
  });

  test('the logo is OptiSky\'s own, part of the page, and reads on photo and ivory', async ({ page }) => {
    await page.goto('/');
    const brand = page.locator('.site-header .brand');
    await expect(brand).toHaveAccessibleName(/^OptiSky/);
    await expect(page.locator('.site-header img')).toHaveCount(0);
    expect((await brand.locator('.logo use').boundingBox()).width).toBeGreaterThan(130);
    const lettering = () => brand.locator('.logo').evaluate((el) => getComputedStyle(el).color);
    expect(await lettering()).toBe('rgb(247, 247, 245)');
    await page.evaluate(() => window.scrollTo(0, 1600));
    await expect.poll(lettering).toBe('rgb(11, 45, 74)');
  });

  for (const width of [320, 375, 393, 430, 768, 820, 921, 1024, 1280, 1920]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/');
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(overflow).toBe(0);
    });
  }

  test('in-page links all point at existing sections', async ({ page }) => {
    await page.goto('/');
    const hrefs = await page.locator('a[href^="#"]').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(hrefs.length).toBeGreaterThan(5);
    for (const href of new Set(hrefs)) {
      await expect(page.locator(href), `${href} target`).toHaveCount(1);
    }
  });

  test('phone CTAs use the verified number', async ({ page }) => {
    await page.goto('/');
    const tels = await page.locator('a[href^="tel:"]').evaluateAll((els) => els.map((el) => el.getAttribute('href')));
    expect(tels.length).toBeGreaterThanOrEqual(5);
    expect(new Set(tels)).toEqual(new Set([PHONE]));
    await expect(page.locator('.hero a[href^="tel:"]')).toBeVisible();
    await expect(page.locator('#contact a.contact-phone')).toHaveText(/\(972\) 848-2022/);
  });

  test('asking for a quote is the first thing to do, on the page and in the menu', async ({ page }) => {
    await page.route('https://hangarbook.vercel.app/**', (route) => route.fulfill({ json: { open: false }, headers: { 'access-control-allow-origin': '*' } }));
    await page.goto('/');
    const primaries = page.locator('a.nav-cta, .hero .button--primary');
    await expect(primaries).toHaveCount(2);
    for (const cta of await primaries.all()) {
      await expect(cta).toHaveText('Request a quote');
      await expect(cta).toHaveAttribute('href', '/request-insurance-quote');
    }
    await page.locator('.hero .button--primary').click();
    await expect(page.getByRole('heading', { level: 1, name: 'Request an insurance quote' })).toBeVisible();
  });

  test('"Talk with OptiSky" leads to the contact section', async ({ page }) => {
    await page.goto('/');
    await page.locator('.intro .text-link').click();
    await expect(page).toHaveURL(/#contact$/);
    await expect(page.locator('#contact h2')).toBeInViewport();
    await expect(page.locator('#contact [data-call-button]')).toHaveAttribute('href', PHONE);
  });

  for (const width of [921, 1000, 1100]) {
    test(`the menu fits on one line at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto('/');
      const brand = await page.locator('.site-header .brand').boundingBox();
      const boxes = await Promise.all((await page.locator('.primary-nav a').all()).map((a) => a.boundingBox()));
      expect(boxes[0].x - (brand.x + brand.width)).toBeGreaterThanOrEqual(20);
      for (const box of boxes) expect(box.height).toBeLessThanOrEqual(46);
    });
  }

  test('each service has concrete deliverables and its own CTA', async ({ page }, testInfo) => {
    await page.goto('/');
    const services = page.locator('.service');
    await expect(services).toHaveCount(3);
    const expected = ['Acquire & sell', 'Manage', 'Protect'];
    for (const [i, service] of (await services.all()).entries()) {
      await expect(service).toHaveAttribute('data-service', expected[i]);
      expect(await service.locator('.service-list li').count()).toBeGreaterThanOrEqual(3);
      // Insurance has a form. For the others touch devices call directly; mouse devices go to the contact section.
      const href = i === 2 ? '/request-insurance-quote' : isMobile(testInfo) ? PHONE : '#contact';
      await expect(service.locator('.service-link')).toHaveAttribute('href', href);
    }
    await expect(services.nth(2).locator('.service-link')).toHaveText(/insurance quote/i);
  });

  test('aircraft listings link opens Controller.com safely', async ({ page }) => {
    await page.goto('/');
    const link = page.locator('#aircraft a.button');
    await expect(link).toHaveAttribute('href', LISTINGS);
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', /noopener/);
  });

  test('saved contact card is downloadable', async ({ page, request }) => {
    await page.goto('/');
    const res = await request.get('/optisky.vcf');
    expect(res.status()).toBe(200);
    const body = await res.text();
    expect(body).toContain('TEL;TYPE=WORK,VOICE:+1-972-848-2022');
    expect(body).toContain('Addison;TX');
  });

  test('desktop contact card offers to copy the number instead of dialing', async ({ page, context }, testInfo) => {
    test.skip(isMobile(testInfo), 'desktop layout only');
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.goto('/');
    await expect(page.locator('[data-call-button]')).toBeHidden();
    const copy = page.locator('[data-copy-phone]');
    await expect(copy).toBeVisible();
    await copy.click();
    await expect(copy).toHaveText('Number copied');
    await expect(page.locator('[data-copy-status]')).toHaveText(/copied/);
    expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('(972) 848-2022');
    await expect(page.locator('#contact a.contact-phone')).toHaveAttribute('href', PHONE);
  });

  test('service lists are always open on desktop', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'desktop layout only');
    await page.goto('/');
    for (const el of await page.locator('.service-more').all()) {
      await expect(el).toHaveAttribute('open', '');
      await expect(el.locator('summary')).toBeHidden();
      await expect(el.locator('.service-list li').first()).toBeVisible();
    }
  });

  test('desktop navigation reaches each section', async ({ page }, testInfo) => {
    test.skip(isMobile(testInfo), 'desktop layout only');
    await page.goto('/');
    await expect(page.locator('.menu-toggle')).toBeHidden();
    for (const id of ['about', 'expertise', 'approach', 'aircraft']) {
      await page.locator(`.primary-nav a[href="#${id}"]`).click();
      await expect(page).toHaveURL(new RegExp(`#${id}$`));
      await expect(page.locator(`#${id}`)).toBeInViewport();
    }
  });

  test('header becomes solid after scrolling', async ({ page }) => {
    await page.goto('/');
    const header = page.locator('.site-header');
    await expect(header).not.toHaveClass(/is-solid/);
    await page.mouse.wheel(0, 600);
    await expect(header).toHaveClass(/is-solid/);
  });

  test('dimension lines are drawn out when the aircraft are reached', async ({ page }) => {
    await page.goto('/');
    const lineup = page.locator('[data-lineup]');
    await expect(lineup).toHaveClass(/is-waiting/);
    await lineup.scrollIntoViewIfNeeded();
    await expect(lineup).not.toHaveClass(/is-waiting/);
  });

  test('the aircraft are drawn to one scale', async ({ page }) => {
    await page.goto('/');
    const perFoot = await page.locator('.elevation').evaluateAll((els) =>
      els.map((el) => el.querySelector('svg').getBoundingClientRect().width / parseFloat(el.querySelector('.dimension').textContent)));
    expect(perFoot).toHaveLength(4);
    for (const ratio of perFoot) expect(ratio).toBeCloseTo(perFoot[0], 1);
  });

  // The headline stands in open sky and the copy on the ramp, clear of the jet.
  for (const [width, height] of [[320, 568], [375, 667], [390, 844], [430, 932]]) {
    test(`the hero words clear the jet at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      const [photo, title, copy] = await Promise.all(['.hero-photo img', '.hero h1', '.hero-copy'].map((s) => page.locator(s).boundingBox()));
      // In the tall frame the tail tops out 39% of the way down and the wheels stand at 69%.
      expect(title.y + title.height).toBeLessThanOrEqual(photo.y + photo.height * 0.392);
      expect(copy.y).toBeGreaterThanOrEqual(photo.y + photo.height * 0.69);
    });
  }

  // On wider screens the tailplane reaches in from the right: the headline ends above it or before it.
  for (const [width, height] of [[921, 700], [1024, 768], [1200, 900], [1280, 800], [1440, 900]]) {
    test(`the headline clears the tail at ${width}x${height}`, async ({ page }) => {
      await page.setViewportSize({ width, height });
      await page.goto('/');
      await page.evaluate(() => document.fonts.ready);
      const photo = await page.locator('.hero-photo').boundingBox();
      const lastLine = await page.locator('.hero h1 .nowrap').boundingBox();
      // The frame is 16:9 and held to the right; the tailplane's tip is 46% across and 29% down.
      const tip = { x: photo.x + photo.width - photo.height * (16 / 9) * 0.54, y: photo.y + photo.height * 0.29 };
      const baseline = lastLine.y + lastLine.height * 0.8;
      expect(baseline <= tip.y || lastLine.x + lastLine.width <= tip.x).toBe(true);
    });
  }

  test('keyboard users can skip to content and see focus', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');
    const skip = page.locator('.skip-link');
    await expect(skip).toBeFocused();
    await expect(skip).toBeInViewport();
    const outline = await skip.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).not.toBe('none');
  });
});

test.describe('mobile navigation', () => {
  test.beforeEach(async ({ page }, testInfo) => {
    test.skip(!isMobile(testInfo), 'mobile layout only');
    await page.goto('/');
  });

  test('opens, closes, and moves focus correctly', async ({ page }) => {
    const toggle = page.locator('.menu-toggle');
    const nav = page.locator('#primary-nav');
    await expect(toggle).toBeVisible();
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(nav).toBeHidden();

    await toggle.tap();
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await expect(toggle).toHaveAccessibleName('Close menu');
    await expect(nav).toBeVisible();
    await expect(nav.locator('a').first()).toBeFocused();

    await page.keyboard.press('Escape');
    await expect(toggle).toHaveAttribute('aria-expanded', 'false');
    await expect(toggle).toHaveAccessibleName('Open menu');
    await expect(nav).toBeHidden();
    await expect(toggle).toBeFocused();
  });

  test('tapping a link navigates and closes the menu', async ({ page }) => {
    await page.locator('.menu-toggle').tap();
    await page.locator('#primary-nav a[href="#approach"]').tap();
    await expect(page.locator('#primary-nav')).toBeHidden();
    await expect(page).toHaveURL(/#approach$/);
    await expect(page.locator('#approach h2')).toBeInViewport();
  });

  test('tapping outside closes the menu', async ({ page }) => {
    await page.locator('.menu-toggle').tap();
    await expect(page.locator('#primary-nav')).toBeVisible();
    await page.locator('#primary-nav').evaluate(() => document.body.click());
    await expect(page.locator('#primary-nav')).toBeHidden();
  });

  test('menu works with the keyboard alone', async ({ page }) => {
    const toggle = page.locator('.menu-toggle');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await expect(toggle).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('Tab');
    await expect(page.locator('#primary-nav a[href="#expertise"]')).toBeFocused();
  });

  test('header call button is a labelled, direct phone link', async ({ page }) => {
    const call = page.locator('.header-call');
    await expect(call).toBeVisible();
    await expect(call).toHaveAttribute('href', PHONE);
    await expect(call).toHaveText('Call');
  });

  test('service lists fold away and open on tap', async ({ page }) => {
    const first = page.locator('.service-more').first();
    await expect(first).not.toHaveAttribute('open', '');
    await expect(first.locator('.service-list')).toBeHidden();
    await first.locator('summary').tap();
    await expect(first.locator('.service-list li').first()).toBeVisible();
  });

  test('contact card keeps the call button', async ({ page }) => {
    await expect(page.locator('#contact [data-call-button]')).toBeVisible();
    await expect(page.locator('[data-copy-phone]')).toBeHidden();
  });

  test('primary tap targets are at least 44px', async ({ page }) => {
    const targets = page.locator('.site-header a, .site-header button, .hero a, .service-link, #aircraft a, #contact a, .site-footer a');
    for (const el of await targets.all()) {
      if (!(await el.isVisible())) continue;
      const box = await el.boundingBox();
      expect(box.height, await el.evaluate((n) => n.outerHTML.slice(0, 80))).toBeGreaterThanOrEqual(44);
    }
  });

  test('hero headline and primary CTA are visible without scrolling', async ({ page }) => {
    await expect(page.locator('h1')).toBeInViewport();
    await expect(page.locator('.hero .button--primary')).toBeInViewport();
  });
});

test.describe('site files', () => {
  test('unknown paths return the branded 404 page', async ({ page }) => {
    const res = await page.goto('/this-page-does-not-exist');
    expect(res.status()).toBe(404);
    await expect(page.locator('h1')).toHaveText('Off course.');
    await expect(page.locator('a[href="/"]').first()).toBeVisible();
  });

  test('robots, manifest, and social image are served', async ({ request }) => {
    for (const path of ['/robots.txt', '/site.webmanifest', '/og-image.jpg', '/favicon.svg', '/apple-touch-icon.png']) {
      const res = await request.get(path);
      expect(res.status(), path).toBe(200);
    }
  });

  test('reduced-motion preference disables smooth scrolling', async ({ browser }) => {
    const context = await browser.newContext({ reducedMotion: 'reduce' });
    const page = await context.newPage();
    await page.goto(test.info().project.use.baseURL + '/');
    expect(await page.evaluate(() => getComputedStyle(document.documentElement).scrollBehavior)).toBe('auto');
    await context.close();
  });
});
