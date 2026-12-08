import { test, expect } from './fixtures';

test.describe('homepage', () => {
  test('Icelandic homepage renders hero and sections without the demo banner', async ({ page }) => {
    const res = await page.goto('/is');
    expect(res?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'is');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Velkomin til Aroma Iceland');
    await expect(page.getByText('Þróunarútgáfa')).toHaveCount(0);
    for (const s of ['home-discover', 'home-featured', 'home-about', 'home-service', 'home-delivery', 'home-faq', 'home-contact']) {
      await expect(page.locator(`[data-section="${s}"]`)).toBeVisible();
    }
    await expect(page.getByTestId('product-card').first()).toBeVisible();
    // Only the verified public contact text from the old site is shown.
    await expect(page.locator('[data-section="home-contact"]')).toContainText('Takk fyrir áhugann á Aroma Iceland');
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
