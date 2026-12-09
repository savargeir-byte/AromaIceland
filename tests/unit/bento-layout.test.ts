import { describe, expect, it } from 'vitest';
import type { BentoTile } from '@/lib/content/types';
import { desktopSpans } from '@/lib/bento-layout';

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
});
