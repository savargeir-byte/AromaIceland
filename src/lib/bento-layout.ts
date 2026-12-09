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
