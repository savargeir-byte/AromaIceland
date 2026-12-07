import { describe, expect, it } from 'vitest';
import { addItem, bagTotal, countItems, MAX_QTY, parseBag, removeItem, setQty } from '@/lib/bag/bag';

describe('shopping bag (demonstration)', () => {
  it('adds, merges and caps quantities', () => {
    let lines = addItem([], 'a-1', 2);
    lines = addItem(lines, 'a-1', 3);
    lines = addItem(lines, 'b', 1);
    expect(lines).toEqual([
      { slug: 'a-1', qty: 5 },
      { slug: 'b', qty: 1 },
    ]);
    expect(addItem(lines, 'b', 500).find((l) => l.slug === 'b')?.qty).toBe(MAX_QTY);
  });
  it('rejects invalid slugs and non-positive quantities', () => {
    expect(addItem([], '../x', 1)).toEqual([]);
    expect(addItem([], 'ok', 0)).toEqual([]);
  });
  it('setQty to 0 removes the line; remove works', () => {
    const lines = [{ slug: 'a', qty: 2 }];
    expect(setQty(lines, 'a', 0)).toEqual([]);
    expect(setQty(lines, 'a', 7)).toEqual([{ slug: 'a', qty: 7 }]);
    expect(removeItem(lines, 'a')).toEqual([]);
  });
  it('counts and totals using sale prices', () => {
    const lines = [
      { slug: 'a', qty: 2 },
      { slug: 'b', qty: 1 },
      { slug: 'gone', qty: 4 },
    ];
    expect(countItems(lines)).toBe(7);
    expect(bagTotal(lines, [{ slug: 'a', price: 1000 }, { slug: 'b', price: 5000, salePrice: 4000 }])).toBe(6000);
  });
  it('parses untrusted storage safely', () => {
    expect(parseBag(null)).toEqual([]);
    expect(parseBag('not json')).toEqual([]);
    expect(parseBag('{"a":1}')).toEqual([]);
    expect(parseBag(JSON.stringify([{ slug: 'ok', qty: 2.7 }, { slug: 'ok', qty: 1 }, { slug: '<x>', qty: 1 }, { slug: 'neg', qty: -1 }, 'x']))).toEqual([
      { slug: 'ok', qty: 2 },
    ]);
  });
});
