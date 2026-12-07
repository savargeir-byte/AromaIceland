import { test, expect } from './fixtures';

test.describe('product detail and demonstration bag', () => {
  test('product page shows demo notice, gallery, details and related products', async ({ page }) => {
    await page.goto('/is/vorur/keramikvasi-hekla');
    await expect(page.getByTestId('demo-notice')).toBeVisible();
    await expect(page.getByTestId('availability')).toHaveText('Til á lager');
    const thumbs = page.getByRole('button', { name: /Sýna mynd \d af 3/ });
    await expect(thumbs).toHaveCount(3);
    await thumbs.nth(1).click();
    await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('heading', { name: 'Tengdar vörur' })).toBeVisible();
  });

  test('sold-out products cannot be added', async ({ page }) => {
    await page.goto('/en/products/luktin-ljosbrot');
    await expect(page.getByTestId('add-to-bag')).toBeDisabled();
  });
});
