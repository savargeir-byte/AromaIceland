import { contentHash, type ApprovableType } from '@/lib/approval/approval';

/**
 * `d1-v2` approvals: Ed25519 signatures by the CMS (CMS repository docs/SECURITY.md section 6,
 * DECISIONS "d1-v2"). The CMS alone holds the private key (Worker secret APPROVAL_ED25519_JWK); the
 * website holds only the public keys below, so a compromised website cannot create approvals.
 *
 * Stored inside the existing D1 schemes (the `approval_scheme` CHECK constraint cannot change without
 * rebuilding the tables): a d1-v2 approval is a `d1-v1` (or re-signed `sanity-v1`) row whose
 * `approval_signature` reads `d1-v2:<kid>:<base64url signature>`. Signed payload:
 * `d1-v2\n<id>\n<type>\n<contentHash>\n<approvedBy NFC>\n<approvedAt>\n<kid>`; the content hash is the
 * same as d1-v1 (canonical JSON of the substantive projection in `approval_source`).
 *
 * Public keys are not secret: adding one (key rotation) is a reviewed code change. A key is never
 * removed while approvals signed with it are live.
 */
export const APPROVAL_PUBLIC_KEYS: Readonly<Record<string, string>> = {
  'ed1-2026-12': '7VoO9XQlm6Ynt_lqbNtoDZ7x55RvV9ijYRsJdpJ_4Ko',
};

export const D1_V2_SIGNATURE = /^d1-v2:([a-z0-9-]{1,32}):([A-Za-z0-9_-]{86})$/;

export const d1V2Payload = (p: { id: string; type: ApprovableType; contentHash: string; approvedBy: string; approvedAt: string; kid: string }): string =>
  ['d1-v2', p.id, p.type, p.contentHash, p.approvedBy.normalize('NFC'), p.approvedAt, p.kid].join('\n');

const fromBase64Url = (s: string): Uint8Array<ArrayBuffer> => {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
};

const keys = new Map<string, Promise<CryptoKey>>();
const publicKey = (kid: string, keySet: Readonly<Record<string, string>>): Promise<CryptoKey> | null => {
  const x = keySet[kid];
  if (!x) return null;
  const id = `${kid}:${x}`;
  let key = keys.get(id);
  if (!key) {
    key = crypto.subtle.importKey('raw', fromBase64Url(x), { name: 'Ed25519' }, false, ['verify']);
    keys.set(id, key);
  }
  return key;
};

/**
 * Verified signatures, per isolate: a catalog read checks every public product, so each signature is
 * verified once per isolate rather than on every re-render (Worker CPU, P0 2026-12-10).
 */
const verified = new Map<string, boolean>();
const MAX_REMEMBERED = 5000;

export async function verifyD1V2Approval(args: {
  id: string;
  type: ApprovableType;
  source: Record<string, unknown>;
  approval: { contentHash?: string; approvedBy?: string; approvedAt?: string; signature?: string };
  keySet?: Readonly<Record<string, string>>;
}): Promise<boolean> {
  const { contentHash: hash, approvedBy, approvedAt, signature } = args.approval;
  if (!hash || !approvedBy || !approvedAt || !signature) return false;
  const m = D1_V2_SIGNATURE.exec(signature);
  if (!m) return false;
  if (contentHash(args.type, args.source) !== hash) return false;
  const kid = m[1]!;
  const payload = d1V2Payload({ id: args.id, type: args.type, contentHash: hash, approvedBy, approvedAt, kid });
  const memo = `${signature}\n${payload}`;
  const known = verified.get(memo);
  if (known !== undefined) return known;
  let ok = false;
  try {
    const key = publicKey(kid, args.keySet ?? APPROVAL_PUBLIC_KEYS);
    ok = key ? await crypto.subtle.verify({ name: 'Ed25519' }, await key, fromBase64Url(m[2]!), new TextEncoder().encode(payload)) : false;
  } catch {
    ok = false;
  }
  if (verified.size >= MAX_REMEMBERED) verified.clear();
  verified.set(memo, ok);
  return ok;
}
