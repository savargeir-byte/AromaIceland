import type { Page } from '@playwright/test';
import { test, expect } from './fixtures';

/**
 * V3 Midnight Steel: image-led hero and bento tiles.
 *  - every visible tile shows a photograph that actually loaded,
 *  - text over the imagery is real HTML (never baked into pictures),
 *  - the hero photograph downloads at exactly one size,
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
    test.setTimeout(90_000); // waits for every tile photo; the first visit after a build optimises them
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
    test.setTimeout(60_000);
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

  // A hero or tile photograph: bundled (name) or published in Sanity (asset id = SHA-1 of the file).
  const PHOTO = /\/media\/(?:original|editorial)\/([a-z0-9-]+)\.webp|cdn\.sanity\.io\/images\/iwtlvc0i\/production\/([0-9a-f]{40})-\d+x\d+\.\w+/;
  const widthOf = (s: string) => s.match(/[?&]w=(\d+)|\/_img\/(\d+)\//)?.slice(1).find(Boolean);
  for (const vp of [
    { name: 'phone', width: 390, height: 844 },
    { name: 'desktop', width: 1440, height: 900 },
  ]) {
    test(`hero and tile photographs download once, at one size (${vp.name})`, async ({ page }) => {
      const requested: { name: string; w: string }[] = [];
      page.on('request', (r) => {
        const url = decodeURIComponent(r.url());
        // Width from the Next optimiser (&w=N), the Cloudflare loader's local variants (/_img/N/…)
        // or Sanity's image CDN (?w=N, Cloudflare loader).
        const m = url.match(PHOTO);
        if (m) requested.push({ name: (m[1] ?? m[2])!, w: widthOf(url) ?? 'orig' });
      });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/is');
      // The first hero scene is a photograph, bundled or published in Sanity (owner-approved hero imagery or an original).
      await expect.poll(() => page.getByTestId('hero-image').evaluate(loaded), { timeout: 15_000 }).toBe(true);
      const heroSrc = decodeURIComponent(await page.getByTestId('hero-image').evaluate((img: HTMLImageElement) => img.currentSrc));
      const heroMatch = heroSrc.match(PHOTO);
      const heroName = heroMatch?.[1] ?? heroMatch?.[2];
      expect(heroName).toBeTruthy();
      await loadTileImages(page);
      await page.waitForLoadState('networkidle');
      const tiles = page.getByTestId('bento-image');
      const tileSrcs: string[] = [];
      for (let i = 0; i < (await tiles.count()); i++) {
        await expect.poll(() => tiles.nth(i).evaluate(loaded), { timeout: 15_000 }).toBe(true);
        const src = await tiles.nth(i).evaluate((img: HTMLImageElement) => img.currentSrc);
        // A tile shows a bundled image (owner-approved bento scene or original photograph) or an image the owner uploaded in
        // Sanity (this project's CDN), resized by the Next optimizer (Vercel, next start) or, on Cloudflare, by the
        // pre-built /_img variants and Sanity's image CDN (src/lib/image-loader.ts).
        expect(src).toMatch(/media(%2F|\/)(original|bento)|cdn\.sanity\.io(%2F|\/)images(%2F|\/)iwtlvc0i(%2F|\/)/);
        if (!/media(%2F|\/)(original|bento)/.test(src)) expect(src).toMatch(/\/_next\/image\?|^https:\/\/cdn\.sanity\.io\/images\/iwtlvc0i\/.*[?&]w=\d+/);
        tileSrcs.push(decodeURIComponent(src));
      }
      // The blurred backdrop reuses the hero's srcset (desktop) and is a 1px placeholder on phones,
      // so the hero file is fetched at one width. A bento tile may show the same photograph at its own size.
      const tileWidths = new Set(tileSrcs.filter((s) => s.includes(`/${heroName}`)).map(widthOf));
      const heroW = widthOf(decodeURIComponent(await page.getByTestId('hero-image').evaluate((img: HTMLImageElement) => img.currentSrc))) ?? 'orig';
      const heroWidths = new Set(requested.filter((r) => r.name === heroName && (r.w === heroW || !tileWidths.has(r.w))).map((r) => r.w));
      expect([...heroWidths], `${heroName} requested at ${[...heroWidths].join(', ')}`).toEqual([heroW]);
      expect(requested.length).toBeGreaterThan(0);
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
    await expect.poll(() => card.evaluate((el) => getComputedStyle(el).borderColor)).not.toBe('rgba(150, 175, 200, 0.16)');
    const outline = await card.evaluate((el) => getComputedStyle(el).outlineStyle);
    expect(outline).toBe('solid');
  });
});
