import { contentHash, verifyApproval, type ApprovableType } from '@/lib/approval/approval';
import { verifyD1V1Approval } from './approval-d1v1';
import { D1_V2_SIGNATURE, verifyD1V2Approval } from './approval-d1v2';

/**
 * Server-side approval gate of the D1 provider (publication safeguard).
 *
 * The SQL views (`public_products`, db/migrations/0004) already require published, not
 * archived/hidden/restricted, approved, a complete approval record and
 * `substantive_hash = approval_content_hash`. SQLite cannot compute the HMAC, so the website
 * additionally verifies the signature here, per `approval_scheme`:
 *
 *  - `sanity-v1`  migrated Sanity approvals: the website's existing verifier
 *                 (src/lib/approval/approval.ts) over the verbatim Sanity-shaped `approval_source`.
 *  - `d1-v1`      approvals signed by the CMS (docs/SECURITY.md in the CMS repository).
 *  - `d1-v2`      Ed25519 approvals by the CMS, verified with public keys only (./approval-d1v2.ts),
 *                 recognised by their signature format inside `d1-v1` / `sanity-v1` rows; they do not
 *                 need APPROVAL_SIGNING_SECRET.
 *  - `repository` records approved in the reviewed git catalog before the migration; no
 *                 signature (the repository catalog was published that way), but the content hash of
 *                 `approval_source` must match.
 *  - anything else fails closed (not public).
 *
 * Without APPROVAL_SIGNING_SECRET: nothing signed passes in production; outside production
 * the SQL rule alone is used with a warning (same rule as the Sanity provider).
 */
export interface ApprovalColumns {
  id: string;
  approval_scheme: string | null;
  approval_content_hash: string | null;
  approval_signature: string | null;
  /** d1-v2 Ed25519 signature (CMS migration 0009); absent on databases before it. */
  approval_signature_v2?: string | null;
  approved_by: string | null;
  approved_at: string | null;
  approval_source: string | null;
}

export interface GateOptions {
  secret: string;
  production: boolean;
  /** Draft preview: unapproved records are shown (flagged), never on the public site. */
  preview: boolean;
}

let warnedNoSecret = false;

export async function passesD1ApprovalGate(type: ApprovableType, row: ApprovalColumns, opts: GateOptions): Promise<boolean> {
  if (opts.preview) return true;
  const scheme = row.approval_scheme;
  const source = parseSource(row.approval_source);
  if (scheme === 'repository') {
    // Approved in the reviewed git catalog (products only): no signature, but the approved content
    // must still match its hash (db/SCHEMA.md). Never for pages.
    return type === 'product' && source !== null && row.approval_content_hash !== null && contentHash(type, source) === row.approval_content_hash;
  }
  if (scheme !== 'sanity-v1' && scheme !== 'd1-v1') return false; // unknown or missing scheme: fail closed
  const approval = {
    contentHash: row.approval_content_hash ?? undefined,
    approvedBy: row.approved_by ?? undefined,
    approvedAt: row.approved_at ?? undefined,
    signature: row.approval_signature ?? undefined,
  };
  // d1-v2 decides whenever present (no shared secret needed); a present but invalid one fails closed.
  if (row.approval_signature_v2) {
    return source !== null && D1_V2_SIGNATURE.test(row.approval_signature_v2) && verifyD1V2Approval({ id: row.id, type, source, approval: { ...approval, signature: row.approval_signature_v2 } });
  }
  if (!opts.secret) {
    if (opts.production) return false;
    if (!warnedNoSecret) {
      warnedNoSecret = true;
      console.warn('[approval] APPROVAL_SIGNING_SECRET not set – using the D1 approval status only (not production).');
    }
    return true;
  }
  if (!source) return false;
  if (scheme === 'sanity-v1') {
    return verifyApproval({ secret: opts.secret, documentId: row.id, documentType: type, doc: source, approval }).valid;
  }
  return verifyD1V1Approval({ secret: opts.secret, id: row.id, type, source, approval });
}

function parseSource(raw: string | null): Record<string, unknown> | null {
  try {
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}
