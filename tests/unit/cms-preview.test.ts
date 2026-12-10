import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  createPreviewSession,
  createPreviewToken,
  PREVIEW_SESSION_COOKIE,
  safePreviewPath,
  verifyPreviewSession,
  verifyPreviewToken,
} from '@/lib/cms-signature';

/** Signed CMS draft preview on the D1 deployment (GET /api/cms/preview). Neutral test secret. */
const SECRET = 'preview-test-secret-0123456789abcdefghij';
const now = () => Math.floor(Date.now() / 1000);

const jar = new Map<string, { value: string; opts: Record<string, unknown> }>();
let draftEnabled = false;
vi.mock('next/headers', () => ({
  draftMode: async () => ({ isEnabled: draftEnabled, enable: () => (draftEnabled = true), disable: () => (draftEnabled = false) }),
  cookies: async () => ({
    set: (name: string, value: string, opts: Record<string, unknown>) => jar.set(name, { value, opts }),
    delete: (name: string) => jar.delete(name),
  }),
}));

async function open(token: string | null) {
  const { GET } = await import('@/app/api/cms/preview/route');
  const url = new URL('https://aromaiceland-web.example/api/cms/preview');
  if (token !== null) url.searchParams.set('token', token);
  return GET(new Request(url));
}

describe('GET /api/cms/preview', () => {
  beforeEach(() => {
    jar.clear();
    draftEnabled = false;
    vi.stubEnv('CONTENT_SOURCE', 'd1');
    vi.stubEnv('PREVIEW_SECRET', SECRET);
  });
  afterEach(() => vi.unstubAllEnvs());

  it('a valid short-lived token enables draft mode, sets a signed session cookie and redirects (no-store, noindex)', async () => {
    const res = await open(createPreviewToken(SECRET, { path: '/is/vorur/neutral-product', nonce: 'nonce-1234567890abcdef', exp: now() + 120 }));
    expect(res.status).toBe(307);
    expect(res.headers.get('location')).toBe('https://aromaiceland-web.example/is/vorur/neutral-product');
    expect(res.headers.get('cache-control')).toBe('no-store');
    expect(res.headers.get('x-robots-tag')).toContain('noindex');
    expect(draftEnabled).toBe(true);
    const session = jar.get(PREVIEW_SESSION_COOKIE)!;
    expect(session.opts).toMatchObject({ httpOnly: true, secure: true, sameSite: 'lax' });
    expect(verifyPreviewSession(SECRET, session.value)).toBe(true);
  });

  it('refuses forged, expired, too long-lived and missing tokens (401), draft mode stays off', async () => {
    const good = createPreviewToken(SECRET, { path: '/is', nonce: 'nonce-1234567890abcdef', exp: now() + 60 });
    const forged = good.replace(/.$/, (c) => (c === '0' ? '1' : '0'));
    const otherSecret = createPreviewToken('x'.repeat(40), { path: '/is', nonce: 'nonce-1234567890abcdef', exp: now() + 60 });
    const expired = createPreviewToken(SECRET, { path: '/is', nonce: 'nonce-1234567890abcdef', exp: now() - 1 });
    const tooLong = createPreviewToken(SECRET, { path: '/is', nonce: 'nonce-1234567890abcdef', exp: now() + 3600 });
    for (const token of [forged, otherSecret, expired, tooLong, 'v1.1.2.3.4', '', null]) {
      const res = await open(token);
      expect(res.status).toBe(401);
      expect(res.headers.get('cache-control')).toBe('no-store');
    }
    expect(draftEnabled).toBe(false);
    expect(jar.size).toBe(0);
  });

  it('never redirects off-site, even with a validly signed token', async () => {
    for (const path of ['https://evil.example/', '//evil.example', '/is/../../x', '/de/x', '/is\\x']) {
      const res = await open(createPreviewToken(SECRET, { path, nonce: 'nonce-1234567890abcdef', exp: now() + 60 }));
      expect(res.status).toBe(401);
    }
  });

  it('is unavailable without a secret (503) and on the Sanity deployments (404)', async () => {
    const token = createPreviewToken(SECRET, { path: '/is', nonce: 'nonce-1234567890abcdef', exp: now() + 60 });
    vi.stubEnv('PREVIEW_SECRET', '');
    expect((await open(token)).status).toBe(503);
    vi.stubEnv('PREVIEW_SECRET', SECRET);
    vi.stubEnv('CONTENT_SOURCE', 'local');
    expect((await open(token)).status).toBe(404);
  });
});

describe('preview token and session (pure)', () => {
  it('round-trips and rejects tampering', () => {
    const exp = 1_700_000_300;
    const token = createPreviewToken(SECRET, { path: '/en/products/x', nonce: 'nonce-1234567890abcdef', exp });
    expect(verifyPreviewToken(SECRET, token, 1_700_000_000)).toEqual({ ok: true, path: '/en/products/x', exp });
    const parts = token.split('.');
    parts[3] = Buffer.from('/en/offers').toString('base64url');
    expect(verifyPreviewToken(SECRET, parts.join('.'), 1_700_000_000).ok).toBe(false);
  });

  it('sessions last at most an hour and must be signed', () => {
    const t = 1_700_000_000;
    expect(verifyPreviewSession(SECRET, createPreviewSession(SECRET, t + 3600), t)).toBe(true);
    expect(verifyPreviewSession(SECRET, createPreviewSession(SECRET, t + 7200), t)).toBe(false);
    expect(verifyPreviewSession(SECRET, createPreviewSession(SECRET, t - 1), t)).toBe(false);
    expect(verifyPreviewSession(SECRET, `${t + 60}.${'a'.repeat(64)}`, t)).toBe(false);
    expect(verifyPreviewSession(SECRET, undefined, t)).toBe(false);
  });

  it('only locale-prefixed site paths are previewable', () => {
    expect(safePreviewPath('/is')).toBe('/is');
    expect(safePreviewPath('/en/products/a-b')).toBe('/en/products/a-b');
    expect(safePreviewPath('/is?x=1')).toBeNull();
    expect(safePreviewPath('/api/cms/revalidate')).toBeNull();
  });
});
