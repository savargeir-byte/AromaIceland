import AxeBuilder from '@axe-core/playwright';
import { test, expect } from './fixtures';

const PAGES = [
  '/is',
  '/en',
  '/is/vorur',
  '/is/flokkar/gjafir',
  '/is/vorur/keramikskal-katla',
  '/is/leit?q=kerti',
  '/is/innkaupapoki',
  '/is/skilmalar',
  '/is/algengar-spurningar',
  '/is/hafa-samband',
  '/is/ekki-til',
];

test.describe('accessibility (axe-core, WCAG 2.2 A/AA rules)', () => {
  for (const path of PAGES) {
    test(`no serious or critical violations: ${path}`, async ({ page }) => {
      await page.goto(path);
      const results = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
      const serious = results.violations.filter((v) => v.impact === 'serious' || v.impact === 'critical');
      expect(
        serious.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) → ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`),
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
