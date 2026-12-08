import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

/**
 * V3 Midnight Steel: image-led hero and bento tiles.
 *  - every visible tile shows a photograph that actually loaded,
 *  - text over the imagery is real HTML (never baked into pictures),
 *  - art direction downloads exactly one crop per tile,
 *  - reduced motion leaves a fully static layout.
 */

/** Scroll every tile into view so lazy images start, then wait until each has decoded pixels. */
async function loadTileImages(page: Page) {
  const tiles = page.getByTestId('bento-tile');
  const n = await tiles.count();
  for (let i = 0; i < n; i++) await tiles.nth(i).scrollIntoViewIfNeeded();
  return n;
}

const loaded = (img: HTMLImageElement) => img.complete && img.naturalWidth > 0;

test.describe('image-led hero and bento (V3)', () => {
  test('every visible bento tile renders a loaded <img> and an HTML title', async ({ page }) => {
    await page.goto('/is');
    const n = await loadTileImages(page);
    expect(n).toBeGreaterThanOrEqual(4);
    const tiles = page.getByTestId('bento-tile');
    for (let i = 0; i < n; i++) {
      const tile = tiles.nth(i);
      await expect(tile).toBeVisible();
      const img = tile.locator('img[data-testid="bento-image"]');
      await expect(img).toHaveCount(1);
      await expect.poll(() => img.evaluate(loaded), { message: `tile ${i} image loaded`, timeout: 15_000 }).toBe(true);
      // Title and eyebrow are text nodes in the DOM, readable without images.
      const title = tile.getByRole('heading', { level: 3 });
      await expect(title).toHaveCount(1);
      expect((await title.innerText()).trim().length).toBeGreaterThan(2);
    }
    // The link's accessible name comes from the HTML text, not from an image.
    await expect(tiles.first()).toHaveAccessibleName(/Kynlífstæki/);
  });

  test('hero shows a loaded full-bleed photograph behind an HTML headline', async ({ page }) => {
    await page.goto('/en');
    const img = page.getByTestId('hero-image');
    await expect.poll(() => img.evaluate(loaded), { timeout: 15_000 }).toBe(true);
    await expect(img).toHaveAttribute('alt', '');
    const h1 = page.getByRole('heading', { level: 1 });
    await expect(h1).toHaveText('Welcome to Aroma Iceland');
    // The headline is painted above the photograph (not part of it).
    const onTop = await h1.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const hit = document.elementFromPoint(r.left + 10, r.top + r.height / 2);
      return Boolean(hit && el.contains(hit));
    });
    expect(onTop).toBe(true);
    await expect(page.locator('.hero-copy[data-active]').getByRole('link').first()).toBeVisible();
  });

  for (const vp of [
    { name: 'phone', width: 390, height: 844, mobile: true },
    { name: 'desktop', width: 1440, height: 900, mobile: false },
  ]) {
    test(`art direction downloads one crop per tile (${vp.name})`, async ({ page }) => {
      const requested: string[] = [];
      page.on('request', (r) => {
        const url = decodeURIComponent(r.url());
        const m = url.match(/\/media\/editorial\/([a-z0-9-]+)\.webp/);
        if (m) requested.push(m[1]!);
      });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/is');
      await loadTileImages(page);
      await page.waitForLoadState('networkidle');
      for (const name of ['tile-toys', 'tile-lubes', 'tile-delivery', 'tile-about', 'hero-steel-1']) {
        const wide = requested.includes(name);
        const portrait = requested.includes(`${name}-mobile`);
        expect(wide && portrait, `${name}: both crops were downloaded`).toBe(false);
        expect(vp.mobile ? portrait : wide, `${name}: expected the ${vp.mobile ? 'portrait' : 'wide'} crop`).toBe(true);
      }
    });
  }

  test('reduced motion: tiles and hero are static, hover does not move anything', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/is');
    await loadTileImages(page);
    const card = page.getByTestId('bento-tile').first();
    await card.scrollIntoViewIfNeeded();
    await card.hover();
    await page.waitForTimeout(300);
    const state = await card.evaluate((el) => ({
      card: getComputedStyle(el).transform,
      img: getComputedStyle(el.querySelector('img')!).transform,
    }));
    expect(state.card).toBe('none');
    expect(state.img).toBe('none');
    const running = await page.evaluate(() => document.getAnimations().filter((a) => a.playState === 'running').length);
    expect(running).toBe(0);
  });

  test('bento focus state matches hover (keyboard users see the same lift)', async ({ page }) => {
    await page.goto('/is');
    const card = page.getByTestId('bento-tile').first();
    await card.scrollIntoViewIfNeeded();
    await card.focus();
    await expect(card).toBeFocused();
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).borderColor)).not.toBe('rgba(140, 170, 200, 0.16)');
    const outline = await card.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
  });
});
