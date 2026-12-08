import { test, expect } from './fixtures';

/** Cinematic hero, bento tiles and reduced-motion behaviour (P02, P03, P14). The photo push-in is the always-running hero animation. */
test.describe('cinematic hero and bento motion', () => {
  const floatState = (page: import('@playwright/test').Page) =>
    page.locator('.hero-scene[data-active] .hero-photo').first().evaluate((el) => getComputedStyle(el).animationPlayState);

  test('hero pause control stops and restarts every animation', async ({ page }) => {
    await page.goto('/is');
    const hero = page.getByTestId('hero');
    const pause = page.getByTestId('hero-pause');
    await expect(pause).toBeVisible();
    await expect(pause).toHaveAccessibleName('Gera hlé á hreyfingu');
    await expect(hero).toHaveAttribute('data-playing', 'true');
    expect(await floatState(page)).toBe('running');

    await pause.click();
    await expect(pause).toHaveAttribute('aria-pressed', 'true');
    await expect(pause).toHaveAccessibleName('Spila hreyfingu');
    await expect(hero).toHaveAttribute('data-playing', 'false');
    expect(await floatState(page)).toBe('paused');

    await pause.click();
    await expect(hero).toHaveAttribute('data-playing', 'true');
  });

  test('scene buttons switch the composition; the h1 stays the first scene headline', async ({ page }) => {
    await page.goto('/is');
    const buttons = page.getByTestId('hero-scene-button');
    // Welcome, delivery, contact.
    await expect(buttons).toHaveCount(3);
    await buttons.nth(1).click();
    await expect(page.getByTestId('hero')).toHaveAttribute('data-active-scene', '1');
    await expect(buttons.nth(1)).toHaveAttribute('aria-current', 'true');
    await expect(page.locator('.hero-copy[data-active]')).toContainText('Afhending samdægurs');
    await expect(page.locator('h1#hero-title')).toHaveText('Velkomin til Aroma Iceland');
  });

  test('reduced motion shows the static first scene with nothing animating', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/is');
    await page.waitForTimeout(800);
    await expect(page.getByTestId('hero')).toHaveAttribute('data-active-scene', '0');
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByTestId('hero-pause')).toBeHidden();
    const running = await page.evaluate(
      () => document.getAnimations().filter((a) => a.playState === 'running').map((a) => (a as CSSAnimation).animationName ?? 'transition'),
    );
    expect(running).toEqual([]);
    // Scroll reveals never hide content for reduced-motion users.
    const hidden = await page.locator('[data-reveal]').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity !== '1').length);
    expect(hidden).toBe(0);
  });

  test('bento tiles are single links reachable with the keyboard', async ({ page }) => {
    await page.goto('/is');
    const tiles = page.getByTestId('bento-tile');
    const n = await tiles.count();
    expect(n).toBeGreaterThanOrEqual(4);
    await tiles.first().focus();
    await expect(tiles.first()).toBeFocused();
    for (let i = 1; i < n; i++) {
      await page.keyboard.press('Tab');
      await expect(tiles.nth(i)).toBeFocused();
      await expect(tiles.nth(i)).toHaveAttribute('href', /\/is\//);
    }
    await tiles.first().focus();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/is\/flokkar\/kynlifstaeki$/);
  });

  test('content stays visible without JavaScript', async ({ browser }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/is');
    await expect(page.locator('h1')).toHaveText('Velkomin til Aroma Iceland');
    await expect(page.getByTestId('bento-tile').first()).toBeVisible();
    const hidden = await page.locator('[data-reveal]').evaluateAll((els) => els.filter((e) => getComputedStyle(e).opacity === '0').length);
    expect(hidden).toBe(0);
    await context.close();
  });
});
