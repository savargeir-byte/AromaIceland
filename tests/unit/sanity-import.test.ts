import { describe, expect, it } from 'vitest';
import { assertSafeSeed, resolveLocalRefs } from '../../scripts/sanity/import';

describe('Sanity import safety (isolated fixtures, no network)', () => {
  const product = { _id: 'product-x', _type: 'product', approvalStatus: 'pending' };

  it('accepts pending products and draft legal pages', () => {
    expect(() =>
      assertSafeSeed([product, { _id: 'page-terms', _type: 'page', isLegal: true, status: 'draft' }]),
    ).not.toThrow();
  });

  it('refuses approved products and approval records', () => {
    expect(() => assertSafeSeed([{ ...product, approvalStatus: 'approved' }])).toThrow(/pending/);
    expect(() => assertSafeSeed([{ ...product, approval: { signature: 'x' } }])).toThrow(/approval record/);
  });

  it('refuses published legal pages, draft ids and demo records', () => {
    expect(() => assertSafeSeed([{ _id: 'page-terms', _type: 'page', isLegal: true, status: 'approved' }])).toThrow(/drafts/);
    expect(() => assertSafeSeed([{ ...product, _id: 'drafts.product-x' }])).toThrow(/published ids/);
    expect(() => assertSafeSeed([{ ...product, _id: 'product-demo-1' }])).toThrow(/demonstration/);
  });

  it('swaps local image placeholders for uploaded asset ids, deeply', () => {
    const ids = new Map([['/media/catalog/a.webp', 'image-abc-100x100-webp']]);
    const doc = { images: [{ _type: 'accessibleImage', asset: { _type: 'reference', _ref: 'image-local:/media/catalog/a.webp' } }] };
    expect(resolveLocalRefs(doc, ids)).toEqual({
      images: [{ _type: 'accessibleImage', asset: { _type: 'reference', _ref: 'image-abc-100x100-webp' } }],
    });
    expect(() => resolveLocalRefs({ asset: { _ref: 'image-local:/missing.webp' } }, ids)).toThrow(/No uploaded asset/);
  });

  it('leaves ordinary references untouched', () => {
    const doc = { categories: [{ _type: 'reference', _ref: 'category-sleipiefni' }] };
    expect(resolveLocalRefs(doc, new Map())).toEqual(doc);
  });
});
