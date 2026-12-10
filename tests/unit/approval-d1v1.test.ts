import { describe, expect, it } from 'vitest';
import { verifyD1V1Approval } from '@/lib/d1/approval-d1v1';

/**
 * Cross-implementation vector: produced once by the CMS signer (worker/security/approval.ts
 * createApproval + pickSubstantive) with a throwaway secret. The website verifier must accept it
 * and reject any change to the signed content, the secret or the metadata.
 */
const SECRET = 'test-only-secret-0123456789abcdef0123456789';
const SOURCE = { title: { is: 'Græja', en: 'Widget' }, slug: 'widget', price: 1000 };
const APPROVAL = {
  contentHash: '8a5e4613707094bcc2da6756bc7017e42fd90645bc04bd46cf44ebfae238044c',
  approvedBy: 'Sigríður Jónsdóttir',
  approvedAt: '2026-12-10T08:00:00.000Z',
  signature: '20a93351ce30e85913a7afec4d58d242d95308bed14221f493030fe299557186',
};
const verify = (over: Partial<Parameters<typeof verifyD1V1Approval>[0]> = {}) =>
  verifyD1V1Approval({ secret: SECRET, id: 'product-vec', type: 'product', source: SOURCE, approval: APPROVAL, ...over });

describe('d1-v1 approval verifier (CMS cross vector)', () => {
  it('accepts a CMS-signed approval (draft id and published id sign the same payload)', () => {
    expect(verify()).toBe(true);
    expect(verify({ id: 'drafts.product-vec' })).toBe(true);
  });
  it('rejects changed content, secret, approver, time, type, id and a missing signature', () => {
    expect(verify({ source: { ...SOURCE, price: 1001 } })).toBe(false);
    expect(verify({ secret: SECRET + 'x' })).toBe(false);
    expect(verify({ approval: { ...APPROVAL, approvedBy: 'Someone Else' } })).toBe(false);
    expect(verify({ approval: { ...APPROVAL, approvedAt: '2026-12-10T08:00:01.000Z' } })).toBe(false);
    expect(verify({ type: 'page' })).toBe(false);
    expect(verify({ id: 'product-other' })).toBe(false);
    expect(verify({ approval: { ...APPROVAL, signature: undefined } })).toBe(false);
  });
});
