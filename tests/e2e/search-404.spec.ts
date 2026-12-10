import { test, expect } from './fixtures';

test.describe('search and error pages', () => {
  test('search finds products without Icelandic accents', async ({ page }) => {
    await page.goto('/is/leit?term=blodruhals');
    await expect(page.getByTestId('search-result').first()).toContainText('Blöðruhálskirtilsörvari');
    await page.getByTestId('search-input').fill('zzzzqqq');
    await page.keyboard.press('Enter');
    await expect(page.getByText('Ekkert fannst')).toBeVisible();
  });

  test('unknown pages return a localized 404', async ({ page }) => {
    const res = await page.goto('/is/ekki-til/neitt');
    expect(res?.status()).toBe(404);
    await expect(page.getByTestId('not-found')).toContainText('Síðan fannst ekki');
    const res2 = await page.goto('/en/products/no-such-product');
    expect(res2?.status()).toBe(404);
    await expect(page.getByTestId('not-found')).toContainText('Page not found');
  });
});
