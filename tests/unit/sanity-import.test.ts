import { describe, expect, it } from 'vitest';
import { assertPublicSafe, assertSafeSeed, findDanglingRefs, resolveLocalRefs } from '../../scripts/sanity/import';
import { buildSeedDocuments } from '../../scripts/sanity/build-seed';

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

  it('swaps local video placeholders for uploaded file asset ids', () => {
    const ids = new Map([['/media/original/a.mp4', 'file-abc-mp4']]);
    const doc = { video: { _type: 'file', asset: { _type: 'reference', _ref: 'file-local:/media/original/a.mp4' } } };
    expect(resolveLocalRefs(doc, ids)).toEqual({ video: { _type: 'file', asset: { _type: 'reference', _ref: 'file-abc-mp4' } } });
    expect(findDanglingRefs([{ _id: 'page-x', _type: 'page', ...doc }])).toEqual([]);
  });

  it('leaves ordinary references untouched', () => {
    const doc = { categories: [{ _type: 'reference', _ref: 'category-sleipiefni' }] };
    expect(resolveLocalRefs(doc, new Map())).toEqual(doc);
  });

  it('public dataset: only approved tier-A products, never excluded ones', () => {
    const doc = (slug: string) => ({ _id: `product-${slug}`, _type: 'product', slug: { current: slug } });
    const approved = new Set(['ok']);
    const excluded = new Set(['poppers']);
    expect(() => assertPublicSafe([doc('ok'), { _id: 'homePage', _type: 'homePage' }], approved, excluded)).not.toThrow();
    expect(() => assertPublicSafe([doc('poppers')], approved, excluded)).toThrow(/excluded/);
    expect(() => assertPublicSafe([doc('unknown')], approved, excluded)).toThrow(/approved public catalog/);
  });

  it('finds references that resolve to nothing', () => {
    const docs = [
      { _id: 'category-a', _type: 'category' },
      { _id: 'product-a', _type: 'product', categories: [{ _ref: 'category-a' }, { _ref: 'category-missing' }], images: [{ asset: { _ref: 'image-local:/x.webp' } }] },
    ];
    expect(findDanglingRefs(docs)).toEqual(['product-a → category-missing']);
    expect(findDanglingRefs(docs, new Set(['category-missing']))).toEqual([]);
  });

  it('the real seed is safe for the public dataset and fully resolvable', () => {
    const { documents } = buildSeedDocuments() as { documents: { _id: string; _type: string }[] };
    expect(() => assertSafeSeed(documents)).not.toThrow();
    expect(() => assertPublicSafe(documents)).not.toThrow();
    expect(findDanglingRefs(documents)).toEqual([]);
  });
});
