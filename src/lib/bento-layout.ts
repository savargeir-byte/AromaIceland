import type { BentoTile } from '@/lib/content/types';

const SPAN: Record<BentoTile['size'], [number, number]> = { feature: [4, 2], tall: [2, 2], square: [2, 1], wide: [4, 1] };

/**
 * Desktop grid (6 columns, `grid-auto-flow: row dense`). Two `wide` tiles in a
 * row of the list share one grid row (3 + 3). For the rest, simulate the
 * browser's placement and find rows where a `wide` tile (4 columns) is left
 * next to an empty 2-column hole: two such tiles share one row; a single one
 * spans the full row. The sizes stored in Sanity are unchanged.
 */
export function desktopSpans(tiles: Pick<BentoTile, 'size'>[]): Map<number, 'pair' | 'full'> {
  const cols = 6;
  const spans = new Map<number, 'pair' | 'full'>();
  for (let i = 0; i + 1 < tiles.length; i++)
    if (tiles[i]!.size === 'wide' && tiles[i + 1]!.size === 'wide') {
      spans.set(i, 'pair');
      spans.set(++i, 'pair');
    }
  const grid: boolean[][] = [];
  const cell = (r: number, c: number) => (grid[r] ??= Array<boolean>(cols).fill(false))[c];
  const rowOf = new Map<number, number>();
  tiles.forEach((tile, i) => {
    const [w, h] = spans.has(i) ? [3, 1] : SPAN[tile.size];
    for (let r = 0; ; r++) {
      for (let c = 0; c + w <= cols; c++) {
        let free = true;
        for (let y = r; y < r + h && free; y++) for (let x = c; x < c + w && free; x++) free = !cell(y, x);
        if (!free) continue;
        for (let y = r; y < r + h; y++) for (let x = c; x < c + w; x++) grid[y]![x] = true;
        rowOf.set(i, r);
        return;
      }
    }
  });
  const lonely = tiles.map((t, i) => i).filter((i) => tiles[i]!.size === 'wide' && !spans.has(i) && grid[rowOf.get(i)!]!.filter(Boolean).length === 4);
  for (let k = 0; k + 1 < lonely.length; k += 2) {
    spans.set(lonely[k]!, 'pair');
    spans.set(lonely[k + 1]!, 'pair');
  }
  if (lonely.length % 2 === 1) spans.set(lonely[lonely.length - 1]!, 'full');
  return spans;
}

type PhoneTile = Pick<BentoTile, 'size'> & Partial<Pick<BentoTile, 'aspect'>>;

/** Full width on phones: large tiles, and landscape images (too small in half a phone screen). */
const fullWidth = (t: PhoneTile) => t.size === 'feature' || t.size === 'wide' || t.aspect === 'landscape';

/**
 * 2-column phone grid: half-width tiles pair up between full-width ones. When
 * a run of half-width tiles has an odd length, its last tile would sit alone
 * next to an empty cell, so it takes the full row instead.
 */
export function phoneFullRow(tiles: PhoneTile[]): boolean[] {
  const full = tiles.map(() => false);
  let run: number[] = [];
  const close = () => {
    if (run.length % 2 === 1) full[run[run.length - 1]!] = true;
    run = [];
  };
  tiles.forEach((t, i) => {
    if (!fullWidth(t)) return void run.push(i);
    close();
    // feature/wide tiles span the row by size; a landscape square/tall one is marked full.
    if (t.size !== 'feature' && t.size !== 'wide') full[i] = true;
  });
  close();
  return full;
}

/** Phone column (0 = left, 1 = right) of each half-width tile; undefined for full-row tiles. */
export function phoneColumns(tiles: PhoneTile[], fullRow: boolean[] = phoneFullRow(tiles)): (0 | 1 | undefined)[] {
  let col: 0 | 1 = 0;
  return tiles.map((t, i) => {
    if (fullWidth(t) || fullRow[i]) {
      col = 0;
      return undefined;
    }
    const c = col;
    col = col === 0 ? 1 : 0;
    return c;
  });
}

/**
 * Tablet (48–64rem, 2 columns): landscape tiles, full rows on phones, pair up like
 * on desktop instead of stacking one per row. Desktop wide pairs share a row; a run
 * of landscape square/tall tiles pairs up, and an odd last one keeps the full row.
 */
export function tabletHalf(tiles: PhoneTile[], spans: Map<number, 'pair' | 'full'> = desktopSpans(tiles)): boolean[] {
  const half = tiles.map((_, i) => spans.get(i) === 'pair' && tiles[i]!.aspect === 'landscape');
  let run: number[] = [];
  const close = () => {
    for (let k = 0; k + 1 < run.length; k += 2) half[run[k]!] = half[run[k + 1]!] = true;
    run = [];
  };
  tiles.forEach((t, i) => {
    if (t.aspect === 'landscape' && t.size !== 'feature' && t.size !== 'wide') run.push(i);
    else close();
  });
  close();
  return half;
}
