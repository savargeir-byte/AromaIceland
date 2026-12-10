import { test, expect } from './fixtures';

for (const locale of ['is', 'en'] as const) {
  const label = locale === 'is' ? 'Spjalla á WhatsApp' : 'Chat on WhatsApp';

  test(`floating WhatsApp button is on every public page (${locale})`, async ({ page }) => {
    for (const path of ['', '/products', '/contact', '/privacy', '/bag']) {
      await page.goto(`/${locale}${path}`);
      const fab = page.getByTestId('whatsapp-fab');
      await expect(fab, path).toBeVisible();
      await expect(fab).toHaveAttribute('href', 'https://wa.me/3547772010');
      await expect(fab).toHaveAttribute('rel', 'noopener');
      await expect(fab).toHaveAttribute('target', '_blank');
      await expect(fab).toHaveAttribute('aria-label', label);
      const box = (await fab.boundingBox())!;
      expect(box.width).toBeGreaterThanOrEqual(44);
      expect(box.height).toBeGreaterThanOrEqual(44);
    }
  });

  test(`phone 777 2010 is shown with tel and WhatsApp links in footer and contact page (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}/contact`);
    const phone = page.getByTestId('contact-phone').getByRole('link', { name: '777 2010' });
    await expect(phone).toHaveAttribute('href', 'tel:+3547772010');
    await expect(page.getByTestId('contact-whatsapp').getByRole('link', { name: '777 2010' })).toHaveAttribute('href', 'https://wa.me/3547772010');
    await expect(page.getByTestId('contact-chat')).toHaveAttribute('rel', 'noopener');
    await expect(page.getByTestId('footer-phone')).toHaveAttribute('href', 'tel:+3547772010');
    await expect(page.getByTestId('footer-phone')).toHaveText('777 2010');
    await expect(page.getByTestId('footer-whatsapp')).toHaveAttribute('href', 'https://wa.me/3547772010');
    // The retired old number must not appear anywhere.
    expect(await page.content()).not.toMatch(/624[\s-]?5752/);
  });

  test(`WhatsApp button makes no third-party request, is hidden in print and respects safe-area insets (${locale})`, async ({ page }) => {
    const external: string[] = [];
    page.on('request', (r) => {
      const u = new URL(r.url());
      if (!['localhost', '127.0.0.1'].includes(u.hostname) && u.protocol.startsWith('http')) external.push(r.url());
    });
    await page.goto(`/${locale}`);
    await page.emulateMedia({ media: 'print' });
    await expect(page.getByTestId('whatsapp-fab')).toBeHidden();
    await page.emulateMedia({ media: 'screen' });
    const pos = await page.getByTestId('whatsapp-fab').evaluate((el) => {
      const cs = getComputedStyle(el);
      return { position: cs.position, right: cs.right, bottom: cs.bottom };
    });
    expect(pos.position).toBe('fixed');
    expect(parseFloat(pos.right)).toBeGreaterThanOrEqual(16);
    expect(parseFloat(pos.bottom)).toBeGreaterThanOrEqual(16);
    expect(external).toEqual([]);
  });

  test(`Organization structured data carries the telephone (${locale})`, async ({ page }) => {
    await page.goto(`/${locale}`);
    const blocks = await page.locator('script[type="application/ld+json"]').allTextContents();
    expect(blocks.some((b) => b.includes('"telephone":"+3547772010"'))).toBe(true);
  });
}
