import { expect, test } from '@playwright/test';

/**
 * Acceptance tests on the NEUTRAL FIXTURE CATALOG (src/lib/content/e2e-fixtures.ts),
 * served only by the "fixtures" project's local dev server (E2E_FIXTURES=1, port 3419).
 * Covers the states the real catalog does not have, so nothing here is skipped and no
 * customer content is changed: sold out, active / scheduled / ended sales, category
 * assignments (subcategory → parent, primary category), hidden and archived categories.
 */

test.describe.configure({ timeout: 90_000 }); // dev server compiles each route on first visit

test('sold-out product shows "Uppseld" and cannot be added to the bag', async ({ page }) => {
  await page.goto('/is/vorur/prof-uppseld');
  const detail = page.getByTestId('product-detail');
  await expect(detail.getByTestId('availability')).toHaveText('Uppseld');
  await expect(detail.getByTestId('badge-sold-out')).toHaveText('Uppseld');
  await expect(detail.getByTestId('add-to-bag')).toBeDisabled();
});

test('the sold-out filter lists the sold-out fixture', async ({ page }) => {
  await page.goto('/is/vorur?availability=out_of_stock');
  const card = page.getByTestId('product-card').filter({ hasText: 'Prófunarvara uppseld' });
  await expect(card).toHaveCount(1);
  await expect(card.getByTestId('badge-sold-out')).toHaveText('Uppseld');
});

test('active sale: discount, struck price and an enabled bag button', async ({ page }) => {
  await page.goto('/is/vorur/prof-tilbod-virkt');
  const detail = page.getByTestId('product-detail');
  await expect(detail.getByTestId('badge-sale')).toHaveText(/^Tilboð( −25%)?$/);
  await expect(detail.getByTestId('price-sale').locator('s')).toHaveCount(1);
  await expect(detail.getByTestId('discount')).toHaveText('25% afsláttur');
  await expect(detail.getByTestId('add-to-bag')).toBeEnabled();
});

test('scheduled and ended sales show the regular price', async ({ page }) => {
  for (const slug of ['prof-tilbod-timasett', 'prof-tilbod-lokid']) {
    await page.goto(`/is/vorur/${slug}`);
    const detail = page.getByTestId('product-detail');
    await expect(detail).toBeVisible();
    await expect(detail.getByTestId('badge-sale')).toHaveCount(0);
    await expect(detail.getByTestId('price-sale')).toHaveCount(0);
  }
});

test('the offers page lists only the active sale', async ({ page }) => {
  await page.goto('/is/tilbod');
  const offers = page.getByTestId('offers');
  await expect(offers.getByTestId('product-card').filter({ hasText: 'Prófunarvara á virku tilboði' })).toHaveCount(1);
  await expect(offers.getByTestId('product-card').filter({ hasText: 'tímasett tilboð' })).toHaveCount(0);
  await expect(offers.getByTestId('product-card').filter({ hasText: 'lokið tilboð' })).toHaveCount(0);
});

test('a subcategory product is listed under its parent category too', async ({ page }) => {
  await page.goto('/is/flokkar/prof-yfirflokkur');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Prófunarvara í undirflokki' })).toHaveCount(1);
  await page.goto('/is/flokkar/prof-undirflokkur');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Prófunarvara í undirflokki' })).toHaveCount(1);
  await expect(page.getByTestId('product-card').filter({ hasText: 'Prófunarvara uppseld' })).toHaveCount(0);
});

test('hidden category: page resolves, but it is not in the menu', async ({ page }) => {
  await page.goto('/is/flokkar/prof-falinn');
  await expect(page.getByTestId('product-card').filter({ hasText: 'Prófunarvara í földum flokki' })).toHaveCount(1);
  // The language switcher links to the current page, so check the opened "Flokkar" menu itself.
  const trigger = page.getByRole('navigation', { name: 'Aðalvalmynd' }).getByRole('button', { name: 'Flokkar' });
  await trigger.focus();
  await page.keyboard.press('Enter');
  await expect(trigger).toHaveAttribute('aria-expanded', 'true');
  const menu = page.getByRole('list', { name: 'Undirvalmynd: Flokkar' });
  await expect(menu.getByRole('link', { name: 'Prófun: yfirflokkur' })).toBeVisible();
  await expect(menu.locator('a[href="/is/flokkar/prof-falinn"]')).toHaveCount(0);
});

test('archived category: no page, and its product is still reachable directly', async ({ page }) => {
  const res = await page.goto('/is/flokkar/prof-geymdur');
  expect(res?.status()).toBe(404);
  await page.goto('/is/vorur/prof-geymdur-flokkur');
  await expect(page.getByTestId('product-detail')).toBeVisible();
});

test('fixture pages are never indexable', async ({ page }) => {
  await page.goto('/is/vorur/prof-uppseld');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
});
