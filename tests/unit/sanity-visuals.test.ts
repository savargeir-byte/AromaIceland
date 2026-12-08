import { describe, expect, it } from 'vitest';
import { imageOp, planFill, planHome } from '../../scripts/sanity/import-visuals';

const img = (ref: string) => ({ _type: 'accessibleImage', asset: { _ref: ref } });
const PLACEHOLDER = 'image-placeholder-abc';
const OWNER = 'image-owner-choice';
const placeholders = new Set([PLACEHOLDER]);

describe('import-visuals: never overwrites the owner', () => {
  it('fills empty fields and replaces migration placeholders only', () => {
    expect(imageOp('a', undefined, img('image-local:/x.webp'), placeholders)).toMatchObject({ kind: 'set', why: 'empty' });
    expect(imageOp('a', img(PLACEHOLDER), img('image-local:/x.webp'), placeholders)).toMatchObject({ kind: 'set' });
    expect(imageOp('a', img(OWNER), img('image-local:/x.webp'), placeholders)).toBeUndefined();
  });

  it('removes a placeholder the local content no longer uses, but never an owner image', () => {
    expect(imageOp('a', img(PLACEHOLDER), undefined, placeholders)).toEqual({ kind: 'unset', path: 'a', why: 'unused migration placeholder' });
    expect(imageOp('a', img(OWNER), undefined, placeholders)).toBeUndefined();
  });

  it('plans the homepage by _key: images, unused placeholder layers and missing sections/scenes', () => {
    const live = {
      _id: 'homePage',
      _type: 'homePage',
      hero: { scenes: [{ _key: 'welcome', image: img(PLACEHOLDER), layers: [{ _key: 'orb', image: img(PLACEHOLDER) }, { _key: 'mine', image: img(OWNER) }] }] },
      sections: [{ _key: 'discover', tiles: [{ _key: 't1', image: img(OWNER) }] }],
    };
    const seed = {
      _id: 'homePage',
      _type: 'homePage',
      hero: { scenes: [{ _key: 'welcome', image: img('image-local:/w.webp'), layers: [] }, { _key: 'contact', image: img('image-local:/c.webp'), layers: [] }] },
      sections: [{ _key: 'discover', tiles: [{ _key: 't1', image: img('image-local:/t.webp') }] }, { _key: 'aurora', image: img('image-local:/a.webp') }],
    };
    const ops = planHome(live, seed, placeholders).map((o) => (o.kind === 'insert' ? `insert ${o.value._key}` : `${o.kind} ${o.path}`));
    expect(ops).toEqual([
      'set hero.scenes[_key=="welcome"].image',
      'unset hero.scenes[_key=="welcome"].layers[_key=="orb"]',
      'insert contact',
      'insert aurora',
    ]);
  });

  it('fills page/category visuals only when empty', () => {
    const seed = { _id: 'p', _type: 'page', hero: { image: 1 }, sections: [{ _key: 'x' }] };
    expect(planFill({ _id: 'p', _type: 'page' }, seed, ['hero', 'sections']).map((o) => o.kind === 'set' && o.path)).toEqual(['hero', 'sections']);
    expect(planFill({ _id: 'p', _type: 'page', hero: { image: 2 }, sections: [{ _key: 'mine' }] }, seed, ['hero', 'sections'])).toEqual([]);
  });
});
