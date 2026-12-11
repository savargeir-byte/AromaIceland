import { createHmac } from 'node:crypto';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signCmsPreview, verifyCmsPreview, verifyPreviewSession, PREVIEW_SESSION_COOKIE } from '@/lib/cms-signature';
import { REDIRECT_KV_KEY } from '@/lib/edge/redirects';
import { isAcceptedCmsTag, resolveCmsTags } from '@/lib/revalidate';

/**
 * The wire format the DEPLOYED CMS uses (AromeIce_CMS worker/lib/website.ts): bare-hex signature,
 * no nonce, its own tag vocabulary, preview link /api/preview?path&exp&sig. Neutral test secrets.
 */
const SECRET = 'cms-contract-test-secret-0123456789abcdef';
const revalidated: { tag: string; profile: unknown }[] = [];
vi.mock('next/cache', () => ({ revalidateTag: (tag: string, profile: unknown) => revalidated.push({ tag, profile }) }));
const jar = new Map<string, { value: string }>();
let draft = false;
vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: draft, enable: () => (draft = true), disable: () => (draft = false) }),
  cookies: async () => ({ set: (n: string, v: string) => jar.set(n, { value: v }), delete: (n: string) => jar.delete(n) }),
}));
const kv = new Map<string, string>();
vi.mock('@/lib/d1/binding', () => ({
  tagCacheDatabase: async () => null,
  snapshotStore: async () => ({ get: async (k: string) => kv.get(k) ?? null, put: async (k: string, v: string) => void kv.set(k, v), delete: async (k: string) => void kv.delete(k) }),
}));

/** Port of the CMS's revalidateWebsite() signing (worker/lib/website.ts). */
const hmac = (secret: string, message: string) => createHmac('sha256', secret).update(message).digest('hex');
function cmsCall(path: string, tags: string[], opts: { ts?: number; secret?: string } = {}) {
  const body = JSON.stringify({ tags, reason: 'publish' });
  const ts = String(opts.ts ?? Math.floor(Date.now() / 1000));
  return new Request(`http://localhost${path}`, {
    method: 'POST',
    body,
    headers: { 'Content-Type': 'application/json', 'X-CMS-Timestamp': ts, 'X-CMS-Signature': hmac(opts.secret ?? SECRET, `${ts}.${body}`) },
  });
}

