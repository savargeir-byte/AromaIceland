import type { BentoTile } from '@/lib/content/types';

const SPAN: Record<BentoTile['size'], [number, number]> = { feature: [4, 2], tall: [2, 2], square: [2, 1], wide: [4, 1] };

/**
 * Desktop grid (6 columns, `grid-auto-flow: row dense`): simulate the browser's
 * placement and find rows where a `wide` tile (4 columns) is left next to an
 * empty 2-column hole. Two such tiles share one row (3 + 3); a single one
 * spans the full row. The sizes stored in Sanity are unchanged.
 */
export function desktopSpans(tiles: BentoTile[]): Map<number, 'pair' | 'full'> {
  const cols = 6;
  const grid: boolean[][] = [];
  const cell = (r: number, c: number) => (grid[r] ??= Array<boolean>(cols).fill(false))[c];
  const rowOf = new Map<number, number>();
  tiles.forEach((tile, i) => {
    const [w, h] = SPAN[tile.size];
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
  const lonely = tiles.map((t, i) => i).filter((i) => tiles[i]!.size === 'wide' && grid[rowOf.get(i)!]!.filter(Boolean).length === 4);
  const spans = new Map<number, 'pair' | 'full'>();
  for (let k = 0; k + 1 < lonely.length; k += 2) {
    spans.set(lonely[k]!, 'pair');
    spans.set(lonely[k + 1]!, 'pair');
  }
  if (lonely.length % 2 === 1) spans.set(lonely[lonely.length - 1]!, 'full');
  return spans;
}

/**
 * 2-column phone grid: half-width tiles pair up between full-width ones. When
 * a run of half-width tiles has an odd length, its last tile would sit alone
 * next to an empty cell, so it takes the full row instead.
 */
export function phoneFullRow(tiles: Pick<BentoTile, 'size'>[]): boolean[] {
  const full = tiles.map(() => false);
  let run: number[] = [];
  const close = () => {
    if (run.length % 2 === 1) full[run[run.length - 1]!] = true;
    run = [];
  };
  tiles.forEach((t, i) => (t.size === 'feature' || t.size === 'wide' ? close() : run.push(i)));
  close();
  return full;
}

/** Phone column (0 = left, 1 = right) of each half-width tile; undefined for full-row tiles. */
export function phoneColumns(tiles: Pick<BentoTile, 'size'>[], fullRow: boolean[] = phoneFullRow(tiles)): (0 | 1 | undefined)[] {
  let col: 0 | 1 = 0;
  return tiles.map((t, i) => {
    if (t.size === 'feature' || t.size === 'wide' || fullRow[i]) {
      col = 0;
      return undefined;
    }
    const c = col;
    col = col === 0 ? 1 : 0;
    return c;
  });
}
