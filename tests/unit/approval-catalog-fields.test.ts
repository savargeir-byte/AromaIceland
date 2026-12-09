import { describe, expect, it, vi } from 'vitest';

vi.mock('server-only', () => ({}));
vi.mock('@/sanity/client', () => ({
  getSanityClient: () => {
    throw new Error('network access is not allowed in unit tests');
  },
  getSanityPreviewClient: () => {
    throw new Error('network access is not allowed in unit tests');
  },
}));

import { canonicalJson, contentHash, createApproval, SUBSTANTIVE_FIELDS, verifyApproval } from '@/lib/approval/approval';
import { APPROVAL_PROJECTION } from '@/lib/content/sanity-provider';

/**
 * Approval safeguard for the V3 catalog fields (neutral fixtures).
 * Substantive: primaryCategory, onSale, saleStart, saleEnd (with price, salePrice, categories …).
 * Operational: availability, isNew, featured, hidden, archived – never part of the hash.
 */
const SECRET = 'x'.repeat(40);

/** A product approved BEFORE the new fields existed. */
const legacy = {
  _id: 'prod-legacy',
  _type: 'product',
  title: { is: 'Prufa', en: 'Test' },
  slug: { _type: 'slug', current: 'prufa' },
  shortDescription: { is: 'Stutt', en: 'Short' },
  price: 10000,
  salePrice: 8000,
  categories: [
    { _type: 'reference', _ref: 'cat-a', _key: 'a' },
    { _type: 'reference', _ref: 'cat-b', _key: 'b' },
  ],
  images: [{ _type: 'accessibleImage', _key: 'i', asset: { _ref: 'image-1' }, alt: { is: 'Mynd' } }],
  availability: 'in_stock',
  isNew: true,
  featured: false,
};
const approval = createApproval({ secret: SECRET, documentId: legacy._id, documentType: 'product', doc: legacy, approvedBy: 'Eigandi', now: new Date('2026-12-01T00:00:00Z') });
const verdict = (doc: Record<string, unknown>) => verifyApproval({ secret: SECRET, documentId: legacy._id, documentType: 'product', doc, approval });

describe('substantive field set', () => {
  it('covers the new price and category fields and none of the operational ones', () => {
    const fields = SUBSTANTIVE_FIELDS.product;
    for (const f of ['primaryCategory', 'onSale', 'saleStart', 'saleEnd', 'price', 'salePrice', 'categories']) expect(fields, f).toContain(f);
    for (const f of ['availability', 'isNew', 'featured', 'hidden', 'archived', 'publishedAt', 'approvalStatus', 'reviewNote', 'approval']) {
      expect(fields, f).not.toContain(f);
    }
  });

  it('APPROVAL_PROJECTION fetches exactly the substantive fields', () => {
    const projection = APPROVAL_PROJECTION('product');
    const source = projection.match(/"approvalSource":\s*\{([^}]*)\}/)![1]!.split(',').map((s) => s.trim()).filter(Boolean);
    expect(source.sort()).toEqual([...SUBSTANTIVE_FIELDS.product].sort());
    const pageSource = APPROVAL_PROJECTION('page').match(/"approvalSource":\s*\{([^}]*)\}/)![1]!.split(',').map((s) => s.trim());
    expect(pageSource.sort()).toEqual([...SUBSTANTIVE_FIELDS.page].sort());
  });
});

describe('backwards compatibility', () => {
  it('canonical hashing drops null and undefined, so absent new fields do not change the hash', () => {
    expect(canonicalJson({ a: 1, b: undefined, c: null })).toBe(canonicalJson({ a: 1 }));
    expect(contentHash('product', { ...legacy, primaryCategory: undefined, onSale: null, saleStart: undefined, saleEnd: null })).toBe(contentHash('product', legacy));
  });

  it('an approval signed before the new fields existed stays valid', () => {
    expect(verdict(legacy)).toEqual({ valid: true });
    expect(verdict({ ...legacy, onSale: null, saleStart: null, saleEnd: null, primaryCategory: null })).toEqual({ valid: true });
  });

  it('explicitly switching "Á tilboði" ON keeps the approval (unset already means on)', () => {
    expect(verdict({ ...legacy, onSale: true })).toEqual({ valid: true });
  });
});

describe('operational fields never invalidate an approval', () => {
  it.each([
    ['availability → sold out', { availability: 'out_of_stock' }],
    ['availability → low stock', { availability: 'low_stock' }],
    ['isNew off', { isNew: false }],
    ['featured on', { featured: true }],
    ['hidden on', { hidden: true }],
    ['hidden off', { hidden: false }],
    ['archived on', { archived: true }],
    ['publishedAt', { publishedAt: '2027-01-01T00:00:00Z' }],
    ['review note', { reviewNote: 'Athugasemd' }],
  ])('%s', (_label, change) => {
    expect(verdict({ ...legacy, ...change })).toEqual({ valid: true });
  });
});

describe('price, sale and category changes require re-approval', () => {
  it.each([
    ['onSale switched off', { onSale: false }],
    ['saleEnd set', { saleEnd: '2027-01-31T00:00:00Z' }],
    ['saleStart set', { saleStart: '2027-01-01T00:00:00Z' }],
    ['primaryCategory set', { primaryCategory: { _type: 'reference', _ref: 'cat-b' } }],
    ['salePrice changed', { salePrice: 7000 }],
    ['price changed', { price: 11000 }],
    ['category removed', { categories: [{ _type: 'reference', _ref: 'cat-a', _key: 'a' }] }],
  ])('%s', (_label, change) => {
    expect(verdict({ ...legacy, ...change })).toEqual({ valid: false, reason: 'content-changed' });
  });

  it('a product approved with the sale switched OFF loses its approval when the sale is switched on', () => {
    const off = { ...legacy, onSale: false, saleEnd: '2027-01-31T00:00:00Z' };
    const signed = createApproval({ secret: SECRET, documentId: off._id, documentType: 'product', doc: off, approvedBy: 'Eigandi' });
    const check = (doc: Record<string, unknown>) => verifyApproval({ secret: SECRET, documentId: off._id, documentType: 'product', doc, approval: signed });
    expect(check(off)).toEqual({ valid: true });
    expect(check({ ...off, onSale: true })).toEqual({ valid: false, reason: 'content-changed' });
    expect(check({ ...off, onSale: undefined })).toEqual({ valid: false, reason: 'content-changed' });
    expect(check({ ...off, saleEnd: '2027-02-28T00:00:00Z' })).toEqual({ valid: false, reason: 'content-changed' });
    expect(check({ ...off, hidden: true, availability: 'out_of_stock' })).toEqual({ valid: true });
  });
});
