import { describe, expect, it } from 'vitest';
import { canonicalJson, contentHash, createApproval, publishedId, signApproval, verifyApproval } from '@/lib/approval/approval';
import { handleApprovalRequest, type ApprovalDeps } from '@/lib/approval/handler';
import { passesApprovalGate } from '@/lib/content/sanity-provider';

const SECRET = 's'.repeat(40);
const product = {
  _id: 'prod-1',
  _type: 'product',
  title: { is: 'Kerti', en: 'Candle' },
  slug: { _type: 'slug', current: 'kerti' },
  shortDescription: { is: 'Stutt', en: 'Short' },
  price: 4900,
  categories: [{ _type: 'reference', _ref: 'cat-1', _key: 'k1' }],
  images: [{ _type: 'accessibleImage', _key: 'i1', asset: { _ref: 'image-abc' }, alt: { is: 'Mynd' }, hotspot: { x: 0.5, y: 0.5 } }],
  availability: 'in_stock',
  featured: false,
};

describe('canonical hashing', () => {
  it('is independent of key order, array keys, crop/hotspot and nulls', () => {
    const a = canonicalJson({ b: 1, a: [{ _key: 'x', v: 'á' }], c: null, hotspot: { x: 1 } });
    const b = canonicalJson({ a: [{ v: 'á', _key: 'y' }], b: 1 });
    expect(a).toBe(b); // NFC normalisation: precomposed á === a + combining acute
  });
  it('ignores non-substantive fields (stock, featuring) but not prices or text', () => {
    const h = contentHash('product', product);
    expect(contentHash('product', { ...product, availability: 'out_of_stock', featured: true })).toBe(h);
    expect(contentHash('product', { ...product, price: 5900 })).not.toBe(h);
    expect(contentHash('product', { ...product, title: { is: 'Kerti!', en: 'Candle' } })).not.toBe(h);
    expect(contentHash('product', { ...product, images: [] })).not.toBe(h);
  });
  it('maps draft / version ids to the published id', () => {
    expect(publishedId('drafts.prod-1')).toBe('prod-1');
    expect(publishedId('versions.r123.prod-1')).toBe('prod-1');
  });
});

describe('approval signatures', () => {
  const approval = createApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approvedBy: 'Eigandi', now: new Date('2026-12-07T12:00:00Z') });

  it('verifies an untouched approved document', () => {
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approval })).toEqual({ valid: true });
  });
  it('invalidates the approval after a substantive change', () => {
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: { ...product, price: 1 }, approval })).toEqual({
      valid: false,
      reason: 'content-changed',
    });
  });
  it('rejects forged / tampered / transplanted approvals', () => {
    const forged = { ...approval, signature: 'f'.repeat(64) };
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approval: forged }).valid).toBe(false);
    // Editor recomputes the hash for edited content but cannot re-sign without the secret.
    const edited = { ...product, price: 1 };
    const tampered = { ...approval, contentHash: contentHash('product', edited) };
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: edited, approval: tampered })).toEqual({
      valid: false,
      reason: 'bad-signature',
    });
    // Approval copied onto another document.
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-2', documentType: 'product', doc: product, approval }).valid).toBe(false);
    // Wrong secret.
    expect(verifyApproval({ secret: 'z'.repeat(40), documentId: 'prod-1', documentType: 'product', doc: product, approval }).valid).toBe(false);
  });
  it('reports missing approvals and missing secret', () => {
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approval: null })).toEqual({ valid: false, reason: 'missing' });
    expect(verifyApproval({ secret: undefined, documentId: 'prod-1', documentType: 'product', doc: product, approval })).toEqual({ valid: false, reason: 'no-secret' });
  });
  it('refuses short secrets', () => {
    expect(() => signApproval('short', { documentId: 'a', documentType: 'page', contentHash: 'h', approvedBy: 'x', approvedAt: 't' })).toThrow();
  });
});

