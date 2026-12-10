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

describe('loadGa4 (Consent Mode v2)', () => {
  it('sets default denied, then grants analytics only, and adds the script once', () => {
    const win: GtagWindow = {};
    const { doc, appended } = fakeDoc();
    loadGa4('G-ABC123XYZ9', win, doc);
    loadGa4('G-ABC123XYZ9', win, doc);
    const calls = (win.dataLayer as ArrayLike<unknown>[]).map((a) => Array.from(a));
    expect(calls[0]).toEqual(['consent', 'default', { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied' }]);
    expect(calls[1]).toEqual(['consent', 'update', { analytics_storage: 'granted' }]);
    expect(calls.some((c) => c[0] === 'config' && c[1] === 'G-ABC123XYZ9')).toBe(true);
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

describe('trackPageView (M10.4)', () => {
  it('sends only a sanitized location, generic title and origin-only referrer, and nothing after withdrawal', async () => {
    const { trackPageView } = await import('@/lib/consent');
    const calls: unknown[][] = [];
    const win: GtagWindow = { gtag: (...a: unknown[]) => void calls.push(a) };
    trackPageView('G-ABC123XYZ9', win, { pageType: 'product', safePath: '/is/vorur/item' }, 'https://aromaiceland.is', 'https://www.google.com/search?q=secret');
    const event = calls.find((c) => c[0] === 'event')!;
    expect(event[2]).toEqual({ send_to: 'G-ABC123XYZ9', page_location: 'https://aromaiceland.is/is/vorur/item', page_title: 'Aroma Iceland - product', page_referrer: 'https://www.google.com/' });
    expect(JSON.stringify(calls)).not.toContain('secret');
    calls.length = 0;
    win['ga-disable-G-ABC123XYZ9'] = true;
    trackPageView('G-ABC123XYZ9', win, { pageType: 'home', safePath: '/is' }, 'https://aromaiceland.is', '');
    expect(calls).toEqual([]);
  });
});
