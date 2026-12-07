import { test, expect } from './fixtures';

test.describe('product detail', () => {
  test('product page shows gallery, details and related products', async ({ page }) => {
    await page.goto('/is/vorur/drywell-flexible-bending-vibrator');
    await expect(page.getByTestId('demo-notice')).toHaveCount(0);
    await expect(page.getByTestId('availability')).toHaveText('Til á lager');
    const thumbs = page.getByRole('button', { name: /Sýna mynd \d af 4/ });
    await expect(thumbs).toHaveCount(4);
    await thumbs.nth(1).click();
    await expect(thumbs.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.getByRole('heading', { name: 'Tengdar vörur' })).toBeVisible();
  });

  test('in-stock products can be added', async ({ page }) => {
    await page.goto('/en/products/prostate-stimulator');
    await expect(page.getByTestId('add-to-bag')).toBeEnabled();
  });
});
