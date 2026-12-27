import { test, expect } from '@playwright/test';

// HangarBook is answered for here: these tests are about the form being on
// this site. HangarBook's own cover the form, and its e2e-website.mjs both together.
const TOKEN = 'made-up-token-for-the-tests';
const LINK = `/pilot-history#${TOKEN}`;
const FORM = {
  state: 'open', reference: 'PH-TEST0001', pilotName: 'Dana Whitfield', sentBy: 'Avery', practice: true,
  expiresAt: '2030-01-10T12:00:00.000Z', answers: null, step: 0, version: 0, savedAt: null,
};

async function hangarbook(page, opened = { json: FORM }) {
  const sent = [];
  await page.route('**/api/pilot-form/**', async (route) => {
    const step = new URL(route.request().url()).pathname.split('/').pop();
    sent.push({ step, body: route.request().postDataJSON() });
    if (step === 'open') return route.fulfill(opened);
    return route.fulfill({ json: { version: sent.length, savedAt: new Date().toISOString() } });
  });
  return sent;
}

test.describe('pilot history form', () => {
  test('opens under OptiSky\'s name, asks only this site, and breaks no rule of the page', async ({ page, baseURL }) => {
    const problems = [];
    const elsewhere = [];
    page.on('console', (msg) => { if (msg.type() === 'error') problems.push(msg.text()); });
    page.on('pageerror', (err) => problems.push(err.message));
    page.on('request', (req) => { if (!req.url().startsWith(baseURL)) elsewhere.push(req.url()); });
    const sent = await hangarbook(page);
    await page.goto(LINK);
    await expect(page.getByRole('heading', { level: 1, name: 'About you' })).toBeVisible();
    const logo = page.getByRole('img', { name: 'OptiSky' });
    await expect(logo).toBeVisible();
    expect((await logo.locator('use').boundingBox()).width).toBeGreaterThan(130);
    await expect(page.getByText('Practice form. Use made-up details.')).toBeVisible();
    await expect(page.locator('input').first()).toHaveCSS('font-family', /Montserrat/);
    expect(sent[0].body).toEqual({ token: TOKEN, form: expect.stringMatching(/^[0-9a-f]{16}$/) });
    expect(problems).toEqual([]);
    expect(elsewhere).toEqual([]);
  });

  test('saves as it goes, once there is a date of birth to come back with', async ({ page }) => {
    const sent = await hangarbook(page);
    await page.goto(LINK);
    await page.getByLabel('Date of birth').fill('03091974');
    await expect(page.getByText(/^Saved/)).toBeVisible();
    expect(sent.at(-1)).toMatchObject({ step: 'save', body: { answers: { fullName: 'Dana Whitfield', dateOfBirth: '1974-03-09' } } });
  });

  test('a link that has run out says so, with someone to call', async ({ page }) => {
    await hangarbook(page, { status: 404, json: { error: 'This link is not working any more. Ask the person who sent it for a new one.' } });
    await page.goto(LINK);
    await expect(page.getByRole('heading', { name: 'This link is closed' })).toBeVisible();
    await expect(page.getByRole('link', { name: '(972) 848-2022' })).toHaveAttribute('href', 'tel:+19728482022');
  });

  test('is kept out of search, caches and other sites\' frames', async ({ request }) => {
    const headers = (await request.get('/pilot-history')).headers();
    expect(headers['x-robots-tag']).toContain('noindex');
    expect(headers['cache-control']).toContain('no-store');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['content-security-policy']).toContain("default-src 'none'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
  });

  for (const width of [320, 393, 768, 1280]) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await hangarbook(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(LINK);
      await expect(page.getByLabel('Date of birth')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
  }
});
