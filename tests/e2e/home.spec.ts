import { test, expect } from './fixtures';

test.describe('homepage', () => {
  test('Icelandic homepage renders hero and sections without the demo banner', async ({ page }) => {
    const res = await page.goto('/is');
    expect(res?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'is');
    // The hero rotates scenes and makes inactive ones inert, so read the h1 from the DOM.
    await expect(page.locator('h1')).toHaveText('Velkomin til Aroma Iceland');
    await expect(page.getByText('Þróunarútgáfa')).toHaveCount(0);
    await expect(page.getByTestId('product-card').first()).toBeVisible();
  });

  test('product-first order: categories, offers, best sellers, new arrivals, then delivery and service', async ({ page }) => {
    await page.goto('/is');
    const order = ['home-discover', 'home-offers', 'home-featured', 'home-new', 'home-delivery', 'home-service'];
    for (const s of order) await expect(page.locator(`[data-section="${s}"]`)).toBeVisible();
    const rendered = await page.locator('#main [data-section]').evaluateAll((els) => els.map((e) => e.getAttribute('data-section')));
    expect(rendered.filter((s) => order.includes(s ?? ''))).toEqual(order);
    // No full-width lifestyle banner between the categories and the products.
    expect(rendered).not.toContain('home-aurora');
    for (const s of ['home-featured', 'home-new']) {
      await expect(page.locator(`[data-section="${s}"]`).getByTestId('product-card').first()).toBeVisible();
    }
    await expect(page.locator('[data-section="home-featured"]')).toContainText('Mest seldu vörurnar');
    await expect(page.locator('[data-section="home-new"]')).toContainText('Nýjar vörur');
  });

  test('English homepage is translated', async ({ page }) => {
    await page.goto('/en');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Welcome to Aroma Iceland');
    await expect(page.locator('#main').getByRole('link', { name: 'Shop', exact: true })).toBeVisible();
  });

  test('root redirects to Icelandic (default locale)', async ({ page }) => {
    await page.goto('/');
    await expect(page).toHaveURL(/\/is$/);
  });
});
