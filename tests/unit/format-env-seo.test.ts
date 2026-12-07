import { describe, expect, it } from 'vitest';
import { formatIsk } from '@/lib/format';
import { indexingAllowed, parsePublicEnv, parseServerEnv, productionContentProblems } from '@/lib/env';

describe('formatIsk', () => {
  it('formats Icelandic krónur without decimals', () => {
    expect(formatIsk(8900, 'is')).toBe('8.900 kr.');
    expect(formatIsk(24900, 'is')).toBe('24.900 kr.');
    expect(formatIsk(0, 'is')).toBe('0 kr.');
    expect(formatIsk(1234567, 'is')).toBe('1.234.567 kr.');
    expect(formatIsk(999.6, 'is')).toBe('1.000 kr.');
  });
  it('formats ISK for English', () => {
    expect(formatIsk(8900, 'en')).toBe('ISK 8,900');
  });
});

describe('environment validation', () => {
  it('defaults everything so the site runs without configuration', () => {
    const pub = parsePublicEnv({});
    expect(pub.NEXT_PUBLIC_SITE_ENV).toBe('development');
    expect(pub.NEXT_PUBLIC_SANITY_PROJECT_ID).toBe('');
    expect(parseServerEnv({}).CONTENT_SOURCE).toBe('local');
  });
  it('rejects malformed values', () => {
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_URL: 'not a url' })).toThrow();
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SANITY_PROJECT_ID: 'Bad ID!' })).toThrow();
    expect(() => parsePublicEnv({ NEXT_PUBLIC_SITE_ENV: 'staging' })).toThrow();
    expect(() => parseServerEnv({ CONTENT_SOURCE: 'wix' })).toThrow();
  });
  it('requires a private dataset token + secrets for production Sanity', () => {
    const pub = parsePublicEnv({ NEXT_PUBLIC_SITE_ENV: 'production', NEXT_PUBLIC_SANITY_PROJECT_ID: 'abc123' });
    expect(productionContentProblems(parseServerEnv({ CONTENT_SOURCE: 'sanity' }), pub)).toHaveLength(3);
    expect(
      productionContentProblems(
        parseServerEnv({
          CONTENT_SOURCE: 'sanity',
          SANITY_API_READ_TOKEN: 'sk-read',
          APPROVAL_SIGNING_SECRET: 'x'.repeat(32),
          SANITY_REVALIDATE_SECRET: 'y'.repeat(16),
        }),
        pub,
      ),
    ).toEqual([]);
    // Local demo content / non-production are never blocked.
    expect(productionContentProblems(parseServerEnv({}), pub)).toEqual([]);
    expect(productionContentProblems(parseServerEnv({ CONTENT_SOURCE: 'sanity' }), parsePublicEnv({}))).toEqual([]);
  });
  it('allows indexing only on production with real CMS content', () => {
    const real = { siteEnv: 'production', contentSource: 'sanity', sanityProjectId: 'abc123' };
    expect(indexingAllowed(real)).toBe(true);
    // Demonstration content is never indexable, even on production.
    expect(indexingAllowed({ ...real, contentSource: 'local' })).toBe(false);
    expect(indexingAllowed({ ...real, sanityProjectId: '' })).toBe(false);
    expect(indexingAllowed({ ...real, siteEnv: 'preview' })).toBe(false);
    expect(indexingAllowed({ ...real, siteEnv: 'development' })).toBe(false);
  });
});
