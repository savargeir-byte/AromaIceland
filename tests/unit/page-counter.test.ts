import { beforeEach, describe, expect, it } from 'vitest';
import { classifyPage } from '@/lib/analytics/page-type';
import { countablePage, countPageView, COUNT_SQL } from '@/lib/edge/page-counter';
import { readGa4Id, resetAnalyticsConfigMemo } from '@/lib/edge/analytics-config';
import { isAnonymousCookieHeader } from '@/lib/edge/html-cache';

const UA = 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148 Safari/604.1';
const HOST = 'aromaiceland.is';

function req(path: string, headers: Record<string, string> = {}, extra: { method?: string; host?: string; cf?: object } = {}) {
  const h = new Headers({ 'user-agent': UA, 'sec-fetch-dest': 'document', ...headers });
  return { method: extra.method ?? 'GET', url: `https://${extra.host ?? HOST}${path}`, headers: h, cf: extra.cf };
}
const html = (status = 200) => ({ status, headers: new Headers({ 'content-type': 'text/html; charset=utf-8' }) });

describe('classifyPage', () => {
  it('reduces product, category and search URLs to safe placeholders', () => {
    expect(classifyPage('/is')).toEqual({ pageType: 'home', locale: 'is', safePath: '/is' });
    expect(classifyPage('/is/vorur/some-sensitive-product')).toEqual({ pageType: 'product', locale: 'is', safePath: '/is/vorur/item' });
    expect(classifyPage('/en/categories/poppers')).toEqual({ pageType: 'category', locale: 'en', safePath: '/en/categories/item' });
    expect(classifyPage('/en/products')?.pageType).toBe('category');
    expect(classifyPage('/is/leit')).toEqual({ pageType: 'search', locale: 'is', safePath: '/is/leit' });
    expect(classifyPage('/is/pontun/stadfesting')).toEqual({ pageType: 'checkout', locale: 'is', safePath: '/is/pontun' });
    expect(classifyPage('/en/privacy')?.pageType).toBe('legal');
    expect(classifyPage('/en/whatever/x')).toEqual({ pageType: 'other', locale: 'en', safePath: '/en/other' });
    expect(classifyPage('/is/vorur/x', true)?.pageType).toBe('notfound');
    for (const bad of ['/', '/api/x', '/studio', '/_next/static/a.js', '/de/x']) expect(classifyPage(bad)).toBeNull();
  });
});

describe('countablePage', () => {
  it('counts a public HTML document load on the canonical host (200 and 404)', () => {
    expect(countablePage(req('/is/vorur/x'), html(), HOST)?.pageType).toBe('product');
    expect(countablePage(req('/en/nope'), html(404), HOST)?.pageType).toBe('notfound');
  });

  it('skips prefetch, RSC, bots, previews, other hosts, non-HTML and non-GET', () => {
    const skip = [
      countablePage(req('/is', { rsc: '1' }), html(), HOST),
      countablePage(req('/is', { 'next-router-prefetch': '1' }), html(), HOST),
      countablePage(req('/is', { 'sec-purpose': 'prefetch;prerender' }), html(), HOST),
      countablePage(req('/is', { purpose: 'prefetch' }), html(), HOST),
      countablePage(req('/is', { 'sec-fetch-dest': 'iframe' }), html(), HOST),
      countablePage(req('/is', { 'user-agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' }), html(), HOST),
      countablePage(req('/is', { 'user-agent': '' }), html(), HOST),
      countablePage(req('/is', {}, { cf: { verifiedBotCategory: 'Search Engine Crawler' } }), html(), HOST),
      countablePage(req('/is', { cookie: '__prerender_bypass=abc' }), html(), HOST),
      countablePage(req('/is', {}, { host: 'aromaiceland-web.sendo.workers.dev' }), html(), HOST),
      countablePage(req('/is', {}, { method: 'HEAD' }), html(), HOST),
      countablePage(req('/api/analytics-config'), html(), HOST),
      countablePage(req('/is/robots.txt'), html(), HOST),
      countablePage(req('/is'), { status: 200, headers: new Headers({ 'content-type': 'text/x-component' }) }, HOST),
      countablePage(req('/is'), html(500), HOST),
      countablePage(req('/is'), html(), null),
    ];
    expect(skip.every((r) => r === null)).toBe(true);
  });
});

describe('countPageView', () => {
  it('upserts only day, page type and locale, and never throws', async () => {
    const calls: unknown[][] = [];
    const db = { prepare: (sql: string) => ({ bind: (...v: unknown[]) => ({ run: async () => void calls.push([sql, ...v]) }) }) };
    await countPageView(db, { pageType: 'product', locale: 'is', safePath: '/is/vorur/item' }, new Date('2026-12-10T23:59:00Z'));
    expect(calls).toEqual([[COUNT_SQL, '2026-12-10', 'product', 'is']]);
    const broken = { prepare: () => ({ bind: () => ({ run: async () => Promise.reject(new Error('down')) }) }) };
    await expect(countPageView(broken, { pageType: 'home', locale: 'en', safePath: '/en' })).resolves.toBeUndefined();
  });
});

describe('GA4 id at runtime', () => {
  beforeEach(resetAnalyticsConfigMemo);
  const db = (value: string | null) => ({ prepare: () => ({ first: async <T,>() => (value === null ? null : ({ value } as T)) }) });

  it('prefers the CMS setting; an empty setting switches GA4 off; no row falls back to the build id', async () => {
    expect(await readGa4Id(db('{"ga4MeasurementId":"G-WT0KD6P1RX"}'), 'G-FALLBACK1')).toBe('G-WT0KD6P1RX');
    resetAnalyticsConfigMemo();
    expect(await readGa4Id(db('{"ga4MeasurementId":""}'), 'G-FALLBACK1')).toBeNull();
    resetAnalyticsConfigMemo();
    expect(await readGa4Id(db(null), 'G-FALLBACK1')).toBe('G-FALLBACK1');
  });
});

it('GA4 cookies do not make a visitor bypass the edge HTML cache; draft mode still does', () => {
  expect(isAnonymousCookieHeader('_ga=GA1.1.1; _ga_WT0KD6P1RX=GS1; NEXT_LOCALE=is')).toBe(true);
  expect(isAnonymousCookieHeader('_ga=1; __prerender_bypass=x')).toBe(false);
});
