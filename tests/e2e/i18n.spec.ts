import { test, expect } from './fixtures';

test.describe('localization', () => {
  test('language switch preserves the current product page', async ({ page }) => {
    await page.goto('/is/vorur/drywell-flexible-bending-vibrator');
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Drywell sveigjanlegur titrari');
    await page.getByRole('group', { name: 'Skipta um tungumál' }).first().getByRole('link', { name: 'English' }).click();
    await expect(page).toHaveURL(/\/en\/products\/drywell-flexible-bending-vibrator$/);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Drywell Flexible Bending Vibrator');
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });

  test('localized static paths map between languages', async ({ page }) => {
    await page.goto('/en/terms');
    await page.getByRole('group', { name: 'Change language' }).first().getByRole('link', { name: 'Íslenska' }).click();
    await expect(page).toHaveURL(/\/is\/skilmalar$/);
  });

  test('ISK prices are formatted per locale', async ({ page }) => {
    await page.goto('/is/vorur/private-sex-machine-with-dildo');
    await expect(page.locator('main')).toContainText('17.900 kr.');
    await page.goto('/en/products/private-sex-machine-with-dildo');
    await expect(page.locator('main')).toContainText('ISK 17,900');
  });

  test('no English UI strings leak into Icelandic pages', async ({ page }) => {
    for (const path of ['/is', '/is/vorur', '/is/innkaupapoki', '/is/leit?term=titrari']) {
      await page.goto(path);
      const text = await page.locator('body').innerText();
      for (const word of ['Add to bag', 'Shopping bag', 'Search', 'Sort', 'Filters', 'Home', 'Demo']) {
        expect(text, `${path} contains "${word}"`).not.toContain(word);
      }
    }
  });
});
