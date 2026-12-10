import { test, expect } from './fixtures';

test.describe('navigation', () => {
  test('skip link moves focus to main content', async ({ page }) => {
    await page.goto('/is');
    await page.keyboard.press('Tab');
    const skip = page.getByRole('link', { name: 'Fara beint í efni' });
    await expect(skip).toBeFocused();
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/#main$/);
  });

  test('desktop category menu opens with keyboard and closes with Escape', async ({ page, isMobile }) => {
    test.skip(isMobile, 'desktop navigation only');
    await page.goto('/is');
    const trigger = page.getByRole('navigation', { name: 'Aðalvalmynd' }).getByRole('button', { name: 'Flokkar' });
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.getByRole('list', { name: 'Undirvalmynd: Flokkar' }).getByRole('link', { name: 'Kynlífstæki' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(trigger).toHaveAttribute('aria-expanded', 'false');
    await expect(trigger).toBeFocused();
  });

  test('mobile menu drawer opens, navigates and closes', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile navigation only');
    await page.goto('/is');
    await page.getByTestId('mobile-menu-button').click();
    const drawer = page.getByTestId('mobile-menu');
    await expect(drawer).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(drawer).toBeHidden();
    await page.getByTestId('mobile-menu-button').click();
    await drawer.getByRole('link', { name: 'Kynlífstæki' }).click();
    await expect(page).toHaveURL(/\/is\/flokkar\/kynlifstaeki$/);
    await expect(drawer).toBeHidden();
  });

  test('header search submits to the localized search page', async ({ page, isMobile }) => {
    test.skip(isMobile, 'covered on desktop');
    await page.goto('/en');
    await page.getByRole('button', { name: 'Open search' }).click();
    await page.getByRole('searchbox').fill('prostate');
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/\/en\/search\?term=prostate$/);
    await expect(page.getByTestId('search-result').first()).toContainText('Prostate Stimulator');
  });
});
