import { describe, expect, it } from 'vitest';
import { canonicalHostOf, hostMatcherValue, indexingDecision, isCanonicalRequestHost, requestIndexable } from '@/lib/seo-indexing';
import { googleVerificationToken } from '@/lib/seo';

/** The one indexing rule (src/lib/seo-indexing.ts): every condition is required. */
const launch = {
  NEXT_PUBLIC_SITE_ENV: 'production',
  NEXT_PUBLIC_SITE_URL: 'https://aromaiceland.com',
  NEXT_PUBLIC_SANITY_PROJECT_ID: 'iwtlvc0i',
  CONTENT_SOURCE: 'sanity',
  VERCEL_ENV: 'production',
  SITE_INDEXING_APPROVED: 'true',
};

describe('indexing decision', () => {
  it('allows indexing only when every condition holds', () => {
    expect(indexingDecision(launch)).toEqual({ allowed: true, blockers: [], canonicalHost: 'aromaiceland.com' });
  });

  it.each([
    ['owner approval missing (current state)', { SITE_INDEXING_APPROVED: undefined }, 'owner-approval'],
    ['owner approval not exactly true', { SITE_INDEXING_APPROVED: 'yes' }, 'owner-approval'],
    ['preview site env', { NEXT_PUBLIC_SITE_ENV: 'preview' }, 'site-env'],
    ['demonstration content', { CONTENT_SOURCE: 'local' }, 'content-source'],
    ['no Sanity project', { NEXT_PUBLIC_SANITY_PROJECT_ID: '' }, 'sanity-project'],
    ['Vercel preview with production env copied', { VERCEL_ENV: 'preview' }, 'deploy-env'],
    ['Vercel development', { VERCEL_ENV: 'development' }, 'deploy-env'],
    ['Cloudflare preview with production env copied', { DEPLOY_ENV: 'preview' }, 'deploy-env'],
    ['Cloudflare development', { DEPLOY_ENV: 'development' }, 'deploy-env'],
    ['vercel.app host', { NEXT_PUBLIC_SITE_URL: 'https://aroma-iceland.vercel.app' }, 'site-url'],
    ['workers.dev host', { NEXT_PUBLIC_SITE_URL: 'https://aroma.workers.dev' }, 'site-url'],
    ['http', { NEXT_PUBLIC_SITE_URL: 'http://aromaiceland.com' }, 'site-url'],
    ['localhost', { NEXT_PUBLIC_SITE_URL: 'https://localhost:3000' }, 'site-url'],
  ])('blocks: %s', (_name, change, blocker) => {
    const d = indexingDecision({ ...launch, ...change });
    expect(d.allowed).toBe(false);
    expect(d.blockers).toContain(blocker);
  });

  it('the Vercel preview of this project is blocked on several independent grounds', () => {
    const d = indexingDecision({ NEXT_PUBLIC_SITE_ENV: 'preview', CONTENT_SOURCE: 'local', NEXT_PUBLIC_SANITY_PROJECT_ID: 'iwtlvc0i', VERCEL_ENV: 'preview', NEXT_PUBLIC_SITE_URL: 'https://aroma-iceland.vercel.app' });
    expect(d.blockers).toEqual(['site-env', 'content-source', 'deploy-env', 'site-url', 'owner-approval']);
  });
});

describe('request host', () => {
  it('only the canonical host is indexable (the vercel.app alias of production is not)', () => {
    const d = indexingDecision(launch);
    expect(requestIndexable(d, 'aromaiceland.com')).toBe(true);
    expect(requestIndexable(d, 'AromaIceland.com:443')).toBe(true);
    expect(requestIndexable(d, 'www.aromaiceland.com')).toBe(false);
    expect(requestIndexable(d, 'aroma-iceland.vercel.app')).toBe(false);
    expect(requestIndexable(d, null)).toBe(false);
    expect(isCanonicalRequestHost('aromaiceland.com', null)).toBe(false);
  });

  it('canonical host parsing and the next.config matcher value', () => {
    expect(canonicalHostOf('https://www.aromaiceland.com/')).toBe('www.aromaiceland.com');
    expect(canonicalHostOf('https://10.0.0.1')).toBeNull();
    expect(canonicalHostOf('not a url')).toBeNull();
    expect(hostMatcherValue('www.aromaiceland.com')).toBe('www\\.aromaiceland\\.com');
  });
});

describe('Search Console verification token', () => {
  it('accepts the bare token or the pasted meta tag, ignores anything else', () => {
    expect(googleVerificationToken(undefined)).toBeUndefined();
    expect(googleVerificationToken('  ')).toBeUndefined();
    expect(googleVerificationToken('abcDEF123_-xyz')).toBe('abcDEF123_-xyz');
    expect(googleVerificationToken('<meta name="google-site-verification" content="abcDEF123_-xyz" />')).toBe('abcDEF123_-xyz');
    expect(googleVerificationToken('"><script>alert(1)</script>')).toBeUndefined();
  });
});