describe('website approval gate (server side)', () => {
  const approval = createApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approvedBy: 'Eigandi' });
  const row = { _id: 'prod-1', approval, approvalSource: product };
  it('passes only verified records when a secret is configured', () => {
    expect(passesApprovalGate('product', row, { secret: SECRET, production: true, preview: false })).toBe(true);
    expect(passesApprovalGate('product', { ...row, approvalSource: { ...product, price: 1 } }, { secret: SECRET, production: true, preview: false })).toBe(false);
    expect(passesApprovalGate('product', { ...row, approval: null }, { secret: SECRET, production: false, preview: false })).toBe(false);
  });
  it('fails closed in production without a secret', () => {
    expect(passesApprovalGate('product', row, { secret: '', production: true, preview: false })).toBe(false);
  });
  it('allows draft preview for authenticated editors and status-only development', () => {
    expect(passesApprovalGate('product', { _id: 'x' }, { secret: SECRET, production: true, preview: true })).toBe(true);
    expect(passesApprovalGate('product', { _id: 'x' }, { secret: '', production: false, preview: false })).toBe(true);
  });
});

describe('POST /api/approval handler', () => {
  const writes: unknown[] = [];
  const deps = (over: Partial<ApprovalDeps> = {}): ApprovalDeps => ({
    secret: SECRET,
    verifyUser: async (t) => (t === 'admin' ? { id: 'u1', name: 'Eigandi', isAdministrator: true } : t === 'editor' ? { id: 'u2', name: 'Ritstjóri', isAdministrator: false } : null),
    getDocument: async (id) => (id === 'prod-1' ? product : id === 'page-faq' ? { _id: 'page-faq', _type: 'page', isLegal: false } : null),
    writeApproval: async (id, type, approval) => {
      writes.push({ id, type, approval });
    },
    now: () => new Date('2026-12-07T12:00:00Z'),
    ...over,
  });

  it('requires server configuration and a bearer token', async () => {
    expect((await handleApprovalRequest('Bearer admin', { documentId: 'prod-1', action: 'approve' }, deps({ secret: '' }))).status).toBe(503);
    expect((await handleApprovalRequest(null, { documentId: 'prod-1', action: 'approve' }, deps())).status).toBe(401);
  });
  it('validates the body', async () => {
    expect((await handleApprovalRequest('Bearer admin', { documentId: '../x', action: 'approve' }, deps())).status).toBe(400);
    expect((await handleApprovalRequest('Bearer admin', { documentId: 'prod-1', action: 'delete' }, deps())).status).toBe(400);
  });
  it('rejects invalid tokens and non-administrators (server-side role check)', async () => {
    expect((await handleApprovalRequest('Bearer nope', { documentId: 'prod-1', action: 'approve' }, deps())).status).toBe(401);
    expect((await handleApprovalRequest('Bearer editor', { documentId: 'prod-1', action: 'approve' }, deps())).status).toBe(403);
  });
  it('only approves products and legal pages that exist', async () => {
    expect((await handleApprovalRequest('Bearer admin', { documentId: 'missing', action: 'approve' }, deps())).status).toBe(404);
    expect((await handleApprovalRequest('Bearer admin', { documentId: 'page-faq', action: 'approve' }, deps())).status).toBe(422);
  });
  it('signs the published content for an administrator (draft ids are normalised)', async () => {
    writes.length = 0;
    const res = await handleApprovalRequest('Bearer admin', { documentId: 'drafts.prod-1', action: 'approve' }, deps());
    expect(res.status).toBe(200);
    const w = writes[0] as { id: string; approval: { signature: string; approvedBy: string } };
    expect(w.id).toBe('prod-1');
    expect(w.approval.approvedBy).toBe('Eigandi');
    expect(verifyApproval({ secret: SECRET, documentId: 'prod-1', documentType: 'product', doc: product, approval: w.approval as never }).valid).toBe(true);
  });
  it('revokes', async () => {
    writes.length = 0;
    expect((await handleApprovalRequest('Bearer admin', { documentId: 'prod-1', action: 'revoke' }, deps())).status).toBe(200);
    expect(writes[0]).toMatchObject({ id: 'prod-1', approval: null });
  });
});
