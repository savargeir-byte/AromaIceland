import { createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Signed requests from the Aroma Iceland CMS (Worker `aromaiceland-cms`) to the website.
 * Pure (no Next.js imports) so it can be unit-tested and shared with the CMS docs.
 *
 * 1. Revalidation: POST /api/cms/revalidate
 *      X-CMS-Timestamp: <unix seconds>
 *      X-CMS-Signature: v1=<hex HMAC-SHA256(CMS_REVALIDATE_SECRET, "<timestamp>.<raw body>")>
 *      Content-Type: application/json
 *      body: {"tags":["product","category"],"nonce":"<unique id, 16-128 chars [A-Za-z0-9_-]>"}
 *    Accepted within ±300 s of the website's clock; each nonce is accepted once.
 *
 * 2. Draft preview: GET /api/cms/preview?token=<token>
 *      token = "v1.<exp>.<nonce>.<b64url path>.<hex HMAC-SHA256(PREVIEW_SECRET, "v1.<exp>.<nonce>.<b64url path>")>"
 *      exp   = unix seconds, at most 600 s ahead; path = site-relative path to open, e.g. /is/vorur/x
 */

export const REVALIDATE_MAX_SKEW_SECONDS = 300;
export const PREVIEW_TOKEN_MAX_SECONDS = 600;
/** How long an enabled preview session lasts in the browser. */
export const PREVIEW_SESSION_SECONDS = 3600;

const NONCE_PATTERN = /^[A-Za-z0-9_-]{16,128}$/;
const TAG_PATTERN = /^[A-Za-z0-9_.:-]{1,64}$/;

export function hmacHex(secret: string, message: string): string {
  return createHmac('sha256', secret).update(message, 'utf8').digest('hex');
}

/** Constant-time comparison of two hex digests. */
export function safeEqualHex(expected: string, given: string): boolean {
  if (!/^[0-9a-f]{64}$/.test(given)) return false;
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(given, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

export function signRevalidation(secret: string, timestamp: number | string, rawBody: string): string {
  return `v1=${hmacHex(secret, `${timestamp}.${rawBody}`)}`;
}

export type RevalidationVerdict =
  | { ok: true; tags: string[]; nonce: string; timestamp: number }
  | { ok: false; status: 400 | 401; reason: string };

/**
 * Verifies signature, clock skew and payload shape. Replay protection (one use per
 * nonce) is the caller's job because it needs storage.
 */
export function verifyRevalidation(args: {
  secret: string;
  timestampHeader: string | null;
  signatureHeader: string | null;
  rawBody: string;
  allowedTags: ReadonlySet<string>;
  nowSeconds?: number;
}): RevalidationVerdict {
  const now = args.nowSeconds ?? Math.floor(Date.now() / 1000);
  const ts = Number(args.timestampHeader);
  if (!args.timestampHeader || !Number.isInteger(ts)) return { ok: false, status: 401, reason: 'Missing or invalid timestamp' };
  if (Math.abs(now - ts) > REVALIDATE_MAX_SKEW_SECONDS) return { ok: false, status: 401, reason: 'Timestamp outside the allowed window' };
  const given = args.signatureHeader?.trim().match(/^v1=([0-9a-f]{64})$/)?.[1];
  if (!given || !safeEqualHex(hmacHex(args.secret, `${args.timestampHeader}.${args.rawBody}`), given)) {
    return { ok: false, status: 401, reason: 'Invalid signature' };
  }
  let body: unknown;
  try {
    body = JSON.parse(args.rawBody);
  } catch {
    return { ok: false, status: 400, reason: 'Invalid JSON body' };
  }
  const { tags, nonce } = (body ?? {}) as { tags?: unknown; nonce?: unknown };
  if (typeof nonce !== 'string' || !NONCE_PATTERN.test(nonce)) return { ok: false, status: 400, reason: 'Invalid nonce' };
  if (!Array.isArray(tags) || tags.length === 0 || tags.length > 20) return { ok: false, status: 400, reason: 'tags must be a non-empty array (max 20)' };
  if (!tags.every((t): t is string => typeof t === 'string' && TAG_PATTERN.test(t) && args.allowedTags.has(t))) {
    return { ok: false, status: 400, reason: 'Unknown tag' };
  }
  return { ok: true, tags: [...new Set(tags)], nonce, timestamp: ts };
}

const b64url = (s: string) => Buffer.from(s, 'utf8').toString('base64url');
const fromB64url = (s: string) => Buffer.from(s, 'base64url').toString('utf8');

/** Only same-site, locale-prefixed paths may be previewed (no open redirect). */
export function safePreviewPath(path: string): string | null {
  if (!/^\/(is|en)(\/[^\s?#]*)?$/.test(path) || path.includes('//') || path.includes('\\') || path.includes('..')) return null;
  return path;
}

export function createPreviewToken(secret: string, args: { path: string; nonce: string; exp: number }): string {
  const unsigned = `v1.${args.exp}.${args.nonce}.${b64url(args.path)}`;
  return `${unsigned}.${hmacHex(secret, unsigned)}`;
}

export type PreviewVerdict = { ok: true; path: string; exp: number } | { ok: false; reason: string };

export function verifyPreviewToken(secret: string, token: string | null, nowSeconds = Math.floor(Date.now() / 1000)): PreviewVerdict {
  if (!secret || secret.length < 32) return { ok: false, reason: 'Preview is not configured' };
  const parts = token?.split('.') ?? [];
  if (parts.length !== 5 || parts[0] !== 'v1') return { ok: false, reason: 'Malformed token' };
  const [, expRaw, nonce, pathB64, sig] = parts as [string, string, string, string, string];
  if (!safeEqualHex(hmacHex(secret, `v1.${expRaw}.${nonce}.${pathB64}`), sig)) return { ok: false, reason: 'Invalid signature' };
  const exp = Number(expRaw);
  if (!Number.isInteger(exp) || exp <= nowSeconds) return { ok: false, reason: 'Token expired' };
  if (exp - nowSeconds > PREVIEW_TOKEN_MAX_SECONDS) return { ok: false, reason: 'Token lifetime too long' };
  if (!NONCE_PATTERN.test(nonce)) return { ok: false, reason: 'Invalid nonce' };
  const path = safePreviewPath(fromB64url(pathB64));
  if (!path) return { ok: false, reason: 'Invalid path' };
  return { ok: true, path, exp };
}

/**
 * Value of the preview session cookie set next to Next.js' draft-mode cookie:
 * "<exp>.<hex HMAC(PREVIEW_SECRET, 'session.<exp>')>". The D1 provider reads drafts only
 * while draft mode is on AND this cookie is valid, so a session ends after an hour even
 * if the browser keeps the draft-mode cookie.
 */
export function createPreviewSession(secret: string, exp: number): string {
  return `${exp}.${hmacHex(secret, `session.${exp}`)}`;
}

export function verifyPreviewSession(secret: string, value: string | undefined, nowSeconds = Math.floor(Date.now() / 1000)): boolean {
  if (!secret || secret.length < 32 || !value) return false;
  const [expRaw, sig] = value.split('.');
  const exp = Number(expRaw);
  if (!sig || !Number.isInteger(exp) || exp <= nowSeconds || exp - nowSeconds > PREVIEW_SESSION_SECONDS) return false;
  return safeEqualHex(hmacHex(secret, `session.${exp}`), sig);
}

export const PREVIEW_SESSION_COOKIE = 'aroma_cms_preview';
