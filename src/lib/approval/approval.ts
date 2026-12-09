import { createHash, createHmac, timingSafeEqual } from 'node:crypto';

/**
 * Server-side approval enforcement.
 *
 * Studio UI restrictions (read-only fields for non-administrators) are a
 * convenience only: anyone with write access to the dataset could set
 * `approvalStatus` through the API. The website therefore trusts an approval
 * only when ALL of the following hold, checked on the server at read time:
 *
 *  1. The document carries an `approval` record { contentHash, approvedBy,
 *     approvedAt, signature }.
 *  2. `signature` is a valid HMAC-SHA256 (APPROVAL_SIGNING_SECRET, held only by
 *     the Next.js server) over the document id, type, content hash, approver and
 *     time. Editors cannot forge it: the secret never reaches Sanity or browsers.
 *  3. `contentHash` equals the hash of the document's CURRENT substantive
 *     fields. Any substantive edit after approval invalidates the approval, so
 *     the record disappears from the site (products) or reverts to a draft
 *     notice (legal pages) until an administrator approves it again.
 *
 * Signatures are only created by POST /api/approval after the caller has been
 * verified as a Sanity project administrator.
 */

export type ApprovableType = 'product' | 'page';

/**
 * Fields whose change requires renewed approval: what the product IS and what it
 * COSTS (text, slug, images, categories incl. the primary one, price and the whole
 * sale – price, switch and window – and SEO).
 *
 * Operational flags are deliberately NOT included, so the owner can change them
 * without re-approval: `availability` (in stock / sold out), `isNew`, `featured`,
 * `hidden` and `archived` (both can only REMOVE a product from the site),
 * `publishedAt` (sort order) and the review note.
 *
 * Fields added later stay backwards compatible: canonicalJson drops null/undefined,
 * so documents without the new fields hash exactly as before and existing
 * approvals stay valid until one of the fields is actually set.
 * Mirrored by APPROVAL_PROJECTION in src/lib/content/sanity-provider.ts.
 */
export const SUBSTANTIVE_FIELDS: Record<ApprovableType, readonly string[]> = {
  product: [
    'title',
    'slug',
    'shortDescription',
    'description',
    'categories',
    'primaryCategory',
    'details',
    'price',
    'salePrice',
    'onSale',
    'saleStart',
    'saleEnd',
    'images',
    'seo',
  ],
  page: ['key', 'title', 'intro', 'body', 'isLegal', 'seo'],
};

/** Presentation-only keys ignored when hashing (Sanity array keys, image crop/hotspot, weak flags). */
const IGNORED_KEYS = new Set(['_key', '_weak', 'hotspot', 'crop', '_updatedAt', '_rev', '_createdAt']);

export interface ApprovalRecord {
  contentHash: string;
  approvedBy: string;
  approvedAt: string;
  signature: string;
}

/** Deterministic JSON: sorted keys, no null/undefined, ignored keys removed, strings NFC-normalised. */
export function canonicalJson(value: unknown): string {
  const norm = (v: unknown): unknown => {
    if (v === null || v === undefined) return undefined;
    if (typeof v === 'string') return v.normalize('NFC');
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) throw new Error('Non-finite number in approval content');
      return v;
    }
    if (typeof v === 'boolean') return v;
    if (Array.isArray(v)) return v.map((x) => norm(x) ?? null);
    if (typeof v === 'object') {
      const out: Record<string, unknown> = {};
      for (const k of Object.keys(v as object).sort()) {
        if (IGNORED_KEYS.has(k)) continue;
        const n = norm((v as Record<string, unknown>)[k]);
        if (n !== undefined) out[k] = n;
      }
      return out;
    }
    throw new Error(`Unsupported value type in approval content: ${typeof v}`);
  };
  return JSON.stringify(norm(value) ?? null);
}

export function pickSubstantive(type: ApprovableType, doc: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const f of SUBSTANTIVE_FIELDS[type]) out[f] = doc[f];
  // An unset sale switch means "on" (offers entered before the switch existed keep
  // working), so `onSale: true` is the same content as no value: hash them alike.
  // Switching it on explicitly therefore keeps an approval; switching it OFF changes it.
  if (type === 'product' && out.onSale === true) delete out.onSale;
  return out;
}

export function contentHash(type: ApprovableType, doc: Record<string, unknown>): string {
  return createHash('sha256').update(`${type}\n${canonicalJson(pickSubstantive(type, doc))}`, 'utf8').digest('hex');
}

/** Published document id (drafts / versions share the approval of the published id). */
export function publishedId(id: string): string {
  return id.replace(/^drafts\./, '').replace(/^versions\.[^.]+\./, '');
}

function signingPayload(p: { documentId: string; documentType: ApprovableType; contentHash: string; approvedBy: string; approvedAt: string }) {
  return ['v1', publishedId(p.documentId), p.documentType, p.contentHash, p.approvedBy.normalize('NFC'), p.approvedAt].join('\n');
}

export function signApproval(
  secret: string,
  p: { documentId: string; documentType: ApprovableType; contentHash: string; approvedBy: string; approvedAt: string },
): string {
  if (secret.length < 32) throw new Error('APPROVAL_SIGNING_SECRET must be at least 32 characters');
  return createHmac('sha256', secret).update(signingPayload(p), 'utf8').digest('hex');
}

export type ApprovalVerdict =
  | { valid: true }
  | { valid: false; reason: 'missing' | 'bad-signature' | 'content-changed' | 'no-secret' };

export function verifyApproval(args: {
  secret: string | undefined;
  documentId: string;
  documentType: ApprovableType;
  doc: Record<string, unknown>;
  approval: Partial<ApprovalRecord> | null | undefined;
}): ApprovalVerdict {
  const { secret, approval } = args;
  if (!secret) return { valid: false, reason: 'no-secret' };
  if (!approval?.signature || !approval.contentHash || !approval.approvedBy || !approval.approvedAt) {
    return { valid: false, reason: 'missing' };
  }
  const expected = signApproval(secret, {
    documentId: args.documentId,
    documentType: args.documentType,
    contentHash: approval.contentHash,
    approvedBy: approval.approvedBy,
    approvedAt: approval.approvedAt,
  });
  const a = Buffer.from(expected, 'hex');
  const b = Buffer.from(/^[0-9a-f]{64}$/.test(approval.signature) ? approval.signature : '', 'hex');
  if (a.length !== b.length || !timingSafeEqual(a, b)) return { valid: false, reason: 'bad-signature' };
  if (contentHash(args.documentType, args.doc) !== approval.contentHash) return { valid: false, reason: 'content-changed' };
  return { valid: true };
}

/** Create a complete approval record for the current document content. */
export function createApproval(args: {
  secret: string;
  documentId: string;
  documentType: ApprovableType;
  doc: Record<string, unknown>;
  approvedBy: string;
  now?: Date;
}): ApprovalRecord {
  const hash = contentHash(args.documentType, args.doc);
  const approvedAt = (args.now ?? new Date()).toISOString();
  return {
    contentHash: hash,
    approvedBy: args.approvedBy,
    approvedAt,
    signature: signApproval(args.secret, {
      documentId: args.documentId,
      documentType: args.documentType,
      contentHash: hash,
      approvedBy: args.approvedBy,
      approvedAt,
    }),
  };
}
