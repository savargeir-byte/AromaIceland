import { test, expect } from './fixtures';

const prices = async (page: import('@playwright/test').Page) =>
  (await page.getByTestId('product-card').locator('p.tabular-nums:not(:has(s)), p .text-accent-soft').allInnerTexts()).map((t) =>
    Number.parseInt(t.replace(/\D/g, ''), 10),
  );

test.describe('catalog', () => {
  test('lists the catalog with pagination', async ({ page }) => {
    await page.goto('/is/vorur');
    // The static fallback is swapped for the URL-aware listing on hydration; wait for one.
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('40 vörur');
    await expect(page.getByTestId('product-card')).toHaveCount(9);
    await page.getByTestId('pagination').getByRole('link', { name: 'Síða 2' }).click();
    await expect(page).toHaveURL(/page=2/);
    await expect(page.getByTestId('product-card')).toHaveCount(9);
  });

  test('filters by category and sorts by price', async ({ page, isMobile }) => {
    await page.goto('/is/vorur');
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    if (isMobile) {
      await page.getByTestId('open-filters').click();
      // Filters are URL-driven: the radio reflects the new state once the URL updates.
      await page.getByTestId('filters-dialog').getByLabel('Sleipiefni').click();
      await page.getByTestId('filters-dialog').getByRole('button', { name: /^Sýna niðurstöður \(\d+\)$/ }).click();
    } else {
      await page.getByRole('complementary').getByLabel('Sleipiefni').click();
    }
    await expect(page).toHaveURL(/category=sleipiefni/);
    if (!isMobile) await expect(page.getByRole('complementary').getByRole('radio', { name: 'Sleipiefni' })).toBeChecked();
    await expect(page.getByTestId('result-count')).toHaveText('14 vörur');
    await page.getByTestId('sort-select').selectOption('price-asc');
    await expect(page).toHaveURL(/sort=price-asc/);
    const p = await prices(page);
    expect(p.length).toBeGreaterThan(1);
    expect(p).toEqual([...p].sort((a, b) => a - b));
  });

  test('sale filter and empty state', async ({ page, isMobile }) => {
    test.skip(isMobile, 'filter panel covered above on mobile');
    // The sale filter lists exactly the 7 restored offers.
    await page.goto('/is/vorur?sale=1');
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('7 vörur');
    await page.goto('/is/vorur?min=900000');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await page.getByTestId('empty-state').getByRole('button', { name: 'Hreinsa síur' }).click();
    // The static fallback is swapped for the URL-aware listing on hydration; wait for one.
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('40 vörur');
  });

  for (const { path, h1, count, old } of [
    { path: '/is/flokkar/tilbod', h1: 'Tilboð', count: '7 vörur', old: '/is/poppers-pack' },
    { path: '/en/categories/tilbod', h1: 'Offers', count: '7 products', old: '/poppers-pack' },
  ]) {
    test(`restored offers category ${path}: offer prices and old URL`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      await expect(page.getByTestId('result-count')).toHaveCount(1);
      await expect(page.getByTestId('result-count')).toHaveText(count);
      // Every card shows the struck-through regular price next to the offer price.
      const cards = page.getByTestId('product-card');
      await expect(cards).toHaveCount(7);
      for (let i = 0; i < 7; i++) await expect(cards.nth(i).locator('s, del')).toHaveCount(1);
      // (The menu's "Offers" entry now opens the automatic offers page – see offers.spec.ts.)
      await page.goto(old);
      await expect(page).toHaveURL(new RegExp(`${path}$`));
    });
  }

  test('every published category lists its products; unpublished ones stay private', async ({ page }) => {
    // reports/catalog-reconciliation.json: 4 published collections; the 9 draft ones hold only
    // tier R/U records (BLOCKERS V13) and are reachable only in the authenticated draft preview.
    for (const slug of ['kynlifstaeki', 'sleipiefni', 'tilbod', 'fyrir-hana']) {
      await page.goto(`/is/flokkar/${slug}`);
      await expect(page.getByTestId('result-count')).toHaveCount(1);
      await expect(page.getByTestId('product-card').first(), slug).toBeVisible();
    }
    for (const slug of ['all-poppers', 'sex-boosters', 'best-seller']) {
      // HTTP check: navigating to several 404 pages in a row leaves late console 404s behind.
      expect((await page.request.get(`/is/flokkar/${slug}`)).status(), slug).toBe(404);
    }
  });

  test('category page is pre-filtered and invalid category 404s', async ({ page }) => {
    await page.goto('/en/categories/sleipiefni');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lubes');
    // The static fallback is swapped for the URL-aware listing on hydration; wait for one.
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('14 products');
    const res = await page.goto('/en/categories/does-not-exist');
    expect(res?.status()).toBe(404);
  });

  test('invalid query params fall back safely', async ({ page }) => {
    await page.goto('/is/vorur?sort=%3Cscript%3E&page=-1&category=..%2F..');
    // The static fallback is swapped for the URL-aware listing on hydration; wait for one.
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('40 vörur');
  });
});
