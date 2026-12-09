import { encodeSignatureHeader, SIGNATURE_HEADER_NAME } from '@sanity/webhook';
import type { NextRequest } from 'next/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The real /api/revalidate handler with a locally signed Sanity webhook. Neutral test
 * secret, no network, no dataset: only `revalidateTag` is replaced to record the tags.
 */
const revalidated: string[] = [];
vi.mock('next/cache', () => ({ revalidateTag: (tag: string) => revalidated.push(tag) }));

const SECRET = 'test-webhook-secret-0123456789';

async function call(payload: unknown, opts: { secret?: string; signature?: string } = {}) {
  const body = JSON.stringify(payload);
  const signature = opts.signature ?? (await encodeSignatureHeader(body, Date.now(), opts.secret ?? SECRET));
  const req = new Request('http://localhost/api/revalidate', { method: 'POST', body, headers: { 'content-type': 'application/json', [SIGNATURE_HEADER_NAME]: signature } });
  const { POST } = await import('@/app/api/revalidate/route');
  const res = await POST(req as NextRequest);
  return { status: res.status, json: (await res.json()) as { revalidated: boolean; tags?: string[]; message?: string } };
}

describe('/api/revalidate (signed Sanity webhook)', () => {
  beforeEach(() => {
    revalidated.length = 0;
    vi.stubEnv('SANITY_REVALIDATE_SECRET', SECRET);
    vi.stubEnv('APPROVAL_SIGNING_SECRET', '');
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  // Real timers: the handler waits 3 s for Content Lake consistency before revalidating.
  it('a correctly signed published change revalidates only the tags of that type', { timeout: 15_000 }, async () => {
    const res = await call({ _type: 'product', _id: 'product-neutral' });
    expect(res.status).toBe(200);
    expect(res.json.revalidated).toBe(true);
    expect(res.json.tags).toContain('product');
    expect(revalidated).toEqual(res.json.tags);
  });

  it('a draft save is accepted but changes nothing on the public site', async () => {
    const res = await call({ _type: 'product', _id: 'drafts.product-neutral' });
    expect(res.status).toBe(200);
    expect(res.json.revalidated).toBe(false);
    expect(revalidated).toEqual([]);
  });

  it('a wrong secret or a forged signature is refused (401), nothing revalidated', async () => {
    expect((await call({ _type: 'product', _id: 'p' }, { secret: 'another-secret-9876543210' })).status).toBe(401);
    expect((await call({ _type: 'product', _id: 'p' }, { signature: 't=1,v1=forged' })).status).toBe(401);
    expect(revalidated).toEqual([]);
  });

  it('a signed payload without a valid _type is a 400', async () => {
    expect((await call({ _id: 'p' })).status).toBe(400);
    expect((await call({ _type: '../../etc', _id: 'p' })).status).toBe(400);
  });

  it('fails closed (503) when no secret is configured', async () => {
    vi.stubEnv('SANITY_REVALIDATE_SECRET', '');
    expect((await call({ _type: 'product', _id: 'p' })).status).toBe(503);
    expect(revalidated).toEqual([]);
  });
});
