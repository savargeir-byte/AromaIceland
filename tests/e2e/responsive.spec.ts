import { test, expect } from './fixtures';

const WIDTHS = [360, 375, 390, 430, 768, 1024, 1440, 1920];
const PAGES = ['/is', '/en', '/en/products', '/is/um-okkur', '/is/afhending', '/is/ekki-til', '/is/vorur/strap-on-dildo-med-titring-og-strap-on', '/is/flokkar/sleipiefni', '/is/innkaupapoki', '/is/skilmalar', '/is/hafa-samband'];

test.describe('responsive layout', () => {
  test.skip(({ isMobile }) => isMobile, 'viewport widths are set explicitly');
  for (const width of WIDTHS) {
    test(`no horizontal overflow at ${width}px`, async ({ page }) => {
      test.setTimeout(120_000); // 12 full page loads per width
      await page.setViewportSize({ width, height: 900 });
      await page.goto('/is/vorur/mr-rabbit');
      await page.evaluate(() =>
        localStorage.setItem('aroma-bag', JSON.stringify([{ slug: 'mr-rabbit', qty: 12 }, { slug: 'fuck-fist-powder-lubricant-285gr-23l-af-lube', qty: 1 }])),
      );
      for (const path of PAGES) {
        await page.goto(path);
        const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
        expect(overflow, `${path} overflows by ${overflow}px at ${width}px`).toBeLessThanOrEqual(0);
      }
    });
  }
});
