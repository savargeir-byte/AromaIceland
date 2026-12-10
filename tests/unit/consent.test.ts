import { describe, expect, it } from 'vitest';
import {
  CONSENT_KEY,
  CONSENT_MAX_AGE_MS,
  GA_COOKIE,
  loadGa4,
  parseGa4Id,
  readConsent,
  revokeGa4,
  writeConsent,
  type GtagDocument,
  type GtagWindow,
} from '@/lib/consent';

function memoryStorage(initial?: string) {
  const data = new Map<string, string>(initial ? [[CONSENT_KEY, initial]] : []);
  return { getItem: (k: string) => data.get(k) ?? null, setItem: (k: string, v: string) => void data.set(k, v) };
}

function fakeDoc(cookie = '') {
  const appended: { src: string; id: string }[] = [];
  const doc = {
    cookie,
    head: { appendChild: (n: { src: string; id: string }) => appended.push(n) },
    createElement: () => ({ async: false, src: '', id: '' }),
    getElementById: (id: string) => appended.find((s) => s.id === id) ?? null,
  } as GtagDocument;
  return { doc, appended };
}

describe('parseGa4Id', () => {
  it('accepts only G- measurement ids', () => {
    expect(parseGa4Id('G-ABC123XYZ9')).toBe('G-ABC123XYZ9');
    expect(parseGa4Id('  G-ABC123XYZ9 ')).toBe('G-ABC123XYZ9');
    for (const bad of ['', undefined, null, 'UA-123456-1', 'G-', 'G-abc', 'G-ABC<script>', 'GTM-ABCDEF']) expect(parseGa4Id(bad)).toBeNull();
  });
});

describe('consent storage', () => {
  it('round-trips the choice', () => {
    const s = memoryStorage();
    expect(readConsent(s)).toBeNull();
    writeConsent(s, 'granted');
    expect(readConsent(s)).toBe('granted');
    writeConsent(s, 'denied');
    expect(readConsent(s)).toBe('denied');
  });
  it('asks again after 12 months and ignores garbage', () => {
    const s = memoryStorage();
    writeConsent(s, 'granted', 1_000);
    expect(readConsent(s, 1_000 + CONSENT_MAX_AGE_MS)).toBe('granted');
    expect(readConsent(s, 1_001 + CONSENT_MAX_AGE_MS)).toBeNull();
    expect(readConsent(memoryStorage('not json'))).toBeNull();
    expect(readConsent(memoryStorage(JSON.stringify({ v: 1, choice: 'maybe', at: Date.now() })))).toBeNull();
    expect(readConsent(null)).toBeNull();
  });
  it('survives blocked storage', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked');
      },
      setItem: () => {
        throw new Error('blocked');
      },
    };
    expect(readConsent(blocked)).toBeNull();
    expect(() => writeConsent(blocked, 'granted')).not.toThrow();
  });
});

const PAGE = { page_location: 'https://aromaiceland.is/is', page_title: 'Aroma Iceland - home', page_referrer: '' };

describe('loadGa4 (Consent Mode v2)', () => {
  it('sets default denied, then grants analytics only, and adds the script once', () => {
    const win: GtagWindow = {};
    const { doc, appended } = fakeDoc();
    loadGa4('G-ABC123XYZ9', win, doc, PAGE, '/is');
    loadGa4('G-ABC123XYZ9', win, doc, PAGE, '/is');
    const calls = (win.dataLayer as ArrayLike<unknown>[]).map((a) => Array.from(a));
    expect(calls[0]).toEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]);
    expect(calls[1]).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    const setAt = calls.findIndex((c) => c[0] === 'set' && JSON.stringify(c[1]) === JSON.stringify(PAGE));
    const configAt = calls.findIndex((c) => c[0] === 'config' && c[1] === 'G-ABC123XYZ9');
    expect(setAt).toBeGreaterThan(-1);
    expect(configAt).toBeGreaterThan(setAt);
    expect(calls[configAt]![2]).toMatchObject({ ...PAGE, send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
    // exactly one sanitized, marked page view for the page, even when loaded twice
    const views = calls.filter((c) => c[0] === 'event' && c[1] === 'page_view');
    expect(views).toEqual([['event', 'page_view', { ...PAGE, aroma_pv: '1' }]]);
    expect(appended).toHaveLength(1);
    expect(appended[0]!.src).toBe('https://www.googletagmanager.com/gtag/js?id=G-ABC123XYZ9');
  });
});

describe('revokeGa4', () => {
  it('disables measurement and expires only the GA cookies', () => {
    const win: GtagWindow = {};
    const { doc } = fakeDoc('_ga=1; _ga_ABC123=2; NEXT_LOCALE=is');
    const written: string[] = [];
    const tracking = {
      get cookie() {
        return doc.cookie;
      },
      set cookie(v: string) {
        written.push(v);
      },
    };
    revokeGa4('G-ABC123XYZ9', win, tracking, 'www.example.is');
    expect(win['ga-disable-G-ABC123XYZ9']).toBe(true);
    expect(written.some((w) => w.startsWith('_ga=;'))).toBe(true);
    expect(written.some((w) => w.startsWith('_ga_ABC123=;'))).toBe(true);
    expect(written.some((w) => w.startsWith('NEXT_LOCALE'))).toBe(false);
  });
  it('matches GA cookie names only', () => {
    for (const n of ['_ga', '_ga_ABC123', '_gid', '_gat_gtag_UA_1']) expect(GA_COOKIE.test(n)).toBe(true);
    for (const n of ['NEXT_LOCALE', 'aroma-consent', '_gaxyz']) expect(GA_COOKIE.test(n)).toBe(false);
  });
});

