import { test, expect } from './fixtures';

const prices = async (page: import('@playwright/test').Page) =>
  (await page.getByTestId('product-card').locator('p.tabular-nums, p .text-accent-soft').allInnerTexts()).map((t) =>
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
    // No migrated product is on sale, so the sale filter shows the empty state.
    await page.goto('/is/vorur?sale=1');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await page.goto('/is/vorur?min=900000');
    await expect(page.getByTestId('empty-state')).toBeVisible();
    await page.getByTestId('empty-state').getByRole('button', { name: 'Hreinsa síur' }).click();
    // The static fallback is swapped for the URL-aware listing on hydration; wait for one.
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    await expect(page.getByTestId('result-count')).toHaveText('40 vörur');
  });

  test('category page is pre-filtered and invalid category 404s', async ({ page }) => {
    await page.goto('/en/categories/sleipiefni');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Lubes');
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
