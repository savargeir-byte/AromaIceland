import { describe, expect, it, vi } from 'vitest';
import { allowLocalFallback, selectProviderName, withFallback } from '@/lib/content';
import { localProvider } from '@/lib/content/local-provider';
import { withCategoryTree } from '@/lib/content/category-tree';
import type { ContentProvider, PageKey } from '@/lib/content/types';
import { locales } from '@/i18n/routing';
import { excludedProducts } from '../../scripts/migration/aroma/catalog-review';
import is from '../../messages/is.json';
import en from '../../messages/en.json';

describe('content provider selection', () => {
  it('uses local demo content unless Sanity is requested AND configured', () => {
    expect(selectProviderName({ contentSource: 'local', sanityConfigured: true })).toBe('local');
    expect(selectProviderName({ contentSource: 'sanity', sanityConfigured: false })).toBe('local');
    expect(selectProviderName({ contentSource: 'sanity', sanityConfigured: true })).toBe('sanity');
  });

  const failing = new Proxy({ name: 'sanity' } as ContentProvider, {
    get: (t, p) => (p === 'name' ? 'sanity' : async () => Promise.reject(new Error('network down'))),
  });

  it('falls back to local content outside production', async () => {
    const onFallback = vi.fn();
    const p = withFallback(failing, localProvider, { allowFallback: true, onFallback });
    const products = await p.getProducts('is');
    expect(products.length).toBeGreaterThan(0);
    expect(onFallback).toHaveBeenCalledWith('getProducts', expect.any(Error));
  });
  it('only ever falls back during local development, never on a deployment', () => {
    expect(allowLocalFallback({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toBe(true);
    expect(allowLocalFallback({ NODE_ENV: 'development', VERCEL: '1' } as NodeJS.ProcessEnv)).toBe(false);
    expect(allowLocalFallback({ NODE_ENV: 'production' } as NodeJS.ProcessEnv)).toBe(false);
    expect(allowLocalFallback({ NODE_ENV: 'test' } as NodeJS.ProcessEnv)).toBe(false);
  });
  it('re-throws when fallback is not allowed (never silently serves fixtures)', async () => {
    const p = withFallback(failing, localProvider, { allowFallback: false });
    await expect(p.getProducts('is')).rejects.toThrow('network down');
  });
});

describe('local content integrity', () => {
  it.each(locales)('every product is valid, real and locally hosted (%s)', async (locale) => {
    const [products, categories] = await Promise.all([localProvider.getProducts(locale), localProvider.getCategories(locale)]);
    const catSlugs = new Set(categories.map((c) => c.slug));
    const slugs = new Set<string>();
    for (const p of products) {
      expect(p.isDemo).toBe(false);
      // No runtime dependency on the old Wix site.
      expect(p.images.every((i) => i.url?.startsWith('/media/catalog/'))).toBe(true);
      expect(p.title.trim()).not.toBe('');
      expect(p.images.length).toBeGreaterThan(0);
      expect(p.images.every((i) => i.alt.length > 3)).toBe(true);
      expect(Number.isInteger(p.price) && p.price > 0).toBe(true);
      if (p.salePrice !== undefined) expect(p.salePrice).toBeLessThan(p.price);
      expect(p.categorySlugs.every((c) => catSlugs.has(c))).toBe(true);
      expect(slugs.has(p.slug)).toBe(false);
      slugs.add(p.slug);
    }
  });

  it('never publishes excluded (prescription / nitrite inhalant) products', async () => {
    const active = new Set((await localProvider.getProducts('is')).map((p) => p.slug));
    expect(excludedProducts.length).toBe(72);
    for (const x of excludedProducts) expect(active.has(x.slug)).toBe(false);
    expect([...active].some((slug) => /poppers|amyl|pentyl|rush|cenforce|viagra|kamagra|vidalista|cialis/.test(slug))).toBe(false);
  });

  it('exposes only verified public contact details and serves the real catalog', async () => {
    const s = await localProvider.getSiteSettings('is');
    expect(s.isDemoContent).toBe(false);
    expect(s.contact.verified).toBe(true);
    expect(s.contact.email).toBe('info@aromaiceland.is');
    expect(s.contact).toMatchObject({ salesEmail: 'sales@aromaiceland.is', ordersEmail: 'orders@aromaiceland.is', supportEmail: 'support@aromaiceland.is', noreplyEmail: 'noreply@aromaiceland.is' });
    expect(JSON.stringify(s.contact)).not.toMatch(/gmail.com/);
    // Owner-confirmed customer phone (M10.7, replaces the conflicting numbers of the old site).
    expect(s.contact.phone).toBe('777 2010');
    expect(s.contact.phoneE164).toBe('+3547772010');
    expect(s.contact.whatsappNumber).toBe('3547772010');
    expect(s.contact.addressLines).toBeUndefined();
  });

  it('keeps legal / policy pages as drafts excluded from indexing', async () => {
    const legal: PageKey[] = ['terms', 'privacy', 'cookies', 'delivery', 'payment'];
    for (const key of legal) {
      const page = await localProvider.getPage('is', key);
      expect(page?.status).toBe('draft');
      expect(page?.seo.noIndex).toBe(true);
    }
  });

  it('has hidden-able, ordered homepage sections with unique keys', async () => {
    const home = await localProvider.getHomePage('en');
    const keys = home.sections.map((s) => s.key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('the homepage bento shows the seven owner-approved tile images (2× derivatives), each linked', async () => {
    const home = await localProvider.getHomePage('is');
    const tiles = home.sections.find((s) => s.layout === 'bento')!.tiles!;
    expect(tiles.map((t) => [t.key, t.image?.url])).toEqual([
      ['toys', '/media/bento/01-sex-toys-2x.webp'],
      ['lubes', '/media/bento/02-lubes-2x.webp'],
      ['offers', '/media/bento/03-offers-2x.webp'],
      ['all', '/media/bento/04-all-products-2x.webp'],
      ['faq', '/media/bento/05-faq-2x.webp'],
      ['delivery', '/media/bento/06-delivery-2x.webp'],
      ['about', '/media/bento/07-about-2x.webp'],
    ]);
    for (const t of tiles) {
      expect(t.href).toBeTruthy();
      expect(t.image!.alt).toMatch(/^Myndskreyting: /);
      expect(t.image!.hotspot).toBeTruthy();
    }
  });

  it('the featured category rule adds no eighth tile (the Offers tile, linked to all offers, carries the "Tilboð" title)', async () => {
    const home = await withCategoryTree(localProvider).getHomePage('is');
    const tiles = home.sections.find((s) => s.layout === 'bento')!.tiles!;
    expect(tiles.map((t) => t.key)).toEqual(['toys', 'lubes', 'offers', 'all', 'faq', 'delivery', 'about']);
  });

  it('Icelandic and English content differ (no untranslated copies)', async () => {
    const [pis, pen] = await Promise.all([localProvider.getProducts('is'), localProvider.getProducts('en')]);
    // Brand-only texts (e.g. "Satisfyer Mr Rabbit") are the same in both languages.
    const same = pis.filter((p, i) => p.shortDescription === pen[i]!.shortDescription);
    expect(same.length).toBeLessThanOrEqual(2);
  });
});

type Tree = { [k: string]: string | Tree };
const flatten = (t: Tree, prefix = ''): Record<string, string> =>
  Object.entries(t).reduce<Record<string, string>>((acc, [k, v]) => {
    const key = prefix ? `${prefix}.${k}` : k;
    return typeof v === 'string' ? { ...acc, [key]: v } : { ...acc, ...flatten(v, key) };
  }, {});

describe('UI translations', () => {
  const fis = flatten(is as Tree);
  const fen = flatten(en as Tree);
  it('Icelandic and English have exactly the same keys', () => {
    expect(Object.keys(fis).sort()).toEqual(Object.keys(fen).sort());
  });
  it('no empty strings', () => {
    for (const [k, v] of [...Object.entries(fis), ...Object.entries(fen)]) expect(v.trim(), k).not.toBe('');
  });
  it('Icelandic strings are translated (identical only for brand / language names)', () => {
    const allowed = new Set(['common.languageNames.is', 'common.languageNames.en', 'meta.homeTitle', 'footer.rights']);
    const same = Object.keys(fis).filter((k) => fis[k] === fen[k] && !allowed.has(k));
    expect(same).toEqual([]);
  });
  it('Icelandic strings use real Icelandic characters (no mojibake)', () => {
    const joined = Object.values(fis).join(' ');
    expect(joined).toMatch(/[áðéíóúýþæö]/);
    expect(joined).not.toMatch(/Ã|�/);
  });
});
