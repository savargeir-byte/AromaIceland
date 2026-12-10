import { test, expect } from './fixtures';
import type { Page } from '@playwright/test';

/**
 * M10.4: Consent Mode v2 Basic. Runs on the dev server (port 3419) started with
 * NEXT_PUBLIC_GA4_ID=G-E2ETEST01 (playwright.config.ts). Google hosts are stubbed so the tests never
 * touch the network, but every request to them is recorded: before consent and after reject there
 * must be none.
 */
test.setTimeout(120_000); // first hit on the dev server compiles the page

const GOOGLE = /googletagmanager\.com|google-analytics\.com|analytics\.google\.com/;

async function track(page: Page) {
  const hits: string[] = [];
  page.on('request', (r) => {
    if (GOOGLE.test(r.url())) hits.push(r.url());
  });
  await page.route(GOOGLE, (route) => route.fulfill({ status: 200, contentType: 'application/javascript', body: '/* stub */' }));
  return hits;
}

for (const locale of ['is', 'en'] as const) {
  const accept = locale === 'is' ? 'Samþykkja' : 'Accept';
  const reject = locale === 'is' ? 'Hafna' : 'Reject';

  test(`no Google request before consent, and none after reject (${locale})`, async ({ page }) => {
    const hits = await track(page);
    await page.goto(`/${locale}`);
    const banner = page.getByTestId('consent-banner');
    await expect(banner).toBeVisible();
    await page.waitForTimeout(1500);
    expect(await page.evaluate(() => typeof (window as unknown as { gtag?: unknown }).gtag)).toBe('undefined');
    expect(hits, 'before consent').toEqual([]);

    await banner.getByRole('button', { name: reject }).click();
    await expect(banner).toBeHidden();
    await page.goto(`/${locale}/products`);
    await page.waitForTimeout(1500);
    await expect(page.getByTestId('consent-banner')).toBeHidden();
    expect(hits, 'after reject').toEqual([]);
    expect(await page.evaluate(() => document.cookie)).not.toMatch(/_ga/);
  });

  test(`accept loads the Google tag with a consent update, and is remembered (${locale})`, async ({ page }) => {
    const hits = await track(page);
    await page.goto(`/${locale}`);
    await page.getByTestId('consent-banner').getByRole('button', { name: accept }).click();
    await expect.poll(() => hits.some((u) => u.includes('googletagmanager.com/gtag/js?id=G-E2ETEST01'))).toBe(true);
    const layer = await page.evaluate(() =>
      ((window as unknown as { dataLayer: ArrayLike<unknown>[] }).dataLayer ?? []).map((e) => Array.from(e)),
    );
    expect(layer).toContainEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]);
    expect(layer).toContainEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    // No order, form or personal data is ever put on the data layer.
    expect(JSON.stringify(layer)).not.toMatch(/email|phone|address|order/i);
    await page.reload();
    await expect(page.getByTestId('consent-banner')).toBeHidden();
  });

  test(`consent can be changed later from the footer (${locale})`, async ({ page }) => {
    await track(page);
    await page.goto(`/${locale}/cookies`);
    await page.getByTestId('consent-banner').getByRole('button', { name: reject }).click();
    await expect(page.getByTestId('consent-banner')).toBeHidden();
    await page.getByTestId('consent-settings').first().click();
    await expect(page.getByTestId('consent-banner')).toBeVisible();
  });
}

test('accept and reject are equally prominent', async ({ page }) => {
  await track(page);
  await page.goto('/en');
  const a = (await page.getByTestId('consent-accept').boundingBox())!;
  const r = (await page.getByTestId('consent-reject').boundingBox())!;
  expect(Math.abs(a.width - r.width)).toBeLessThanOrEqual(2);
  expect(a.height).toBe(r.height);
  const cls = async (id: string) => page.getByTestId(id).getAttribute('class');
  expect(await cls('consent-accept')).toBe(await cls('consent-reject'));
});

test('the banner does not cover the floating WhatsApp button', async ({ page }) => {
  await track(page);
  await page.goto('/en');
  const banner = (await page.getByTestId('consent-banner').boundingBox())!;
  const fab = (await page.getByTestId('whatsapp-fab').boundingBox())!;
  expect(fab.y + fab.height).toBeLessThanOrEqual(banner.y + 1);
});

test('cookies and privacy pages carry the draft text and the placeholders', async ({ page }) => {
  await page.goto('/en/privacy');
  await expect(page.getByRole('heading', { name: 'Data controller' })).toBeVisible();
  await expect(page.getByText('[Company name]')).toBeVisible();
  await page.goto('/is/cookies');
  await expect(page.getByRole('heading', { name: 'Greining (aðeins með samþykki)' })).toBeVisible();
});
