import { test, expect } from './fixtures';

/**
 * Offers page, sale/sold-out badges and the availability filter.
 * Runs against whatever content the server has (it may be the real catalog), so
 * it asserts invariants – every listed offer shows its discount and struck price,
 * the offers page and the sale filter agree, sold-out products cannot be bagged –
 * rather than fixed counts.
 */

const count = async (page: import('@playwright/test').Page) => {
  await expect(page.getByTestId('result-count')).toHaveCount(1);
  return Number.parseInt((await page.getByTestId('result-count').innerText()).replace(/\D/g, '') || '0', 10);
};

test.describe('offers', () => {
  for (const { path, h1, menu, badge } of [
    { path: '/is/tilbod', h1: 'Tilboð', menu: 'Tilboð', badge: /^Tilboð −\d+%$|^Tilboð$/ },
    { path: '/en/offers', h1: 'Offers', menu: 'Offers', badge: /^Sale −\d+%$|^Sale$/ },
  ]) {
    test(`${path} lists exactly the active offers with discount and struck price`, async ({ page }) => {
      await page.goto(path);
      await expect(page.getByRole('heading', { level: 1 })).toHaveText(h1);
      const offers = page.getByTestId('offers');
      if (await offers.getByTestId('empty-state').count()) {
        await expect(offers.getByRole('link', { name: /allar vörur|all products/i })).toBeVisible();
        return;
      }
      const cards = offers.getByTestId('product-card');
      const n = await cards.count();
      expect(n).toBeGreaterThan(0);
      for (let i = 0; i < n; i++) {
        await expect(cards.nth(i).getByTestId('badge-sale')).toHaveText(badge);
        await expect(cards.nth(i).locator('s')).toHaveCount(1);
      }
      // The sale filter is redundant here and hidden.
      await expect(page.getByLabel(/^Á tilboði$|^On sale$/)).toHaveCount(0);
      // The menu's top-level "Offers" link is the current page.
      const nav = page.getByRole('banner').getByRole('navigation').first().locator(':scope > ul > li > a');
      await expect(nav.and(page.locator('[aria-current="page"]'))).toHaveText(menu);
    });
  }

  test('the offers page and the "on sale" filter agree', async ({ page }) => {
    await page.goto('/is/tilbod');
    const offers = (await page.getByTestId('offers').getByTestId('empty-state').count()) ? 0 : await count(page);
    await page.goto('/is/vorur?sale=1');
    if (offers === 0) await expect(page.getByTestId('empty-state')).toBeVisible();
    else expect(await count(page)).toBe(offers);
  });

  test('an offer product page shows the discount, struck price and an enabled bag button', async ({ page }) => {
    await page.goto('/is/tilbod');
    const first = page.getByTestId('offers').getByTestId('product-card').first();
    test.skip((await first.count()) === 0, 'no active offers in this content');
    await first.getByRole('link').first().click();
    // Scoped to the product itself: related-product cards below carry their own badges.
    const detail = page.getByTestId('product-detail');
    await expect(detail.getByTestId('badge-sale')).toHaveText(/^Tilboð( −\d+%)?$/);
    await expect(detail.getByTestId('price-sale').locator('s')).toHaveCount(1);
    const percent = (await detail.getByTestId('badge-sale').textContent())?.match(/(\d+)/)?.[1];
    if (percent) await expect(detail.getByTestId('discount')).toHaveText(`${percent}% afsláttur`);
    if ((await detail.getByTestId('badge-sold-out').count()) === 0) await expect(detail.getByTestId('add-to-bag')).toBeEnabled();
  });
});

test.describe('availability filter', () => {
  test('"Til á lager" hides sold-out products and "Uppseld" shows only them', async ({ page }) => {
    await page.goto('/is/vorur');
    const all = await count(page);
    const panel = page.getByRole('complementary');
    await panel.getByLabel('Uppseld').click(); // URL-driven radios: the state follows the URL, so click (not check).
    await expect(page).toHaveURL(/availability=out_of_stock/);
    const soldOutCount = page.getByTestId('empty-state').or(page.getByTestId('product-card').first());
    await expect(soldOutCount.first()).toBeVisible();
    const soldOutCards = page.getByTestId('product-card');
    const soldOut = await soldOutCards.count();
    for (let i = 0; i < soldOut; i++) await expect(soldOutCards.nth(i).getByTestId('badge-sold-out')).toHaveText('Uppseld');

    await panel.getByLabel('Til á lager').click();
    await expect(page).toHaveURL(/availability=in_stock/);
    const inStock = await count(page);
    await expect(page.getByTestId('badge-sold-out')).toHaveCount(0);
    expect(inStock).toBeLessThanOrEqual(all);

    await panel.getByLabel('Allar').click();
    await expect(page).not.toHaveURL(/availability=/);
    expect(await count(page)).toBe(all);
  });

  test('a sold-out product shows "Uppseld" and cannot be added to the bag', async ({ page }) => {
    await page.goto('/is/vorur?availability=out_of_stock');
    await expect(page.getByTestId('result-count')).toHaveCount(1);
    const card = page.getByTestId('product-card').first();
    test.skip((await card.count()) === 0, 'no sold-out product in this content');
    await card.getByRole('link').first().click();
    const detail = page.getByTestId('product-detail');
    await expect(detail.getByTestId('availability')).toHaveText('Uppseld');
    await expect(detail.getByTestId('badge-sold-out')).toHaveText('Uppseld');
    await expect(detail.getByTestId('add-to-bag')).toBeDisabled();
    await expect(detail.getByTestId('add-to-bag')).toHaveText('Uppseld');
  });
});
