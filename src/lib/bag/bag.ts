/** Pure shopping-bag logic (demonstration only – never sent to a server). */

export interface BagLine {
  slug: string;
  qty: number;
}

export const MAX_QTY = 99;
export const STORAGE_KEY = 'aroma-bag';
const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const clampQty = (n: number) => Math.max(0, Math.min(MAX_QTY, Math.floor(Number.isFinite(n) ? n : 0)));

export function addItem(lines: BagLine[], slug: string, qty = 1): BagLine[] {
  if (!SLUG_RE.test(slug) || qty <= 0) return lines;
  const existing = lines.find((l) => l.slug === slug);
  if (existing) return lines.map((l) => (l.slug === slug ? { ...l, qty: clampQty(l.qty + qty) } : l));
  return [...lines, { slug, qty: clampQty(qty) }];
}

export function setQty(lines: BagLine[], slug: string, qty: number): BagLine[] {
  const q = clampQty(qty);
  if (q === 0) return removeItem(lines, slug);
  return lines.map((l) => (l.slug === slug ? { ...l, qty: q } : l));
}

export function removeItem(lines: BagLine[], slug: string): BagLine[] {
  return lines.filter((l) => l.slug !== slug);
}

export function countItems(lines: BagLine[]): number {
  return lines.reduce((n, l) => n + l.qty, 0);
}

export function bagTotal(
  lines: BagLine[],
  products: { slug: string; price: number; salePrice?: number }[],
): number {
  const bySlug = new Map(products.map((p) => [p.slug, p]));
  return lines.reduce((sum, l) => {
    const p = bySlug.get(l.slug);
    if (!p) return sum;
    const unit = p.salePrice !== undefined && p.salePrice < p.price ? p.salePrice : p.price;
    return sum + unit * l.qty;
  }, 0);
}

/** Parse untrusted localStorage content; anything malformed is dropped. */
export function parseBag(raw: string | null): BagLine[] {
  if (!raw) return [];
  try {
    const data: unknown = JSON.parse(raw);
    if (!Array.isArray(data)) return [];
    const out: BagLine[] = [];
    for (const item of data.slice(0, 200)) {
      if (
        item &&
        typeof item === 'object' &&
        typeof (item as BagLine).slug === 'string' &&
        SLUG_RE.test((item as BagLine).slug) &&
        typeof (item as BagLine).qty === 'number'
      ) {
        const qty = clampQty((item as BagLine).qty);
        if (qty > 0 && !out.some((l) => l.slug === (item as BagLine).slug)) out.push({ slug: (item as BagLine).slug, qty });
      }
    }
    return out;
  } catch {
    return [];
  }
}
