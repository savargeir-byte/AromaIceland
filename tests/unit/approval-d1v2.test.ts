import { generateKeyPairSync, sign } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { contentHash } from '@/lib/approval/approval';
import { d1V2Payload, verifyD1V2Approval } from '@/lib/d1/approval-d1v2';

/** d1-v2: Ed25519 over the CMS payload, verified with public keys only. Test keys, generated per run. */
const pair = () => generateKeyPairSync('ed25519');
const { privateKey, publicKey } = pair();
const keySet = { 'test-1': publicKey.export({ format: 'jwk' }).x as string };
const SOURCE = { title: { is: 'Vara' }, price: 4990 };
const approval = (over: { id?: string; kid?: string; key?: typeof privateKey } = {}) => {
  const hash = contentHash('product', SOURCE);
  const kid = over.kid ?? 'test-1';
  const fields = { contentHash: hash, approvedBy: 'Örn Steinar', approvedAt: '2026-12-11T07:00:00.000Z' };
  const payload = d1V2Payload({ id: over.id ?? 'product-v2', type: 'product', ...fields, kid });
  return { ...fields, signature: `d1-v2:${kid}:${sign(null, Buffer.from(payload), over.key ?? privateKey).toString('base64url')}` };
};
const verify = (a: ReturnType<typeof approval>, over: { id?: string; source?: Record<string, unknown> } = {}) =>
  verifyD1V2Approval({ id: over.id ?? 'product-v2', type: 'product', source: over.source ?? SOURCE, approval: a, keySet });

describe('d1-v2 approvals (Ed25519)', () => {
  it('accepts a CMS signature with a known public key', async () => {
    expect(await verify(approval())).toBe(true);
    expect(await verify(approval())).toBe(true); // remembered
  });
  it('rejects another record, changed content, a changed approver, an unknown key or a foreign private key', async () => {
    expect(await verify(approval(), { id: 'product-other' })).toBe(false);
    expect(await verify(approval(), { source: { ...SOURCE, price: 1 } })).toBe(false);
    expect(await verify({ ...approval(), approvedBy: 'Someone else' })).toBe(false);
    expect(await verify(approval({ kid: 'test-2' }))).toBe(false);
    expect(await verify(approval({ key: pair().privateKey }))).toBe(false);
    expect(await verify({ ...approval(), signature: 'b'.repeat(64) })).toBe(false);
  });
});

describe('d1-v2 cross-vector from the CMS (AromeIce_CMS-orders tests/security/approval-v2.test.ts, test-only key)', () => {
  it('verifies the signature the CMS produced', async () => {
    const source = { title: { is: 'Vara', en: 'Item' }, price: 4990 };
    expect(contentHash('product', source)).toBe('e2d4b11b085706235aa94172065b29119789dc4ca71cdd25dedb084ac1b2187a');
    const approval = { contentHash: 'e2d4b11b085706235aa94172065b29119789dc4ca71cdd25dedb084ac1b2187a', approvedBy: 'Örn Steinar', approvedAt: '2026-12-11T07:00:00.000Z', signature: 'd1-v2:test-1:J3xIe1tog9SwQApgVr9zt-XBEYLdLg9h9WoJZlkqVOx0wJDZtDVuWdEe-P6SmnHY6W2XcmuEW3u_MkaqoaNFBw' };
    const cms = { 'test-1': '1KIK-cJ3FI9yMvRUoy1JimKvNs5TZdQwvI6DsjJF1mk' };
    expect(await verifyD1V2Approval({ id: 'product-vector', type: 'product', source, approval, keySet: cms })).toBe(true);
    expect(await verifyD1V2Approval({ id: 'product-vector', type: 'product', source, approval })).toBe(false); // not a production key
  });
});
