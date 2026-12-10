import { describe, expect, it } from 'vitest';
import { contentHash } from '@/lib/approval/approval';
import { DELETE_ORDER, transformSanityExport, type AssetInfo, type SanityDoc, type TransformInput } from '../../scripts/d1/lib/transform';
import { migratedDatabase, type SqliteD1 } from './helpers/d1-sqlite';
import { createD1Reader } from '@/lib/content/d1-reader';

/** Sanity -> D1 transform on a neutral synthetic export, applied to the real CMS migrations. */

const ref = (id: string) => ({ _type: 'reference', _ref: id });
const L = (is: string, en?: string) => ({ _type: 'localeString', is, ...(en ? { en } : {}) });
const asset = (id: string, over: Partial<AssetInfo> = {}): AssetInfo => ({
  id,
  kind: 'image',
  mime: 'image/webp',
  ext: 'webp',
  bytes: 1000,
  sha256: id.replace(/\D/g, '').padEnd(64, 'a').slice(0, 64),
  sha1: id.replace(/\D/g, '').padEnd(40, 'b').slice(0, 40),
  width: 1500,
  height: 900,
  ...over,
});
const HERO_ID = 'image-1111111111111111111111111111111111111111-1500x900-webp';
const PRIVATE_ID = 'image-2222222222222222222222222222222222222222-800x800-webp';
const TWIN_ID = 'image-3333333333333333333333333333333333333333-600x600-webp';

function input(): TransformInput {
  const docs: SanityDoc[] = [
    { _id: 'category-x', _type: 'category', _rev: 'r1', slug: { current: 'cat-x' }, title: L('Flokkur X', 'Category X'), order: 1, featured: true, image: { asset: ref(HERO_ID), alt: L('Mynd') } },
    { _id: 'drafts.category-y', _type: 'category', _rev: 'r2', slug: { current: 'cat-y' }, title: L('Flokkur Y'), order: 2 },
    { _id: 'product-widget', _type: 'product', _rev: 'r3', approvalStatus: 'pending', price: 1000, title: L('Græja'), slug: { current: 'widget' }, images: [{ _key: 'a', asset: ref(TWIN_ID) }] },
    {
      _id: 'drafts.product-poppers-mask',
      _type: 'product',
      _rev: 'r4',
      approvalStatus: 'pending',
      price: 500,
      title: L('Bannað'),
      slug: { current: 'poppers-mask' },
      categories: [{ _key: 'k', ...ref('category-y') }],
      images: [{ _key: 'a', asset: ref(PRIVATE_ID), alt: L('Alt') }],
    },
    {
      _id: 'homePage',
      _type: 'homePage',
      _rev: 'r5',
      hero: { motion: { enabled: true }, scenes: [{ _key: 'welcome', headline: L('Halló', 'Hello'), image: { asset: ref(HERO_ID), hotspot: { x: 0.5, y: 0.4, width: 0.6, height: 0.6 } }, primaryCta: { label: L('Skoða'), link: { kind: 'route', route: '/products' } } }] },
      sections: [{ _key: 'b', type: 'bento', visible: true, tiles: [{ _key: 't', title: L('Flokkur'), link: { kind: 'category', category: ref('category-x') }, visible: true }] }],
    },
    { _id: 'navigation', _type: 'navigation', _rev: 'r6', main: [{ _key: 'Categories', label: L('Flokkar'), link: { kind: 'route', route: '/products' } }] },
    { _id: 'footer', _type: 'footer', _rev: 'r7', columns: [{ _key: 'c', title: L('Dálkur'), links: [{ _key: 'l', label: L('Tengill'), link: { kind: 'route', route: '/faq' } }] }], note: { is: 'Athugasemd' } },
    { _id: 'siteSettings', _type: 'siteSettings', _rev: 'r8', siteName: L('Vefur'), tagline: L('Slagorð'), description: { is: 'Lýsing' } },
    { _id: 'contactInfo', _type: 'contactInfo', _rev: 'r9', verified: false, email: 'owner@example.invalid' },
    { _id: 'faq-1', _type: 'faqItem', _rev: 'r10', question: L('Sp'), answer: L('Sv'), order: 1 },
    { _id: 'announcement-1', _type: 'announcement', _rev: 'r11', title: L('Tilkynning'), body: L('Texti') },
    { _id: 'page-about', _type: 'page', _rev: 'r12', key: 'about', title: L('Um okkur'), isLegal: false, status: 'draft', body: { is: [], en: [] }, seo: { title: L('SEO') } },
    { _id: 'page-terms', _type: 'page', _rev: 'r13', key: 'terms', title: L('Skilmálar'), isLegal: true, status: 'draft', body: { is: [] } },
  ];
  return {
    docs: docs.map((doc) => ({ doc, raw: JSON.stringify(doc) })),
    assets: new Map([HERO_ID, PRIVATE_ID, TWIN_ID].map((id) => [id, asset(id, id === TWIN_ID ? { width: 600, sha1: 'f'.repeat(40) } : {})])),
    staticFiles: [{ path: '/media/test/widget-1.webp', sha256: 'e'.repeat(64), sha1: 'f'.repeat(40), bytes: 900, mime: 'image/webp' }],
    repoProducts: [
      {
        id: 'aroma-widget',
        slug: 'widget',
        title: { is: 'Græja', en: 'Widget' },
        short: { is: 'Stutt', en: 'Short' },
        description: { is: ['Ein', 'Tvær'], en: ['One', 'Two'] },
        price: 1000,
        salePrice: 800,
        availability: 'in_stock',
        categories: ['cat-x'],
        images: [{ src: '/media/test/widget-1.webp', alt: { is: 'Græja mynd', en: 'Widget image' }, width: 600, height: 600 }],
        featured: true,
        isNew: false,
        publishedAt: '2026-12-07',
        approval: { by: 'Site owner', date: '2026-12-07' },
      },
    ],
    repoCategories: [],
    redirects: [
      { source: '/old', destination: '/is', permanent: true },
      { source: '/old', destination: '/is/x', permanent: true },
      { source: '/same', destination: '/same', permanent: true },
    ],
    exportedAt: '2026-12-10T09:00:00.000Z',
    imageWidths: [96, 256, 384, 640, 828, 1080, 1280, 1920],
  };
}

