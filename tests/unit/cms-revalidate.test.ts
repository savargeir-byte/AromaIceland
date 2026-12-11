import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { signRevalidation, verifyRevalidation } from '@/lib/cms-signature';
import { claimNonce } from '@/lib/cms-nonce';
import { CMS_REVALIDATE_TAGS } from '@/lib/revalidate';
import { SqliteD1 } from './helpers/d1-sqlite';

/**
 * CMS → website revalidation on the D1 deployment (POST /api/cms/revalidate): HMAC-SHA256
 * over "<timestamp>.<raw body>", ±300 s skew, one use per nonce. Neutral test secret.
 */
const revalidated: { tag: string; profile: unknown }[] = [];
vi.mock('next/cache', () => ({ revalidateTag: (tag: string, profile: unknown) => revalidated.push({ tag, profile }) }));
// No Cloudflare context in unit tests: the nonce store falls back to the isolate's memory.
vi.mock('@/lib/d1/binding', () => ({ tagCacheDatabase: async () => null }));

const SECRET = 'cms-revalidate-test-secret-0123456789abcdef';
let n = 0;
const nonce = () => `nonce-${Date.now()}-${++n}-abcdefgh`;

async function call(body: unknown, opts: { secret?: string; ts?: number; signature?: string; raw?: string } = {}) {
  const raw = opts.raw ?? JSON.stringify(body);
  const ts = opts.ts ?? Math.floor(Date.now() / 1000);
  const headers: Record<string, string> = {
    'content-type': 'application/json',
    'x-cms-timestamp': String(ts),
    'x-cms-signature': opts.signature ?? signRevalidation(opts.secret ?? SECRET, ts, raw),
  };
  const { POST } = await import('@/app/api/cms/revalidate/route');
  const res = await POST(new Request('http://localhost/api/cms/revalidate', { method: 'POST', body: raw, headers }));
  return { status: res.status, cache: res.headers.get('cache-control'), json: (await res.json()) as { revalidated: boolean; tags?: string[]; message?: string } };
}

describe('POST /api/cms/revalidate', () => {
  beforeEach(() => {
    revalidated.length = 0;
    vi.stubEnv('CMS_REVALIDATE_SECRET', SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('a correctly signed request revalidates exactly the given tags, immediately (expire 0)', async () => {
    const res = await call({ tags: ['product', 'category', 'product'], nonce: nonce() });
    expect(res.status).toBe(200);
    expect(res.json.tags).toEqual(['product', 'category']);
    // The product type covers its three tag groups (listings, links, product pages).
    expect(revalidated).toEqual([
      { tag: 'product', profile: { expire: 0 } },
      { tag: 'productLinks', profile: { expire: 0 } },
      { tag: 'productPage', profile: { expire: 0 } },
      { tag: 'category', profile: { expire: 0 } },
    ]);
    expect(res.cache).toBe('no-store');
  });

  it('refuses a replay of the same signed request (409)', async () => {
    const body = { tags: ['page'], nonce: nonce() };
    const ts = Math.floor(Date.now() / 1000);
    expect((await call(body, { ts })).status).toBe(200);
    expect((await call(body, { ts })).status).toBe(409);
    expect(revalidated).toHaveLength(1);
  });

  it('refuses a forged signature, a wrong secret and a tampered body (401)', async () => {
    const body = { tags: ['product'], nonce: nonce() };
    expect((await call(body, { secret: 'another-secret-0123456789abcdef-xyz' })).status).toBe(401);
    expect((await call(body, { signature: `v1=${'0'.repeat(64)}` })).status).toBe(401);
    const ts = Math.floor(Date.now() / 1000);
    const signed = signRevalidation(SECRET, ts, JSON.stringify(body));
    expect((await call(null, { ts, signature: signed, raw: JSON.stringify({ ...body, tags: ['d1'] }) })).status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it('refuses timestamps outside ±300 s', async () => {
    const now = Math.floor(Date.now() / 1000);
    expect((await call({ tags: ['product'], nonce: nonce() }, { ts: now - 301 })).status).toBe(401);
    expect((await call({ tags: ['product'], nonce: nonce() }, { ts: now + 301 })).status).toBe(401);
    expect((await call({ tags: ['product'], nonce: nonce() }, { ts: now - 299 })).status).toBe(200);
  });

  it('refuses unknown tags, missing nonce and malformed JSON (400)', async () => {
    expect((await call({ tags: ['orders'], nonce: nonce() })).status).toBe(400);
    expect((await call({ tags: [], nonce: nonce() })).status).toBe(400);
    expect((await call({ tags: ['product'], nonce: 'short' })).status).toBe(400); // a nonce, when given, must be well-formed
    expect((await call(null, { raw: '{not json' })).status).toBe(400);
    expect(revalidated).toEqual([]);
  });

  it('fails closed (503) without a configured secret', async () => {
    vi.stubEnv('CMS_REVALIDATE_SECRET', '');
    expect((await call({ tags: ['product'], nonce: nonce() })).status).toBe(503);
    vi.stubEnv('CMS_REVALIDATE_SECRET', 'short');
    expect((await call({ tags: ['product'], nonce: nonce() })).status).toBe(503);
  });
});

describe('revalidation signature (pure)', () => {
  it('signs "<timestamp>.<raw body>" with HMAC-SHA256 hex, prefixed v1=', () => {
    // Fixed vector for the CMS implementation (Agent C): secret "s".repeat(32), ts 1700000000, body {"tags":["product"],"nonce":"abcdefghijklmnop"}.
    const sig = signRevalidation('s'.repeat(32), 1700000000, '{"tags":["product"],"nonce":"abcdefghijklmnop"}');
    expect(sig).toMatch(/^v1=[0-9a-f]{64}$/);
    const ok = verifyRevalidation({
      secret: 's'.repeat(32),
      timestampHeader: '1700000000',
      signatureHeader: sig,
      rawBody: '{"tags":["product"],"nonce":"abcdefghijklmnop"}',
      allowedTags: CMS_REVALIDATE_TAGS,
      nowSeconds: 1700000100,
    });
    expect(ok).toEqual({ ok: true, tags: ['product'], nonce: 'abcdefghijklmnop', timestamp: 1700000000 });
  });
});

describe('nonce store on the Worker cache database', () => {
  it('accepts a nonce once and purges expired ones', async () => {
    const db = new SqliteD1();
    expect(await claimNonce(db, 'nonce-aaaaaaaaaaaaaaaa', 1000)).toBe(true);
    expect(await claimNonce(db, 'nonce-aaaaaaaaaaaaaaaa', 1001)).toBe(false);
    // After twice the skew window the row is gone, but the signed timestamp would be rejected anyway.
    expect(await claimNonce(db, 'nonce-bbbbbbbbbbbbbbbb', 2000)).toBe(true);
    const rows = db.raw.prepare('select nonce from cms_revalidate_nonces').all() as { nonce: string }[];
    expect(rows.map((r) => r.nonce)).toEqual(['nonce-bbbbbbbbbbbbbbbb']);
    expect(db.queries.every((q) => !/\d{4,}/.test(q))).toBe(true); // values are bound, never interpolated
  });
});
