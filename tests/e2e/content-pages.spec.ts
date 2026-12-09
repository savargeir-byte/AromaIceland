import { test, expect } from './fixtures';

/**
 * Visual content pages (Studio: Síður → Myndir og hlutar):
 *  - original lifestyle photograph in the page header,
 *  - delivery options as cards with the fees copied from the old site,
 *  - the converted GIF plays only when motion is allowed (poster otherwise),
 *  - category pages carry their own photograph and a link band to delivery.
 */

const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

test.describe('content page imagery', () => {
  test('delivery page: photo header, six option cards with the old-site fees and the owner note', async ({ page }) => {
    await page.goto('/is/afhending');
    const hero = page.getByTestId('page-hero-image').locator('img');
    await expect.poll(() => hero.evaluate(loaded), { timeout: 15_000 }).toBe(true);
    // The photograph sits beside the HTML headline, not baked into it.
    await expect(page.getByRole('heading', { level: 1 })).toHaveText('Afhending');

    const cards = page.locator('[data-page-section="infoCards"] [data-card]');
    await expect(cards).toHaveCount(6);
    const text = await page.locator('[data-page-section="infoCards"]').innerText();
    for (const fee of ['2.500 kr.', '4.000 kr.', 'Frítt', '+1.590 kr.']) expect(text).toContain(fee);
    expect(text).toMatch(/bíða staðfestingar eiganda/);
    // Every card has a heading (screen-reader navigable).
    await expect(page.locator('[data-page-section="infoCards"] h3')).toHaveCount(6);
  });

  test('handoff animation: video attaches when in view; poster stays the accessible image', async ({ page }) => {
    await page.goto('/is/afhending');
    const section = page.locator('[data-page-section="animatedMedia"]');
    await section.scrollIntoViewIfNeeded();
    const video = section.locator('video');
    await expect(video).toHaveAttribute('data-active');
    await expect(video).toHaveAttribute('src', /delivery-handoff\.mp4$/);
    await expect(video).toHaveAttribute('aria-hidden', 'true');
    const poster = section.locator('img').first();
    expect((await poster.getAttribute('alt'))?.length).toBeGreaterThan(5);
  });

  test('reduced motion: no video is fetched, the poster is shown and nothing animates', async ({ page }) => {
    const videos: string[] = [];
    page.on('request', (r) => r.url().endsWith('.mp4') && videos.push(r.url()));
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/is/afhending');
    const section = page.locator('[data-page-section="animatedMedia"]');
    await section.scrollIntoViewIfNeeded();
    await page.waitForTimeout(500);
    await expect(section.locator('video')).not.toHaveAttribute('src', /.+/);
    await expect(section.locator('video')).toBeHidden();
    await expect.poll(() => section.locator('img').first().evaluate(loaded), { timeout: 15_000 }).toBe(true);
    expect(videos).toEqual([]);
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(running).toBe(0);
  });

  test('about and contact pages carry a photograph header (lodge, office retreat)', async ({ page }) => {
    for (const [path, file] of [
      ['/is/um-okkur', /media(%2F|\/)editorial(%2F|\/)lifestyle-lodge/],
      ['/is/hafa-samband', /media(%2F|\/)original/],
    ] as const) {
      await page.goto(path);
      const img = page.getByTestId('page-hero-image').locator('img');
      await expect.poll(() => img.evaluate(loaded), { message: path, timeout: 15_000 }).toBe(true);
      expect(await img.evaluate((el: HTMLImageElement) => el.currentSrc)).toMatch(file);
    }
  });

  test('category page: header photograph and a delivery band linking to the delivery page', async ({ page }) => {
    await page.goto('/is/flokkar/kynlifstaeki');
    const img = page.getByTestId('page-hero-image').locator('img');
    await expect.poll(() => img.evaluate(loaded), { timeout: 15_000 }).toBe(true);
    const band = page.locator('[data-page-section="imageBand"]');
    await band.scrollIntoViewIfNeeded();
    await expect(band.getByRole('heading', { level: 2 })).toHaveText('Afhending');
    await expect(band.getByRole('link')).toHaveAttribute('href', '/is/afhending');
  });

  test('legal pages stay text-only drafts (no photograph header)', async ({ page }) => {
    await page.goto('/is/skilmalar');
    await expect(page.getByTestId('page-hero-image')).toHaveCount(0);
    await expect(page.locator('[data-page-section]')).toHaveCount(0);
  });
});
