import { test, expect } from './fixtures';

test.describe('shopping bag (local only, no checkout)', () => {
  test('add, change quantity, total, persist and remove', async ({ page }) => {
    await page.goto('/is/vorur/mr-rabbit');
    await page.getByRole('button', { name: 'Auka magn af Mr Rabbit' }).click();
    await page.getByTestId('add-to-bag').click();
    await expect(page.getByRole('status').filter({ hasText: 'var sett í innkaupapokann' })).toBeVisible();
    await expect(page.getByTestId('bag-count')).toHaveText('2');

    await page.goto('/is/innkaupapoki');
    await expect(page.getByTestId('bag-line')).toHaveCount(1);
    // 6.400 × 2
    await expect(page.getByTestId('bag-total')).toHaveText('12.800 kr.');
    await page.getByRole('button', { name: 'Auka magn af Mr Rabbit' }).click();
    await expect(page.getByTestId('bag-total')).toHaveText('19.200 kr.');

    await page.reload();
    await expect(page.getByTestId('bag-qty')).toHaveValue('3');
    await expect(page.getByRole('button', { name: 'Pöntun ekki virk' })).toBeDisabled();

    await page.getByRole('button', { name: 'Fjarlægja Mr Rabbit' }).click();
    await expect(page.getByTestId('bag-empty')).toBeVisible();
  });

  test('ignores tampered storage', async ({ page }) => {
    await page.goto('/en/bag');
    await page.evaluate(() => localStorage.setItem('aroma-bag', '[{"slug":"<img src=x>","qty":5},{"slug":"unknown-product","qty":1}]'));
    await page.reload();
    await expect(page.getByTestId('bag-empty')).toBeVisible();
  });
});
