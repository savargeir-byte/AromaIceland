import { createApproval, contentHash } from '@/lib/approval/approval';
import { migratedDatabase, type SqliteD1 } from './d1-sqlite';

/** Neutral test secret (never a real one). */
export const APPROVAL_SECRET = 'approval-test-secret-0123456789abcdefghij';
export const HASH_A = 'a'.repeat(64);
export const HASH_K = 'c'.repeat(64);

type Cols = Record<string, string | number | null>;

function insert(db: SqliteD1, table: string, row: Cols): void {
  const cols = Object.keys(row);
  db.raw.prepare(`INSERT INTO ${table} (${cols.join(', ')}) VALUES (${cols.map(() => '?').join(', ')})`).run(...(Object.values(row) as (string | number | null)[]));
}

export function addMedia(db: SqliteD1, id: string, over: Cols = {}): void {
  insert(db, 'media', { id, storage: 'static', key: `/media/test/${id}.webp`, source: 'static', mime: 'image/webp', width: 800, height: 600, bytes: 100, sha256: HASH_A, ...over });
}

export function addCategory(db: SqliteD1, id: string, slug: string, over: Cols = {}): void {
  insert(db, 'categories', { id, source: 'cms', slug, title_is: `Flokkur ${slug}`, title_en: `Category ${slug}`, status: 'published', sort_order: 10, ...over });
}

interface ProductSpec {
  slug: string;
  /** repository | sanity-v1 | d1-v1 | bad-signature | none (pending) */
  approval: 'repository' | 'sanity-v1' | 'd1-v1' | 'bad-signature' | 'none';
  categories?: string[];
  images?: string[];
  over?: Cols;
  /** Approve first, then edit this column without rewriting approval_source (trigger clears the hash). */
  editAfterApproval?: Cols;
}

/** Inserts a product the way the migration / CMS would, with a real approval record. */
export function addProduct(db: SqliteD1, spec: ProductSpec): string {
  const id = `product-${spec.slug}`;
  const source = { title: { is: `Vara ${spec.slug}`, en: `Product ${spec.slug}` }, slug: { current: spec.slug }, price: 1000 };
  const base: Cols = {
    id,
    source: spec.approval === 'repository' ? 'repository' : 'cms',
    slug: spec.slug,
    title_is: `Vara ${spec.slug}`,
    title_en: `Product ${spec.slug}`,
    short_description_is: `Stutt lýsing ${spec.slug}`,
    description_is: 'Fyrsta málsgrein.\n\nÖnnur málsgrein.',
    description_en: 'First paragraph.\n\nSecond paragraph.',
    price: 1000,
    status: 'published',
    published_at: '2026-12-07T00:00:00.000Z',
    ...spec.over,
  };
  if (spec.approval !== 'none') {
    const scheme = spec.approval === 'bad-signature' ? 'sanity-v1' : spec.approval;
    const signed = spec.approval !== 'repository';
    const record = signed
      ? createApproval({ secret: APPROVAL_SECRET, documentId: id, documentType: 'product', doc: source, approvedBy: 'Test admin', now: new Date('2026-12-08T10:00:00Z') })
      : { contentHash: contentHash('product', source), approvedBy: 'Site owner', approvedAt: '2026-12-07', signature: null };
    Object.assign(base, {
      approval_status: 'approved',
      approval_scheme: scheme,
      approval_content_hash: record.contentHash,
      approval_signature: spec.approval === 'bad-signature' ? 'f'.repeat(64) : record.signature,
      approved_by: record.approvedBy,
      approved_at: record.approvedAt,
      approval_source: JSON.stringify(source),
    });
  }
  insert(db, 'products', base);
  insert(db, 'product_variants', { id: `${id}:default`, product_id: id, is_default: 1 });
  (spec.categories ?? []).forEach((c, i) => insert(db, 'product_categories', { product_id: id, category_id: c, position: i, is_primary: i === 0 ? 1 : 0 }));
  (spec.images ?? []).forEach((m, i) => insert(db, 'product_media', { product_id: id, position: i, media_id: m, alt_is: `Mynd ${i + 1}`, alt_en: i === 0 ? `Image ${i + 1}` : null }));
  // Relations (inserted above) clear substantive_hash through the 0004 triggers: set it last.
  if (spec.approval !== 'none') db.raw.prepare(`UPDATE products SET substantive_hash = approval_content_hash WHERE id = ?`).run(id);
  if (spec.editAfterApproval) {
    const [col, value] = Object.entries(spec.editAfterApproval)[0] as [string, string | number | null];
    db.raw.prepare(`UPDATE products SET ${col} = ? WHERE id = ?`).run(value, id);
  }
  return id;
}

