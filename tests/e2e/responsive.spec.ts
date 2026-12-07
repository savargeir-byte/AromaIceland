import { test, expect } from './fixtures';

const WIDTHS = [375, 390, 768, 1024, 1440, 1920];
const PAGES = ['/is', '/en/products', '/is/vorur/gjafaaskja-nordurljos', '/is/flokkar/kerti', '/is/innkaupapoki', '/is/skilmalar', '/is/hafa-samband'];

test.describe('responsive layout', () => {
  test.skip(({ isMobile }) => isMobile, 'viewport widths are set explicitly');
  for (const width of WIDTHS) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/is/vorur/hordukur-lin');
      await page.evaluate(() =>
        localStorage.setItem('aroma-bag', JSON.stringify([{ slug: 'hordukur-lin', qty: 12 }, { slug: 'ullarteppi-heidi', qty: 1 }])),
      );
      for (const path of PAGES) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
