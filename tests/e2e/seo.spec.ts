import { test, expect } from './fixtures';

test.describe('technical SEO', () => {
  test('canonical, hreflang, Open Graph and description', async ({ page }) => {
    await page.goto('/en/products/drywell-flexible-bending-vibrator');
    const head = page.locator('head');
    await expect(head.locator('link[rel="canonical"]')).toHaveAttribute('href', /\/en\/products\/drywell-flexible-bending-vibrator$/);
    await expect(head.locator('link[rel="alternate"][hreflang="is"]')).toHaveAttribute('href', /\/is\/vorur\/drywell-flexible-bending-vibrator$/);
    await expect(head.locator('link[rel="alternate"][hreflang="x-default"]')).toHaveAttribute('href', /\/is\/vorur\/drywell-flexible-bending-vibrator$/);
    await expect(head.locator('meta[property="og:locale"]')).toHaveAttribute('content', 'en_GB');
    await expect(head.locator('meta[name="description"]')).toHaveAttribute('content', /.+/);
    const ogImage = head.locator('meta[property="og:image"]').first();
    await expect(ogImage).toHaveAttribute('content', /\/og\/default-en\.png$/);
    const card = await page.request.get(new URL((await ogImage.getAttribute('content'))!).pathname);
    expect(card.status()).toBe(200);
    expect(card.headers()['content-type']).toBe('image/png');
    await expect(page).toHaveTitle('Drywell Flexible Bending Vibrator · Aroma Iceland');
  });

  test('non-production builds are noindex everywhere', async ({ page, request }) => {
    await page.goto('/is');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
    const res = await request.get('/is');
    expect(res.headers()['x-robots-tag']).toContain('noindex');
    const robots = await (await request.get('/robots.txt')).text();
    expect(robots).toMatch(/Disallow: \//);
  });

  test('breadcrumb structured data and one h1 per page', async ({ page }) => {
    await page.goto('/is/vorur/prostate-stimulator');
    const ld = await page.locator('script[type="application/ld+json"]').allTextContents();
    const crumbs = ld.map((s) => JSON.parse(s)).find((d) => d['@type'] === 'BreadcrumbList');
    expect(crumbs.itemListElement).toHaveLength(4);
    expect(ld.some((s) => s.includes('"@type":"Product"'))).toBe(true);
    await expect(page.locator('h1')).toHaveCount(1);
  });

  test('sitemap lists localized URLs with alternates and excludes drafts', async ({ request }) => {
    const xml = await (await request.get('/sitemap.xml')).text();
    expect(xml).toContain('/is/vorur/prostate-stimulator');
    expect(xml).toContain('hreflang="en"');
    expect(xml).toContain('/en/products/prostate-stimulator');
    expect(xml).not.toContain('/is/skilmalar'); // draft legal page
    expect(xml).not.toContain('/leit'); // search
  });

  test('draft legal pages are clearly marked and noindex', async ({ page }) => {
    await page.goto('/is/skilmalar');
    await expect(page.getByTestId('draft-notice')).toContainText('Uppkast – ekki í gildi');
    await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', /noindex/);
  });
});