describe('CMS revalidation on POST /api/revalidate (CMS wire format)', () => {
  beforeEach(() => {
    revalidated.length = 0;
    kv.clear();
    vi.stubEnv('CMS_REVALIDATE_SECRET', SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('dispatches a signed CMS call (X-CMS-Signature) to the CMS handler and maps the CMS tags', async () => {
    const { POST } = await import('@/app/api/revalidate/route');
    const res = await POST(cmsCall('/api/revalidate', ['products', 'product:neutral-product', 'navigation']) as never);
    expect(res.status).toBe(200);
    const json = (await res.json()) as { revalidated: boolean; nextTags: string[]; edgePurged: boolean };
    expect(json.revalidated).toBe(true);
    expect(json.nextTags).toEqual(['product', 'productLinks', 'productPage', 'product:neutral-product', 'navigation', 'footer']);
    expect(revalidated.map((r) => r.tag)).toEqual(['product', 'productLinks', 'productPage', 'product:neutral-product', 'navigation', 'footer']);
    expect(revalidated.every((r) => JSON.stringify(r.profile) === '{"expire":0}')).toBe(true);
    expect(json.edgePurged).toBe(false); // no Cache API in unit tests / on workers.dev
    expect(res.headers.get('cache-control')).toBe('no-store');
  });

  it('tag `redirects` drops the KV redirect map and revalidates no Next tag', async () => {
    kv.set(REDIRECT_KV_KEY, '[]');
    const { POST } = await import('@/app/api/revalidate/route');
    const res = await POST(cmsCall('/api/revalidate', ['redirects']) as never);
    expect(res.status).toBe(200);
    expect(kv.has(REDIRECT_KV_KEY)).toBe(false);
    expect(revalidated).toEqual([]);
  });

  it('refuses a bad signature, a stale timestamp and an unknown tag; a replay is a 409', async () => {
    const { POST } = await import('@/app/api/revalidate/route');
    const now = Math.floor(Date.now() / 1000);
    expect((await POST(cmsCall('/api/revalidate', ['products'], { secret: 'another-secret-0123456789abcdef-xyz' }) as never)).status).toBe(401);
    expect((await POST(cmsCall('/api/revalidate', ['products'], { ts: now - 301 }) as never)).status).toBe(401);
    expect((await POST(cmsCall('/api/revalidate', ['orders']) as never)).status).toBe(400);
    expect(revalidated).toEqual([]);
    const once = cmsCall('/api/revalidate', ['faq'], { ts: now });
    const twice = cmsCall('/api/revalidate', ['faq'], { ts: now });
    expect((await POST(once as never)).status).toBe(200);
    expect((await POST(twice as never)).status).toBe(409); // identical signed request
  });
});

describe('CMS tag vocabulary', () => {
  it('accepts exactly the CMS and website tags', () => {
    for (const t of ['products', 'product:x-y', 'categories', 'category:a', 'navigation', 'pages', 'page:home', 'faq', 'settings', 'offers', 'media', 'redirects', 'product', 'd1']) {
      expect(isAcceptedCmsTag(t), t).toBe(true);
    }
    for (const t of ['orders', 'constructor', 'product:', 'product:a/b', 'users', '__proto__']) expect(isAcceptedCmsTag(t), t).toBe(false);
  });

  it('maps to Next tags (home page for page:home) and flags redirects', () => {
    expect(resolveCmsTags(['page:home', 'pages', 'redirects'])).toEqual({ nextTags: ['homePage', 'page'], redirects: true });
    // One product alone (the CMS kept its slug, categories and visibility): listings + pages showing it.
    expect(resolveCmsTags(['product:x-y']).nextTags).toEqual(['product', 'product:x-y']);
    expect(resolveCmsTags(['product', 'offers']).nextTags).toEqual(['product', 'productLinks', 'productPage', 'announcement']);
    expect(resolveCmsTags(['category:a', 'settings']).nextTags).toEqual(['category', 'siteSettings', 'contactInfo', 'footer', 'announcement']);
  });
});

describe('CMS preview link (/api/preview?path&exp&sig)', () => {
  const now = () => Math.floor(Date.now() / 1000);

  it('verifies the CMS signature format and its limits', () => {
    const exp = now() + 600;
    const ok = (path: string, e = exp, sig = signCmsPreview(SECRET, path, e)) => verifyCmsPreview(SECRET, { path, exp: String(e), sig });
    expect(signCmsPreview(SECRET, '/is', 5)).toBe(hmac(SECRET, 'preview\n/is\n5')); // exactly the CMS's message
    expect(ok('/is/vorur/x')).toMatchObject({ ok: true, path: '/is/vorur/x' });
    expect(ok('/')).toMatchObject({ ok: true });
    expect(ok('/is', now() - 1)).toMatchObject({ ok: false, reason: 'Token expired' });
    expect(ok('/is', now() + 3600)).toMatchObject({ ok: false, reason: 'Token lifetime too long' });
    expect(ok('/is', exp, '0'.repeat(64))).toMatchObject({ ok: false, reason: 'Invalid signature' });
    expect(ok('/studio')).toMatchObject({ ok: false, reason: 'Invalid path' });
    expect(ok('//evil.example')).toMatchObject({ ok: false, reason: 'Invalid path' });
    expect(verifyCmsPreview('short', { path: '/is', exp: String(exp), sig: 'x' })).toMatchObject({ ok: false });
  });

  describe('route', () => {
    beforeEach(() => {
      jar.clear();
      draft = false;
      vi.stubEnv('CONTENT_SOURCE', 'd1');
      vi.stubEnv('PREVIEW_SECRET', SECRET);
    });
    afterEach(() => vi.unstubAllEnvs());

    const open = async (path: string, exp: number, sig: string) => {
      const { GET } = await import('@/app/api/preview/route');
      return GET(new Request(`https://site.example/api/preview?path=${encodeURIComponent(path)}&exp=${exp}&sig=${sig}`));
    };

    it('a signed link enables draft mode and the signed session, noindex + no-store', async () => {
      const exp = now() + 590;
      const res = await open('/is/vorur/x', exp, signCmsPreview(SECRET, '/is/vorur/x', exp));
      expect(res.status).toBe(307);
      expect(res.headers.get('location')).toBe('https://site.example/is/vorur/x');
      expect(res.headers.get('cache-control')).toBe('no-store');
      expect(res.headers.get('x-robots-tag')).toContain('noindex');
      expect(draft).toBe(true);
      expect(verifyPreviewSession(SECRET, jar.get(PREVIEW_SESSION_COOKIE)?.value)).toBe(true);
    });

    it('a forged or expired link is refused (401) and leaves draft mode off', async () => {
      const exp = now() + 590;
      for (const res of [await open('/is', exp, '0'.repeat(64)), await open('/is', now() - 5, signCmsPreview(SECRET, '/is', now() - 5))]) {
        expect(res.status).toBe(401);
        expect(res.headers.get('cache-control')).toBe('no-store');
      }
      expect(draft).toBe(false);
    });
  });
});
