import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

const PAGES = [
  '/is',
  '/en',
  '/is/vorur',
  '/is/flokkar/kynlifstaeki',
  '/is/vorur/prostate-stimulator',
  '/is/leit?term=titrari',
  '/is/innkaupapoki',
  '/is/skilmalar',
  '/is/algengar-spurningar',
  '/is/hafa-samband',
  '/is/ekki-til',
];

test.describe('accessibility (axe-core, WCAG 2.2 A/AA rules + best practices)', () => {
  for (const path of PAGES) {
    test(`no axe violations of any impact: ${path}`, async ({ page }) => {
      // networkidle on a cold server includes the first image optimisation of every hero photo.
      test.setTimeout(90_000);
      await page.goto(path, { waitUntil: 'networkidle' });
      // Catalog pages swap their static listing for the URL-aware one on hydration.
      if (/\/(vorur|flokkar)(\/[a-z0-9-]+)?$/.test(path) && !path.includes('/vorur/')) {
        await expect(page.getByTestId('result-count')).toHaveCount(1);
      }
      const results = await new AxeBuilder({ page })
        .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'])
        .analyze();
      expect(
        results.violations.map(
          (v) => `${v.impact}: ${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`,
        ),
      ).toEqual([]);
    });
  }

  test('mobile menu dialog is accessible when open', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/is');
    await page.getByTestId('mobile-menu-button').click();
    const results = await new AxeBuilder({ page }).include('[data-testid="mobile-menu"]').withTags(['wcag2a', 'wcag2aa']).analyze();
    expect(results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical')).toEqual([]);
  });
});
