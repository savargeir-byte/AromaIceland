import { test as base, expect } from '@playwright/test';

/** Fails a test when the page logs console errors or throws uncaught exceptions. */
export const test = base.extend<{ consoleErrors: string[] }>({
  consoleErrors: [
    async ({ page }, use) => {
      const errors: string[] = [];
      page.on('console', (m) => {
        if (m.type() !== 'error') return;
        // The browser logs the document's own 404 status when a test deliberately opens a missing page.
        if (m.text().startsWith('Failed to load resource') && m.location().url === page.url()) return;
        errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await use(errors);
      expect(errors, 'console errors').toEqual([]);
    },
    { auto: true },
  ],
});

export { expect };