/** Real schema (CMS migrations) with a small neutral catalog. */
export function catalogFixture(): SqliteD1 {
  const db = migratedDatabase();
  addMedia(db, 'm-static');
  addMedia(db, 'm-kv', { storage: 'kv', key: `/media/u/m/${HASH_K}/orig.webp`, kv_key: `m/${HASH_K}/orig.webp`, source: 'upload', variants: '[96,256]', width: 1200, height: 800, lqip: 'data:image/png;base64,AAAA' });
  addMedia(db, 'm-private', { storage: 'private', key: 'assets/restricted.webp', source: 'sanity' });
  addMedia(db, 'm-hero', { key: '/media/test/hero.webp', width: 1920, height: 1080 });
  addCategory(db, 'category-a', 'cat-a', { sort_order: 1, featured: 1, image_media_id: 'm-static', image_alt_is: 'Flokkur A mynd', hero_media_id: 'm-hero', hero_hotspot: '{"x":0.5,"y":0.25,"width":0.6,"height":0.6}' });
  addCategory(db, 'category-a1', 'cat-a1', { parent_id: 'category-a', sort_order: 2 });
  addCategory(db, 'category-hidden', 'cat-hidden', { visible: 0, sort_order: 3 });
  addCategory(db, 'category-under-hidden', 'cat-under-hidden', { parent_id: 'category-hidden', sort_order: 4 });
  addCategory(db, 'category-draft', 'cat-draft', { status: 'draft', sort_order: 5 });
  addCategory(db, 'category-menu', 'cat-menu', { show_in_menu: 0, sort_order: 6 });

  addProduct(db, { slug: 'repo', approval: 'repository', categories: ['category-a1', 'category-hidden'], images: ['m-static', 'm-kv'], over: { sale_price: 800, on_sale: null, details: '[{"label":{"is":"Stærð","en":"Size"},"value":{"is":"30 ml","en":"30 ml"}}]', featured: 1, created_at: '2026-12-07T00:00:00.000Z' } });
  addProduct(db, { slug: 'sanity', approval: 'sanity-v1', categories: ['category-a'], images: ['m-static'], over: { created_at: '2026-12-07T00:00:00.001Z' } });
  addProduct(db, { slug: 'cms', approval: 'd1-v1', categories: ['category-a'], over: { created_at: '2026-12-07T00:00:00.002Z', published_at: '2026-12-09T00:00:00.000Z', title_en: null } });
  addProduct(db, { slug: 'badsig', approval: 'bad-signature', categories: ['category-a'] });
  addProduct(db, { slug: 'pending', approval: 'none', categories: ['category-a'], over: { status: 'draft' } });
  addProduct(db, { slug: 'hidden', approval: 'repository', over: { hidden: 1 } });
  addProduct(db, { slug: 'archived', approval: 'repository', over: { archived: 1 } });
  addProduct(db, { slug: 'edited', approval: 'repository', categories: ['category-a'], editAfterApproval: { price: 999 } });
  addProduct(db, {
    slug: 'restricted',
    approval: 'none',
    categories: ['category-a'],
    images: ['m-private'],
    over: { legal_restriction: 'Bíður lagalegrar staðfestingar', legal_restriction_tier: 'U' },
  });
  return db;
}
