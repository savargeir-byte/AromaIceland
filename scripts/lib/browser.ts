import { chromium, webkit, type Browser } from '@playwright/test';

/**
 * Launch Chromium. Uses PLAYWRIGHT_CHANNEL when set (e.g. "msedge" / "chrome"),
 * otherwise Playwright's bundled browser, falling back to an installed Edge or
 * Chrome (useful on networks where the Playwright browser download is blocked).
 */
export async function launchBrowser(): Promise<Browser> {
  // QA_BROWSER=webkit: Safari's engine (iOS Safari checks).
  if (process.env.QA_BROWSER === 'webkit') return webkit.launch();
  const channel = process.env.PLAYWRIGHT_CHANNEL;
  if (channel) return chromium.launch({ channel });
  try {
    return await chromium.launch();
  } catch {
    for (const c of ['msedge', 'chrome']) {
      try {
        return await chromium.launch({ channel: c });
      } catch {
        /* try next */
      }
    }
    throw new Error('No Chromium browser available. Run `npx playwright install chromium` or set PLAYWRIGHT_CHANNEL.');
  }
}