describe('sanitized GA4 page fields (M10.4)', () => {
  it('never exposes the real path, query, title or referrer path', async () => {
    const { gaPageFields } = await import('@/lib/consent');
    expect(gaPageFields('https://aromaiceland.is', '/is/vorur/some-product', 'https://www.google.com/search?q=secret')).toEqual({
      page_location: 'https://aromaiceland.is/is/vorur/item',
      page_title: 'Aroma Iceland - product',
      page_referrer: 'https://www.google.com/',
    });
    expect(gaPageFields('https://aromaiceland.is', '/studio/x', 'nonsense').page_location).toBe('https://aromaiceland.is/other');
  });

  it('sends one sanitized page view per new path after client navigation, patched once', async () => {
    const { watchGaRoutes } = await import('@/lib/consent');
    const calls: unknown[][] = [];
    const win: GtagWindow & { [k: string]: unknown } = { gtag: (...a: unknown[]) => void calls.push(a), __aromaGaPath: '/is' };
    const loc = { origin: 'https://aromaiceland.is', pathname: '/is' };
    const nav = (url: string | null) => {
      if (url) loc.pathname = new URL(url, 'https://aromaiceland.is').pathname;
    };
    const history = { pushState: (_d: unknown, _u: string, url: string | null) => nav(url), replaceState: (_d: unknown, _u: string, url: string | null) => nav(url) } as unknown as import('@/lib/consent').GaHistory;
    watchGaRoutes(win, history, loc);
    watchGaRoutes(win, history, loc);
    history.pushState(null, '', '/is/leit?term=secret');
    history.replaceState(null, '', '/is/leit?term=other'); // same path: no second page view
    history.replaceState(null, '', null);
    history.pushState(null, '', '/is/vorur/some-product');
    const views = calls.filter((c) => c[0] === 'event');
    expect(views).toEqual([
      ['event', 'page_view', { page_location: 'https://aromaiceland.is/is/leit', page_title: 'Aroma Iceland - search', page_referrer: 'https://aromaiceland.is/', aroma_pv: '1' }],
      ['event', 'page_view', { page_location: 'https://aromaiceland.is/is/vorur/item', page_title: 'Aroma Iceland - product', page_referrer: 'https://aromaiceland.is/', aroma_pv: '1' }],
    ]);
    expect(JSON.stringify(calls)).not.toMatch(/secret|some-product/);
  });
});

describe('GA4 transport guard (M10.4)', () => {
  const O = 'https://aromaiceland.is';
  const COLLECT = 'https://region1.google-analytics.com/g/collect?v=2&tid=G-X&gcs=G111';

  it('rewrites page fields, strips search terms and drops automatic page views', async () => {
    const { sanitizeCollect } = await import('@/lib/consent');
    const url = `${COLLECT}&dl=${encodeURIComponent(O + '/is/vorur/real-slug?q=x')}&dt=Real%20Title&dr=${encodeURIComponent('https://www.google.com/search?q=secret')}`;
    const body = ['en=page_view&ep.aroma_pv=1', 'en=page_view', 'en=scroll&ep.search_term=secret'].join('\n');
    const r = sanitizeCollect(url, body, O)!;
    const u = new URL(r.url);
    expect(u.searchParams.get('dl')).toBe(O + '/is/vorur/item');
    expect(u.searchParams.get('dt')).toBe('Aroma Iceland - product');
    expect(u.searchParams.get('dr')).toBe('https://www.google.com/');
    expect(r.body).toBe(['en=page_view', 'en=scroll'].join('\n'));
    expect(r.url + r.body).not.toMatch(/real-slug|secret|aroma_pv/);
    expect(sanitizeCollect(`${COLLECT}&en=page_view`, null, O)).toBeNull(); // GA's own history page view
    expect(sanitizeCollect(`${COLLECT}&en=page_view&ep.aroma_pv=1`, null, O)!.url).not.toContain('aroma_pv');
  });

  it('drops every collect request once consent is withdrawn and leaves other requests alone', async () => {
    const { guardGaTransport } = await import('@/lib/consent');
    const sent: string[] = [];
    const beacons: string[] = [];
    let granted = true;
    const win: import('@/lib/consent').GaTransportWindow = {
      fetch: async (input: RequestInfo | URL) => (sent.push(String(input)), new Response(null)),
      navigator: { sendBeacon: (url: string | URL) => (beacons.push(String(url)), true) },
    };
    guardGaTransport(win, O, () => granted);
    guardGaTransport(win, O, () => granted);
    await win.fetch!(`${COLLECT}&en=scroll`);
    granted = false;
    await win.fetch!(`${COLLECT}&en=scroll`); // queued before the withdrawal, sent after it
    expect(win.navigator!.sendBeacon!(`${COLLECT}&en=user_engagement`)).toBe(true);
    await win.fetch!('https://aromaiceland.is/api/count');
    expect(sent).toEqual([expect.stringContaining('en=scroll'), 'https://aromaiceland.is/api/count']);
    expect(beacons).toEqual([]);
  });
});
