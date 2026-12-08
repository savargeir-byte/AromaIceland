/** Pure helpers for the media library (Myndasafn). */
import { fold } from './content-health';

export interface AssetRow {
  _id: string;
  url: string;
  originalFilename?: string | null;
  title?: string | null;
  altText?: string | null;
  description?: string | null;
  creditLine?: string | null;
  size?: number;
  mimeType?: string;
  extension?: string;
  sha1hash?: string;
  _createdAt?: string;
  width?: number;
  height?: number;
  usage: number;
}

export type AssetFilter = 'all' | 'missingAlt' | 'unused' | 'used';
export type AssetSort = 'newest' | 'oldest' | 'largest' | 'name';


export function filterAssets(assets: AssetRow[], o: { search?: string; filter?: AssetFilter; sort?: AssetSort }): AssetRow[] {
  const q = o.search?.trim() ? fold(o.search.trim()) : '';
  const out = assets.filter((a) => {
    if (q && !fold([a.originalFilename, a.title, a.altText, a.description, a.creditLine].filter(Boolean).join(' ')).includes(q)) return false;
    switch (o.filter ?? 'all') {
      case 'missingAlt':
        return !a.altText?.trim();
      case 'unused':
        return a.usage === 0;
      case 'used':
        return a.usage > 0;
      default:
        return true;
    }
  });
  const by = o.sort ?? 'newest';
  return out.sort((a, b) => {
    if (by === 'largest') return (b.size ?? 0) - (a.size ?? 0);
    if (by === 'name') return (a.originalFilename ?? '').localeCompare(b.originalFilename ?? '', 'is');
    if (by === 'oldest') return (a._createdAt ?? '').localeCompare(b._createdAt ?? '');
    return (b._createdAt ?? '').localeCompare(a._createdAt ?? '');
  });
}

/** Group assets that share the same content hash (Sanity normally prevents this on upload). */
export function duplicateGroups(assets: AssetRow[]): AssetRow[][] {
  const map = new Map<string, AssetRow[]>();
  for (const a of assets) {
    if (!a.sha1hash) continue;
    map.set(a.sha1hash, [...(map.get(a.sha1hash) ?? []), a]);
  }
  return [...map.values()].filter((g) => g.length > 1);
}
