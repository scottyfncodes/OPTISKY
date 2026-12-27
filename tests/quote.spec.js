import { test, expect } from '@playwright/test';

// HangarBook is answered for here: these tests are about the page. Its own
// tests cover who may send a request and what becomes of one.
const API = 'https://hangarbook.vercel.app/api/public/quotes/';
const PAGE = '/request-insurance-quote';

async function hangarbook(page, answers = {}) {
  const sent = [];
  await page.route(`${API}**`, async (route) => {
    const path = route.request().url().slice(API.length);
    const body = route.request().postDataJSON() ?? {};
    sent.push({ path, body });
    const answer = {
      status: { open: true, practice: false, coverages: [{ id: 'a', label: 'Cover A' }, { id: 'b', label: 'Cover B' }] },
      check: { eligible: true },
      submit: { reference: 'QR-TEST0001' },
      ...answers,
    }[path];
    if (answer === 'offline') return route.abort();
    const { httpStatus = 200, ...reply } = typeof answer === 'function' ? answer(body) : answer;
    return route.fulfill({ status: httpStatus, json: reply, headers: { 'access-control-allow-origin': '*' } });
  });
  return sent;
}

async function choose(page, state = 'TX') {
  await page.getByLabel('State where the aircraft is based').selectOption(state);
  await page.getByLabel('Cover A').check();
  await page.getByRole('button', { name: 'Continue' }).click();
}

async function fill(page) {
  await page.getByLabel('Your name').fill('Morgan Ellery');
  await page.getByRole('textbox', { name: 'Email' }).fill('morgan@example.com');
  await page.getByRole('radio', { name: 'Email' }).check();
  await page.getByLabel('Make').fill('Cirrus');
  await page.getByLabel('Model').fill('SR22');
  await page.getByLabel('How it is used').selectOption('Personal and pleasure');
  await page.getByRole('checkbox').check();
}

test.describe('insurance quote request', () => {
  test('asks visitors to call while requests are closed', async ({ page }) => {
    await hangarbook(page, { status: { open: false } });
    await page.goto(PAGE);
    await expect(page.getByRole('heading', { name: 'Please call us for a quote' })).toBeVisible();
    await expect(page.locator('form:visible')).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Call (972) 848-2022' })).toHaveAttribute('href', 'tel:+19728482022');
  });

  test('asks nothing personal before the state and cover are accepted', async ({ page }) => {
    const sent = await hangarbook(page, { check: ({ state }) => (state === 'TX' ? { eligible: true } : { eligible: false, message: 'Not in California. Call (972) 848-2022 to ask.' }) });
    await page.goto(PAGE);
    await page.getByRole('button', { name: 'Continue' }).click();
    await expect(page.getByText('Choose a type of insurance')).toBeVisible();
    await choose(page, 'CA');
    await expect(page.getByRole('status')).toContainText('Not in California');
    await expect(page.getByLabel('Your name')).toBeHidden();
    await choose(page, 'TX');
    await expect(page.getByLabel('Your name')).toBeVisible();
    await expect(page.getByText('Cover A, aircraft based in Texas')).toBeVisible();
    for (const { path, body } of sent.filter((s) => s.path === 'check')) expect(Object.keys(body).sort(), path).toEqual(['coverage', 'state']);
  });

  test('sends one request, and is clear that it is not coverage', async ({ page }) => {
    const sent = await hangarbook(page);
    await page.goto(PAGE);
    await choose(page);
    await fill(page);
    await page.getByRole('button', { name: 'Send request' }).dblclick();
    await expect(page.getByRole('heading', { name: 'Request received' })).toBeFocused();
    await expect(page.getByText('QR-TEST0001')).toBeVisible();
    await expect(page.getByText('No coverage is in place because of this request.')).toBeVisible();
    const submits = sent.filter((s) => s.path === 'submit');
    expect(submits).toHaveLength(1);
    expect(submits[0].body).toMatchObject({ state: 'TX', coverage: 'a', name: 'Morgan Ellery', acknowledged: true, website: '' });
    expect(submits[0].body.requestKey).toMatch(/^[0-9a-f]{32}$/);
  });

  test('says what is wrong beside the answer, until it is changed', async ({ page }) => {
    const sent = await hangarbook(page);
    await page.goto(PAGE);
    await choose(page);
    await page.getByRole('button', { name: 'Send request' }).click();
    const name = page.getByLabel('Your name');
    await expect(name).toBeFocused();
    await expect(name).toHaveAccessibleDescription('Enter your name');
    await name.fill('Morgan');
    await expect(page.getByText('Enter your name')).toHaveCount(0);
    await expect(page.getByText('Check this to send the request')).toBeVisible();
    expect(sent.filter((s) => s.path === 'submit')).toHaveLength(0);
  });

  test('keeps the answers when a send fails, and sends the same request again', async ({ page }) => {
    let down = true;
    const sent = await hangarbook(page, { submit: () => (down ? { httpStatus: 500, error: 'Something went wrong. Try again.' } : { reference: 'QR-TEST0002' }) });
    await page.goto(PAGE);
    await choose(page);
    await fill(page);
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByRole('alert')).toContainText('Something went wrong');
    await expect(page.getByLabel('Your name')).toHaveValue('Morgan Ellery');
    down = false;
    await page.getByRole('button', { name: 'Send request' }).click();
    await expect(page.getByText('QR-TEST0002')).toBeVisible();
    const [first, second] = sent.filter((s) => s.path === 'submit').map((s) => s.body.requestKey);
    expect(second).toBe(first);
  });

  test('offers the phone when HangarBook cannot be reached', async ({ page }) => {
    await hangarbook(page, { status: 'offline' });
    await page.goto(PAGE);
    await expect(page.getByText('We could not reach OptiSky')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Try again' })).toBeVisible();
  });

  test('takes the practice key out of the address and says it is practice', async ({ page }) => {
    const sent = await hangarbook(page, { status: ({ practiceKey }) => ({ open: true, practice: Boolean(practiceKey), coverages: [{ id: 'a', label: 'Cover A' }] }) });
    await page.goto(`${PAGE}#practice=abc_DEF-123`);
    await expect(page.getByText('Use invented details')).toBeVisible();
    expect(new URL(page.url()).hash).toBe('');
    expect(sent[0].body.practiceKey).toBe('abc_DEF-123');
  });

  for (const width of [320, 393, 768, 1280]) {
    test(`no horizontal overflow at ${width}px, and nothing small to tap`, async ({ page }) => {
      await hangarbook(page);
      await page.setViewportSize({ width, height: 900 });
      await page.goto(PAGE);
      await choose(page);
      await expect(page.getByLabel('Your name')).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
      for (const el of await page.locator('.quote :is(input:not([type="radio"], [type="checkbox"], [name="website"]), select, button, .choice):visible').all()) {
        expect((await el.boundingBox()).height).toBeGreaterThanOrEqual(43.5);
      }
    });
  }

  test('the home page links to it only while requests are open', async ({ page }) => {
    let open = false;
    await hangarbook(page, { status: () => ({ open, coverages: [] }) });
    await page.goto('/');
    const link = page.locator('[data-quote-link]');
    const asked = page.waitForResponse(`${API}status`);
    await link.scrollIntoViewIfNeeded();
    await asked;
    await expect(link).toHaveText(/Request an insurance comparison/);
    open = true;
    await page.reload();
    await link.scrollIntoViewIfNeeded();
    await expect(link).toHaveAttribute('href', PAGE);
    await expect(link).toHaveText(/Request an insurance quote/);
  });
});
