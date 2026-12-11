import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEdgeHandler, wwwRedirect, type EdgeEnv } from '@/lib/edge/entry';

/**
 * Production domain (owner, 2026-12-10): aromaiceland.is is the canonical, indexable site;
 * www redirects to it; workers.dev, preview URLs and every other host stay closed to crawlers.
 */
const host = { value: 'aromaiceland.is' };
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: host.value }) }));

const LIVE = {
  NEXT_PUBLIC_SITE_URL: 'https://aromaiceland.is',
  NEXT_PUBLIC_SITE_ENV: 'production',
  DEPLOY_ENV: 'production',
  CONTENT_SOURCE: 'd1',
  SITE_INDEXING_APPROVED: 'true',
};

describe('www.aromaiceland.is redirects to the apex', () => {
  const env: EdgeEnv = { ...LIVE };

  it('301 with path and query kept; 308 for other methods; other hosts untouched', () => {
    const get = wwwRedirect(env, new Request('https://www.aromaiceland.is/is/vorur?page=2'))!;
    expect(get.status).toBe(301);
    expect(get.headers.get('location')).toBe('https://aromaiceland.is/is/vorur?page=2');
    expect(wwwRedirect(env, new Request('https://WWW.aromaiceland.is/', { method: 'POST', body: 'x' }))?.status).toBe(308);
    for (const u of ['https://aromaiceland.is/is', 'https://aromaiceland-web.sendowebmaster.workers.dev/is', 'https://www.evil.example/']) {
      expect(wwwRedirect(env, new Request(u)), u).toBeNull();
    }
    // No canonical public domain (workers.dev site URL): never redirects.
    expect(wwwRedirect({ NEXT_PUBLIC_SITE_URL: 'https://x.workers.dev' }, new Request('https://www.x.workers.dev/'))).toBeNull();
  });

  it('the Worker entry answers before OpenNext', async () => {
    const next = vi.fn(async () => new Response('page'));
    const res = await createEdgeHandler({ fallbackRedirects: [] })(new Request('https://www.aromaiceland.is/en'), env, { waitUntil: () => undefined }, next);
    expect(res.status).toBe(301);
    expect(next).not.toHaveBeenCalled();
  });
});

describe('robots.txt depends on the request host', () => {
  afterEach(() => vi.unstubAllEnvs());

  async function robotsFor(requestHost: string, env: Record<string, string> = LIVE) {
    for (const [k, v] of Object.entries(env)) vi.stubEnv(k, v);
    host.value = requestHost;
    vi.resetModules();
    return (await import('@/app/robots')).default();
  }

  it('the canonical host allows crawling and names the sitemap', async () => {
    const r = await robotsFor('aromaiceland.is');
    expect(r.rules).toEqual([
      expect.objectContaining({ userAgent: '*', allow: '/' }),
      { userAgent: expect.arrayContaining(['GPTBot', 'ClaudeBot', 'Google-Extended', 'CCBot']), disallow: '/' },
    ]);
    const training = (r.rules as { userAgent: string[] }[])[1]!.userAgent;
    for (const search of ['OAI-SearchBot', 'ChatGPT-User', 'Claude-SearchBot', 'Claude-User', 'PerplexityBot', 'Googlebot', 'Bingbot']) {
      expect(training).not.toContain(search);
    }
    expect(r.sitemap).toBe('https://aromaiceland.is/sitemap.xml');
  });

  it('workers.dev, www, preview hosts and an unapproved deployment disallow everything', async () => {
    for (const h of ['aromaiceland-web.sendowebmaster.workers.dev', 'www.aromaiceland.is', 'abc123-aromaiceland-web.sendowebmaster.workers.dev']) {
      const r = await robotsFor(h);
      expect(r.rules, h).toEqual([{ userAgent: '*', disallow: '/' }]);
      expect(r.sitemap, h).toBeUndefined();
    }
    const off = await robotsFor('aromaiceland.is', { ...LIVE, SITE_INDEXING_APPROVED: '' });
    expect(off.rules).toEqual([{ userAgent: '*', disallow: '/' }]);
  });
});

describe('wrangler.jsonc keeps the production domain', () => {
  const config = readFileSync('wrangler.jsonc', 'utf8')
    .split(/\r?\n/)
    .filter((l) => !l.trim().startsWith('//'))
    .join('\n');

  it('declares both Custom Domains and the canonical production site', () => {
    expect(config).toMatch(/\{\s*"pattern"\s*:\s*"aromaiceland\.is"\s*,\s*"custom_domain"\s*:\s*true\s*\}/);
    expect(config).toMatch(/\{\s*"pattern"\s*:\s*"www\.aromaiceland\.is"\s*,\s*"custom_domain"\s*:\s*true\s*\}/);
    expect(config).toContain('"NEXT_PUBLIC_SITE_URL": "https://aromaiceland.is"');
    expect(config).toContain('"NEXT_PUBLIC_SITE_ENV": "production"');
  });
});
