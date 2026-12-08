// Temporary visual-QA helper (scratch; deleted after QA).
import { chromium } from '@playwright/test';
const [, , base, out, ...specs] = process.argv;
(async () => {
  const browser = await chromium.launch({ channel: 'msedge' });
  for (const spec of specs) {
    // name|path|width|height|mode(full|view|scrollY)|reduced
    const [name, path, w, h, mode = 'view', reduced] = spec.split('|');
    const ctx = await browser.newContext({ viewport: { width: +w!, height: +h! }, deviceScaleFactor: 1, reducedMotion: reduced === 'r' ? 'reduce' : 'no-preference' });
    const page = await ctx.newPage();
    const errors: string[] = [];
    page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 200)));
    await page.goto(base + path!, { waitUntil: 'networkidle' });
    await page.evaluate(async () => {
      for (let y = 0; y < document.documentElement.scrollHeight; y += 500) { window.scrollTo(0, y); await new Promise((r) => setTimeout(r, 90)); }
      window.scrollTo(0, 0);
    });
    await page.waitForTimeout(1800);
    if (mode === 'full') await page.screenshot({ path: `${out}/${name}.jpg`, fullPage: true, quality: 70, type: 'jpeg' });
    else if (mode === 'menu') { await page.getByTestId('mobile-menu-button').click(); await page.waitForTimeout(700); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); }
    else if (mode === 'drop') { await page.getByRole('button', { name: /Flokkar|Categories/ }).first().hover(); await page.waitForTimeout(600); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); }
    else if (mode.startsWith('y')) { await page.evaluate((y) => window.scrollTo(0, y), +mode.slice(1)); await page.waitForTimeout(1500); await page.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' }); }
    else await page.screenshot({ path: `${out}/${name}.jpg`, quality: 80, type: 'jpeg' });
    const ov = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    console.log(name, 'overflow', ov, errors.length ? 'ERR ' + errors.join(' || ') : '');
    await ctx.close();
  }
  await browser.close();
})();