function count(db: SqliteD1, table: string): number {
  return Number((db.raw.prepare(`SELECT COUNT(*) AS n FROM ${table}`).get() as { n: number }).n);
}

describe('Sanity -> D1 transform', () => {
  const result = transformSanityExport(input());

  it('applies to the real migrations, twice, with matching counts and no foreign key violations', () => {
    const db = migratedDatabase();
    db.exec(result.sql);
    db.exec(result.sql);
    expect(db.raw.prepare('PRAGMA foreign_key_check').all()).toEqual([]);
    for (const [table, expected] of Object.entries(result.expected)) {
      if (table === 'products_approved') continue;
      expect(count(db, table), table).toBe(expected);
    }
  });

  it('publishes the approved repository product and keeps the restricted draft out of every public path', () => {
    const db = migratedDatabase();
    db.exec(result.sql);
    expect((db.raw.prepare('SELECT id FROM public_products').all() as { id: string }[]).map((r) => r.id)).toEqual(['product-widget']);
    const restricted = db.raw.prepare(`SELECT status, approval_status, legal_restriction, legal_restriction_tier, sanity_id FROM products WHERE slug = 'poppers-mask'`).get();
    expect(restricted).toMatchObject({ status: 'draft', approval_status: 'pending', legal_restriction_tier: 'U', sanity_id: 'drafts.product-poppers-mask' });
    expect(result.restrictedProducts).toBe(1);
    expect(db.raw.prepare(`SELECT COUNT(*) AS n FROM public_product_media WHERE product_id = 'product-poppers-mask'`).get()).toEqual({ n: 0 });
    // The approval verifies against its content hash; nothing is signed by the migration.
    const w = db.raw.prepare(`SELECT approval_scheme, approval_signature, approval_source, approval_content_hash, substantive_hash FROM products WHERE id = 'product-widget'`).get() as Record<string, string | null>;
    expect(w).toMatchObject({ approval_scheme: 'repository', approval_signature: null });
    expect(contentHash('product', JSON.parse(w.approval_source as string))).toBe(w.approval_content_hash);
    expect(w.substantive_hash).toBe(w.approval_content_hash);
  });

  it('refuses to publish a repository product that is on the legal exclusion list', () => {
    const bad = input();
    bad.repoProducts = [{ ...(bad.repoProducts[0] as (typeof bad.repoProducts)[number]), slug: 'poppers-mask' }];
    expect(() => transformSanityExport(bad)).toThrow(/legal exclusion list/);
  });

  it('keeps Sanity ids, slugs and provenance; plans KV only for assets used by public content', () => {
    const db = migratedDatabase();
    db.exec(result.sql);
    expect(db.raw.prepare(`SELECT id, sanity_id, slug FROM categories ORDER BY id`).all()).toEqual([
      { id: 'category-x', sanity_id: 'category-x', slug: 'cat-x' },
      { id: 'category-y', sanity_id: 'drafts.category-y', slug: 'cat-y' },
    ]);
    const media = Object.fromEntries((db.raw.prepare(`SELECT id, storage, key, kv_key, variants FROM media`).all() as { id: string; storage: string; key: string; kv_key: string | null; variants: string | null }[]).map((m) => [m.id, m]));
    expect(media[HERO_ID]).toMatchObject({ storage: 'kv', kv_key: expect.stringMatching(/^m\/[0-9a-f]{64}\/orig\.webp$/), variants: '[96,256,384,640,828,1080,1280]' });
    expect(media[HERO_ID]?.key).toBe(`/media/u/${media[HERO_ID]?.kv_key}`);
    expect(media[PRIVATE_ID]).toMatchObject({ storage: 'private', kv_key: null });
    expect(media['static:media/test/widget-1.webp']).toMatchObject({ storage: 'static', key: '/media/test/widget-1.webp' });
    expect(result.media.filter((m) => m.storage === 'kv').map((m) => m.id)).toEqual([HERO_ID]);
    // The Sanity twin of the static file is only an alias, never a second copy.
    expect(db.raw.prepare(`SELECT entity_id FROM entity_aliases WHERE entity_type = 'media' AND alias = ?`).get(TWIN_ID)).toEqual({ entity_id: 'static:media/test/widget-1.webp' });
    expect(count(db, 'sanity_documents')).toBe(13);
  });

  it('skips invalid and duplicate redirects', () => {
    expect(result.expected.redirects).toBe(1);
    expect(result.warnings.filter((w) => w.startsWith('redirect'))).toHaveLength(2);
  });

  it('the migrated data renders through the D1 reader (end to end)', async () => {
    const db = migratedDatabase();
    db.exec(result.sql);
    const r = createD1Reader(db, { gate: { secret: 'x'.repeat(40), production: true, preview: false }, preview: false });
    const products = await r.products('en');
    expect(products).toHaveLength(1);
    expect(products[0]).toMatchObject({ id: 'product-widget', title: 'Widget', price: 1000, salePrice: 800, categorySlugs: ['cat-x'], description: ['One', 'Two'] });
    expect(products[0]?.images[0]).toMatchObject({ url: '/media/test/widget-1.webp', alt: 'Widget image', width: 600 });
    expect((await r.categories('is')).map((c) => c.slug)).toEqual(['cat-x']);
    const home = await r.home('en');
    expect(home.hero.scenes[0]).toMatchObject({ headline: 'Hello', primaryCta: { href: { pathname: '/products' } } });
    expect(home.hero.scenes[0]?.image).toMatchObject({ width: 1500, height: 900, hotspot: { x: 0.5, y: 0.4 } });
    expect(home.sections[0]?.tiles?.[0]?.href).toEqual({ pathname: '/categories/[slug]', params: { slug: 'cat-x' } });
    expect((await r.navigation('is')).main[0]).toMatchObject({ label: 'Flokkar', categoryMenu: true });
    expect((await r.siteSettings('is')).contact).toEqual({ verified: false });
    expect((await r.page('is', 'terms'))?.status).toBe('draft');
    expect((await r.page('is', 'about'))?.seo.title).toBe('SEO');
  });
});


describe('importer and stock (D-020)', () => {
  it('does not touch the deprecated inventory tables', () => {
    expect(DELETE_ORDER.join(' ')).not.toMatch(/inventory/i);
  });
});
