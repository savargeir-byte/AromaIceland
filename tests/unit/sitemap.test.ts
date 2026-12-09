import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));

/** The real sitemap() on the neutral fixture catalog (E2E_FIXTURES=1, see src/lib/content/e2e-fixtures.ts). */
describe('sitemap', () => {
  beforeAll(() => {
    vi.stubEnv('E2E_FIXTURES', '1');
    vi.stubEnv('VERCEL', '');
    vi.stubEnv('VERCEL_ENV', '');
  });
  afterAll(() => vi.unstubAllEnvs());

  it('lists public content only, with hreflang + x-default', async () => {
    const { default: sitemap } = await import('@/app/sitemap');
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    const has = (path: string) => urls.some((u) => u.endsWith(path));

    expect(has('/is')).toBe(true);
    expect(has('/is/vorur')).toBe(true);
    // Live, visible category: listed. Hidden from the menu or archived: not listed.
    expect(has('/is/flokkar/prof-yfirflokkur')).toBe(true);
    expect(has('/is/flokkar/prof-undirflokkur')).toBe(true);
    expect(urls.some((u) => u.includes('prof-falinn') || u.includes('prof-geymdur'))).toBe(false);
    // noindex fixture products are never listed; search, bag, Studio and API never are.
    expect(urls.some((u) => /\/(vorur|products)\/prof-/.test(u))).toBe(false);
    expect(urls.some((u) => /\/(leit|search|innkaupapoki|bag|studio|api)(\/|$)/.test(u))).toBe(false);

    for (const e of entries) {
      const languages = e.alternates!.languages as Record<string, string>;
      expect(Object.keys(languages).sort()).toEqual(['en', 'is', 'x-default']);
      expect(languages['x-default']).toBe(languages.is);
      expect(e.url).toBe(languages.is);
    }
  });
});
