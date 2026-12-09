import { describe, expect, it } from 'vitest';
import type { BentoTile } from '@/lib/content/types';
import { desktopSpans, phoneColumns, phoneFullRow, tabletHalf } from '@/lib/bento-layout';

const tiles = (...sizes: BentoTile['size'][]) => sizes.map((size, i) => ({ key: `t${i}`, size }) as BentoTile);

describe('desktopSpans (6-column dense bento grid)', () => {
  it('pairs two wide tiles that would each leave a 2-column hole', () => {
    // The live homepage order: feature, tall, square, square, wide, square, wide.
    const spans = desktopSpans(tiles('feature', 'tall', 'square', 'square', 'wide', 'square', 'wide'));
    expect([...spans.entries()]).toEqual([
      [4, 'pair'],
      [6, 'pair'],
    ]);
  });

  it('lets a single lonely wide tile span the full row', () => {
    expect([...desktopSpans(tiles('feature', 'tall', 'wide')).entries()]).toEqual([[2, 'full']]);
  });

  it('leaves complete rows alone', () => {
    expect(desktopSpans(tiles('feature', 'tall', 'wide', 'square', 'square', 'square', 'square')).size).toBe(0);
    expect(desktopSpans(tiles('square', 'square', 'square')).size).toBe(0);
  });

  it('lets two wide tiles in a row of the list share one grid row', () => {
    // The owner's seven landscape tiles: rows of 2 + 3 + 2, no holes.
    const spans = desktopSpans(tiles('wide', 'wide', 'square', 'square', 'square', 'wide', 'wide'));
    expect([...spans.entries()]).toEqual([
      [0, 'pair'],
      [1, 'pair'],
      [5, 'pair'],
      [6, 'pair'],
    ]);
  });
});

describe('phone rows', () => {
  it('gives landscape tiles a full row and pairs the rest', () => {
    const list = [
      { size: 'square', aspect: 'landscape' },
      { size: 'square', aspect: 'auto' },
      { size: 'square', aspect: 'auto' },
      { size: 'wide', aspect: 'landscape' },
    ] as const;
    expect(phoneFullRow([...list])).toEqual([true, false, false, false]);
    expect(phoneColumns([...list])).toEqual([undefined, 0, 1, undefined]);
    // Without an aspect, an odd run still ends in one full-width tile.
    expect(phoneFullRow(tiles('square', 'square', 'square'))).toEqual([false, false, true]);
  });
});

describe('tabletHalf', () => {
  it('pairs landscape tiles two to a row; an odd landscape square keeps the full row', () => {
    const L = (size: 'wide' | 'square') => ({ size, aspect: 'landscape' as const });
    // The homepage set: wide, wide | square, square, square | wide, wide.
    const tiles = [L('wide'), L('wide'), L('square'), L('square'), L('square'), L('wide'), L('wide')];
    expect(tabletHalf(tiles)).toEqual([true, true, true, true, false, true, true]);
  });

  it('leaves non-landscape tiles to the phone layout', () => {
    expect(tabletHalf([{ size: 'square' }, { size: 'square' }, { size: 'wide' }])).toEqual([false, false, false]);
  });
});
