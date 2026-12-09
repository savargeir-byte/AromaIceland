import { readFileSync } from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { approvedCategories, approvedProducts } from '@/data/catalog/approved';

/**
 * Old Wix URL → new URL map (content-import/redirects.json, loaded by next.config.ts).
 * Every old URL must reach a live page in ONE permanent hop.
 */
type Redirect = { source: string; destination: string; permanent: boolean };
const redirects: Redirect[] = JSON.parse(readFileSync(path.join(process.cwd(), 'content-import', 'redirects.json'), 'utf8'));

const STATIC_PAGES = new Set(['/en/about', '/is/um-okkur', '/en/contact', '/is/hafa-samband', '/en/delivery', '/is/afhending', '/en/products', '/is/vorur']);
const productSlugs = new Set(approvedProducts.map((p) => p.slug));
const categorySlugs = new Set(approvedCategories.map((c) => c.slug));

function resolves(destination: string): boolean {
  if (STATIC_PAGES.has(destination)) return true;
  const product = /^\/(?:is\/vorur|en\/products)\/([^/]+)$/.exec(destination);
  if (product) return productSlugs.has(product[1]!);
  const category = /^\/(?:is\/flokkar|en\/categories)\/([^/]+)$/.exec(destination);
  if (category) return categorySlugs.has(category[1]!);
  return false;
}

describe('Wix redirects', () => {
  it('are permanent, unique and plain paths (no patterns)', () => {
    expect(redirects.length).toBeGreaterThan(0);
    expect(redirects.every((r) => r.permanent)).toBe(true);
    expect(new Set(redirects.map((r) => r.source)).size).toBe(redirects.length);
    for (const r of redirects) expect(`${r.source} ${r.destination}`).not.toMatch(/[?#:*()]/);
  });

  it('have no chains or loops (a destination is never another source)', () => {
    const sources = new Set(redirects.map((r) => r.source));
    expect(redirects.filter((r) => sources.has(r.destination) || r.source === r.destination)).toEqual([]);
  });

  it('every destination is a locale-prefixed page that exists in the reviewed catalog', () => {
    expect(redirects.filter((r) => !resolves(r.destination)).map((r) => r.destination)).toEqual([]);
  });

  it('Icelandic old URLs go to Icelandic pages, the rest to English', () => {
    for (const r of redirects) expect(r.destination.startsWith(r.source.startsWith('/is/') ? '/is/' : '/en/')).toBe(true);
  });
});
