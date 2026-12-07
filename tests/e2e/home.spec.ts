import { test, expect } from './fixtures';

test.describe('homepage', () => {
  test('Icelandic homepage renders hero, demo notice and sections', async ({ page }) => {
    const res = await page.goto('/is');
    expect(res?.status()).toBe(200);
    await expect(page.locator('html')).toHaveAttribute('lang', 'is');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Velkomin til Aroma Iceland');
    await expect(page.getByRole('note').first()).toContainText('Þróunarútgáfa');
    for (const s of ['home-categories', 'home-featured', 'home-new', 'home-about', 'home-faq', 'home-contact']) {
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
