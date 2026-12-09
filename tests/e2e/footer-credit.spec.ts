import { test, expect } from './fixtures';

for (const locale of ['is', 'en'] as const) {
  test(`developer credit is in the footer (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}`);
    const credit = page.getByTestId('developer-credit');
    await expect(credit).toHaveText('Powered by Iceveflausnir.is');
    const link = credit.getByRole('link', { name: 'Iceveflausnir.is' });
    await expect(link).toHaveAttribute('href', 'https://iceveflausnir.is');
    await expect(link).toHaveAttribute('target', '_blank');
    await expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    // Small and unobtrusive: no larger than body copy.
    const size = await credit.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeLessThanOrEqual(13);
  });
}
