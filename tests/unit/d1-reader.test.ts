import { describe, expect, it } from 'vitest';
import { createApproval } from '@/lib/approval/approval';
import { passesD1ApprovalGate } from '@/lib/d1/approval';
import { activeAnnouncements, createD1Reader, D1Missing, normalizeAvailability } from '@/lib/content/d1-reader';
import { addMedia, addProduct, APPROVAL_SECRET, catalogFixture, HASH_K } from './helpers/d1-fixture';
import type { SqliteD1 } from './helpers/d1-sqlite';

/** The D1 content reader on the real CMS migrations (node:sqlite), neutral synthetic rows. */

const gate = { secret: APPROVAL_SECRET, production: true, preview: false };
const reader = (db: SqliteD1, over: Partial<{ secret: string; production: boolean; preview: boolean }> = {}) =>
  createD1Reader(db, { gate: { ...gate, ...over }, preview: over.preview ?? false });
const slugs = async (db: SqliteD1, over = {}) => (await reader(db, over).products('is')).map((p) => p.slug);

function run(db: SqliteD1, sql: string, ...params: (string | number | null)[]) {
  db.raw.prepare(sql).run(...params);
}

describe('products: the public rule (SQL view + approval gate per scheme)', () => {
  it('shows repository, sanity-v1 and d1-v1 approvals that verify, newest publication first', async () => {
    const db = catalogFixture();
    // published_at desc, then created_at asc: the d1-v1 product (2026-12-09) first, then catalog order.
    expect(await slugs(db)).toEqual(['cms', 'repo', 'sanity']);
  });

  it('never shows drafts, hidden, archived, edited-after-approval, bad signatures or restricted records', async () => {
    const db = catalogFixture();
    const all = await slugs(db);
    for (const hidden of ['pending', 'hidden', 'archived', 'edited', 'badsig', 'restricted']) expect(all).not.toContain(hidden);
  });

  it('fails closed without the signing secret in production: only the unsigned repository scheme remains', async () => {
    const db = catalogFixture();
    expect(await slugs(db, { secret: '' })).toEqual(['repo']);
    expect(await slugs(db, { secret: 'x'.repeat(40) })).toEqual(['repo']);
  });

  it('a signed record whose source changed after signing no longer verifies', async () => {
    const db = catalogFixture();
    run(db, `UPDATE products SET approval_source = json_set(approval_source, '$.price', 1) WHERE slug = 'sanity'`);
    expect(await slugs(db)).not.toContain('sanity');
  });

  it('a repository approval whose source does not match its hash is not public', async () => {
    const db = catalogFixture();
    run(db, `UPDATE products SET approval_source = json_set(approval_source, '$.price', 5) WHERE slug = 'repo'`);
    expect(await slugs(db)).not.toContain('repo');
  });

  it('draft preview shows unpublished and unapproved products flagged, but never restricted, hidden or archived ones', async () => {
    const db = catalogFixture();
    const preview = await reader(db, { preview: true }).products('is');
    const bySlug = new Map(preview.map((p) => [p.slug, p]));
    expect(bySlug.get('pending')?.previewUnapproved).toBe(true);
    expect(bySlug.get('badsig')).toBeDefined();
    expect(bySlug.get('repo')?.previewUnapproved).toBeUndefined();
    for (const gone of ['restricted', 'hidden', 'archived']) expect(bySlug.has(gone)).toBe(false);
  });

  it('applies a CMS draft over the stored product in preview only', async () => {
    const db = catalogFixture();
    run(
      db,
      `INSERT INTO content_drafts (entity_type, entity_id, origin, data) VALUES ('product', 'product-repo', 'cms', ?)`,
      JSON.stringify({ row: { title_is: 'Nýr titill', price: 1234, approval_status: 'pending', legal_restriction: null }, categories: [], media: [] }),
    );
    const published = (await reader(db).products('is')).find((p) => p.slug === 'repo');
    expect(published?.title).toBe('Vara repo');
    const draft = (await reader(db, { preview: true }).products('is')).find((p) => p.slug === 'repo');
    expect(draft).toMatchObject({ title: 'Nýr titill', price: 1234, previewUnapproved: true, categorySlugs: [], images: [] });
  });
});

describe('approval gate', () => {
  const row = (scheme: string | null) => ({
    id: 'product-x',
    approval_scheme: scheme,
    approval_content_hash: 'a'.repeat(64),
    approval_signature: 'b'.repeat(64),
    approved_by: 'A',
    approved_at: '2026-12-08',
    approval_source: '{"price":1}',
  });
  it('an unknown or missing scheme fails closed, with or without a secret, even outside production', async () => {
    for (const scheme of ['future-v2', 'sanity-v2', '', null]) {
      expect(await passesD1ApprovalGate('product', row(scheme), gate)).toBe(false);
      expect(await passesD1ApprovalGate('product', row(scheme), { ...gate, secret: '', production: false })).toBe(false);
    }
  });
  it('repository is for products only', async () => {
    expect(await passesD1ApprovalGate('page', row('repository'), gate)).toBe(false);
  });
  it('verifies sanity-v1 and d1-v1 signatures (same algorithm, different source shape)', async () => {
    for (const scheme of ['sanity-v1', 'd1-v1']) {
      const doc = { title: { is: 'x' }, price: 1 };
      const a = createApproval({ secret: APPROVAL_SECRET, documentId: 'product-x', documentType: 'product', doc, approvedBy: 'Admin' });
      const good = { ...row(scheme), approval_content_hash: a.contentHash, approval_signature: a.signature, approved_by: a.approvedBy, approved_at: a.approvedAt, approval_source: JSON.stringify(doc) };
      expect(await passesD1ApprovalGate('product', good, gate)).toBe(true);
      expect(await passesD1ApprovalGate('product', { ...good, approved_by: 'Someone else' }, gate)).toBe(false);
      expect(await passesD1ApprovalGate('product', { ...good, id: 'product-y' }, gate)).toBe(false);
    }
  });
  it('d1-v2 (Ed25519) needs no shared secret, and a signature by an unknown key or a forged one fails', async () => {
    const doc = { title: { is: 'x' }, price: 1 };
    const a = createApproval({ secret: APPROVAL_SECRET, documentId: 'product-x', documentType: 'product', doc, approvedBy: 'Admin' });
    const good = { ...row('d1-v1'), approval_content_hash: a.contentHash, approval_signature: a.signature, approved_by: a.approvedBy, approved_at: a.approvedAt, approval_source: JSON.stringify(doc) };
    // A forged d1-v2 decides even when the d1-v1 HMAC beside it is valid.
    const forged = { ...good, approval_signature_v2: `d1-v2:ed1-2026-12:${'A'.repeat(86)}` };
    expect(await passesD1ApprovalGate('product', good, gate)).toBe(true);
    expect(await passesD1ApprovalGate('product', forged, gate)).toBe(false);
    expect(await passesD1ApprovalGate('product', { ...forged, approval_signature_v2: `d1-v2:nope:${'A'.repeat(86)}` }, { ...gate, secret: '' })).toBe(false);
  });
});

describe('availability flags (D-020)', () => {
  it('derives sold-out only from the manual flags; low_stock counts as in stock; unknown fails closed', () => {
    expect(normalizeAvailability('in_stock')).toBe('in_stock');
    expect(normalizeAvailability('low_stock')).toBe('in_stock');
    expect(normalizeAvailability('preorder')).toBe('preorder');
    expect(normalizeAvailability('out_of_stock')).toBe('out_of_stock');
    expect(normalizeAvailability(null)).toBe('out_of_stock');
    expect(normalizeAvailability('3')).toBe('out_of_stock');
  });

  it('never reads stock tables or quantities', async () => {
    const db = catalogFixture();
    db.queries.length = 0;
    await reader(db).products('is');
    expect(db.queries.join(' ')).not.toMatch(/inventory|quantity|low_stock_threshold|reserved/i);
  });
});

describe('products: mapping', () => {
  it('maps text, prices, sale fields, details, images and categories like the Sanity provider', async () => {
    const db = catalogFixture();
    const products = await reader(db).products('en');
    const repo = products.find((p) => p.slug === 'repo');
    expect(repo).toMatchObject({
      id: 'product-repo',
      title: 'Product repo',
      description: ['First paragraph.', 'Second paragraph.'],
      price: 1000,
      salePrice: 800,
      availability: 'in_stock',
      featured: true,
      isDemo: false,
    });
    expect(repo?.onSale).toBeUndefined();
    // Only public categories: the hidden one is dropped; the subcategory stays.
    expect(repo?.categorySlugs).toEqual(['cat-a1']);
    expect(repo?.details).toEqual([{ label: 'Size', value: '30 ml' }]);
    expect(repo?.images).toEqual([
      { url: '/media/test/m-static.webp', alt: 'Image 1', width: 800, height: 600 },
      // Second image: no English alt, so the Icelandic alt text is used; KV media with LQIP.
      { url: `/media/u/m/${HASH_K}/orig.webp`, alt: 'Mynd 2', width: 1200, height: 800, lqip: 'data:image/png;base64,AAAA' },
    ]);
    // Locale fallback: no English title falls back to Icelandic.
    expect(products.find((p) => p.slug === 'cms')?.title).toBe('Vara cms');
    expect((await reader(db).products('is')).find((p) => p.slug === 'repo')?.title).toBe('Vara repo');
  });

  it('never exposes private media: a restricted record cannot leak its image', async () => {
    const db = catalogFixture();
    const json = JSON.stringify(await reader(db, { preview: true }).products('is'));
    expect(json).not.toContain('restricted.webp');
    expect(json).not.toContain('assets/');
  });

  it('read-only: only SELECT statements are issued', async () => {
    const db = catalogFixture();
    db.queries.length = 0;
    const r = reader(db);
    await r.products('is');
    await r.categories('is');
    expect(db.queries.length).toBeGreaterThan(0);
    for (const q of db.queries) expect(q.trim().toUpperCase()).toMatch(/^SELECT/);
    // Public views only, never the administration tables.
    expect(db.queries.join('\n')).not.toMatch(/audit_events|content_revisions|sanity_documents|admin_users|content_drafts/);
  });
});

describe('categories', () => {
  it('lists public categories in editor order with parent slugs, hiding drafts, hidden and children of hidden ones', async () => {
    const db = catalogFixture();
    const cats = await reader(db).categories('is');
    expect(cats.map((c) => c.slug)).toEqual(['cat-a', 'cat-a1', 'cat-menu']);
    expect(cats.find((c) => c.slug === 'cat-a1')?.parentSlug).toBe('cat-a');
    expect(cats.find((c) => c.slug === 'cat-menu')?.showInMenu).toBe(false);
    const a = cats.find((c) => c.slug === 'cat-a');
    expect(a).toMatchObject({ title: 'Flokkur cat-a', featured: true, order: 1 });
    expect(a?.image).toEqual({ url: '/media/test/m-static.webp', alt: 'Flokkur A mynd', width: 800, height: 600 });
    // Hero image with hotspot, no crop.
    expect(a?.heroImage).toMatchObject({ url: '/media/test/hero.webp', width: 1920, height: 1080, hotspot: { x: 0.5, y: 0.25 } });
  });
});

describe('site content', () => {
  function siteFixture() {
    const db = catalogFixture();
    run(db, `INSERT OR REPLACE INTO settings (key, value) VALUES ('siteSettings', ?)`, JSON.stringify({ siteName: { is: 'Vefur', en: 'Site' }, tagline: { is: 'Slagorð' }, description: { is: 'Lýsing', en: 'Description' } }));
    run(db, `INSERT OR REPLACE INTO settings (key, value) VALUES ('contactInfo', ?)`, JSON.stringify({ verified: false, email: 'owner@example.invalid' }));
    run(db, `INSERT OR REPLACE INTO settings (key, value) VALUES ('footer', ?)`, JSON.stringify({ note: { is: 'Athugasemd', en: 'Note' } }));
    run(db, `INSERT INTO pages (id, source, key, title_is, title_en, status, hero_settings) VALUES ('homePage', 'sanity', 'home', 'Heim', 'Home', 'published', ?)`, JSON.stringify({ motion: { enabled: true, preset: 'drift' }, visualPreset: 'immersive' }));
    run(db, `INSERT INTO hero_slides (id, page_id, key, position, headline_is, headline_en, description_is, primary_cta, image_media_id, lighting, layers) VALUES ('homePage:s1', 'homePage', 's1', 0, 'Velkomin', 'Welcome', 'Texti', ?, 'm-hero', 'cobalt', '[{"key":"l1","art":"orb","slot":"top-left"}]')`, JSON.stringify({ label: { is: 'Skoða', en: 'Shop' }, link: { kind: 'route', route: '/products' }, variant: 'primary' }));
    run(db, `INSERT INTO hero_slides (id, page_id, key, position, headline_is, visible) VALUES ('homePage:hidden', 'homePage', 'hidden', 1, 'Falin', 0)`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, title_is, layout) VALUES ('homePage:b', 'homePage', 'b', 0, 'bento', 'Uppgötvaðu', 'bento')`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, title_is, visible, item_limit) VALUES ('homePage:f', 'homePage', 'f', 1, 'featuredProducts', 'Valdar', 1, 4)`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, title_is, visible) VALUES ('homePage:empty', 'homePage', 'empty', 2, 'bento', 'Tómt', 1)`);
    run(db, `INSERT INTO section_products (section_id, position, product_id) VALUES ('homePage:f', 0, 'product-repo'), ('homePage:f', 1, 'product-pending'), ('homePage:f', 2, 'product-restricted')`);
    // Tiles: category link (public), link to a hidden category (dropped), product shot of a public and of a non-public product, hidden tile.
    run(db, `INSERT INTO bento_tiles (id, section_id, key, position, title_is, title_en, image_media_id, link_kind, link_category_id, size) VALUES ('homePage:b:t1', 'homePage:b', 't1', 0, 'Flokkur', 'Category', 'm-static', 'category', 'category-a', 'wide')`);
    run(db, `INSERT INTO bento_tiles (id, section_id, key, position, title_is, link_kind, link_category_id) VALUES ('homePage:b:t2', 'homePage:b', 't2', 1, 'Falinn flokkur', 'category', 'category-hidden')`);
    run(db, `INSERT INTO bento_tiles (id, section_id, key, position, title_is, product_id, product_position) VALUES ('homePage:b:t3', 'homePage:b', 't3', 2, 'Vara', 'product-repo', 'left')`);
    run(db, `INSERT INTO bento_tiles (id, section_id, key, position, title_is, product_id) VALUES ('homePage:b:t4', 'homePage:b', 't4', 3, 'Ósamþykkt', 'product-pending')`);
    run(db, `INSERT INTO bento_tiles (id, section_id, key, position, title_is, visible) VALUES ('homePage:b:t5', 'homePage:b', 't5', 4, 'Falin', 0)`);
    return db;
  }

  it('maps settings; contact is returned only when verified', async () => {
    const db = siteFixture();
    const s = await reader(db).siteSettings('en');
    expect(s).toMatchObject({ siteName: 'Site', tagline: 'Slagorð', description: 'Description', isDemoContent: false, contact: { verified: false } });
    expect(JSON.stringify(s)).not.toContain('owner@example.invalid');
    run(db, `UPDATE settings SET value = ? WHERE key = 'contactInfo'`, JSON.stringify({ verified: true, email: 'owner@example.invalid', social: [{ network: 'instagram', url: 'https://example.invalid/x' }, { network: 'instagram', url: 'http://insecure' }] }));
    expect((await reader(db).siteSettings('is')).contact).toEqual({ verified: true, email: 'owner@example.invalid', social: [{ network: 'instagram', url: 'https://example.invalid/x' }] });
  });

  it('throws a named error when required content is missing', async () => {
    const db = catalogFixture();
    await expect(reader(db).siteSettings('is')).rejects.toBeInstanceOf(D1Missing);
    await expect(reader(db).navigation('is')).rejects.toBeInstanceOf(D1Missing);
    await expect(reader(db).home('is')).rejects.toBeInstanceOf(D1Missing);
  });

  it('maps the home page: hero, presets, picks and bento tiles with the visibility rules', async () => {
    const db = siteFixture();
    const home = await reader(db).home('en');
    expect(home.hero.scenes).toHaveLength(1);
    expect(home.hero.scenes[0]).toMatchObject({
      key: 's1',
      headline: 'Welcome',
      lighting: 'cobalt',
      primaryCta: { label: 'Shop', href: { pathname: '/products' }, variant: 'primary' },
      layers: [{ key: 'l1', art: 'orb', slot: 'top-left' }],
    });
    expect(home.hero.scenes[0]?.image).toMatchObject({ url: '/media/test/hero.webp', width: 1920 });
    expect(home.hero.motion).toMatchObject({ enabled: true, preset: 'drift' });
    expect(home.hero.visual?.preset).toBe('immersive');

    // A bento section without a usable tile is dropped; picks keep only public products, in order.
    expect(home.sections.map((x) => x.key)).toEqual(['b', 'f']);
    const featured = home.sections.find((x) => x.key === 'f');
    expect(featured).toMatchObject({ limit: 4, productSlugs: ['repo'] });
    const tiles = home.sections.find((x) => x.key === 'b')?.tiles ?? [];
    expect(tiles.map((t) => t.key)).toEqual(['t1', 't2', 't3', 't4']);
    expect(tiles[0]).toMatchObject({ title: 'Category', size: 'wide', href: { pathname: '/categories/[slug]', params: { slug: 'cat-a' } } });
    expect(tiles[1]?.href).toBeUndefined(); // hidden category: the link is dropped
    expect(tiles[2]?.product).toMatchObject({ frame: 'plate', position: 'left', image: { url: '/media/test/m-static.webp' } });
    expect(tiles[3]?.product).toBeUndefined(); // product not public: no product layer
  });

  it('maps navigation: links to non-public targets are dropped, the category menu flag and the footer survive', async () => {
    const db = siteFixture();
    const nav = (id: string, menu: string, parent: string | null, position: number, label: string, link: [string, string | null, string | null, string | null], menuFlag = 0) =>
      run(db, `INSERT INTO navigation_items (id, menu, parent_id, key, position, label_is, label_en, link_kind, link_route, link_product_id, link_category_id, category_menu) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`, id, menu, parent, id, position, label, `${label} EN`, link[0], link[1], link[2], link[3], menuFlag);
    nav('shop', 'main', null, 0, 'Vörur', ['route', '/products', null, null]);
    nav('cats', 'main', null, 1, 'Flokkar', ['route', '/products', null, null], 1);
    nav('gone', 'main', null, 2, 'Horfin', ['category', null, null, 'category-hidden']);
    nav('prod', 'main', null, 3, 'Vara', ['product', null, 'product-repo', null]);
    nav('prod2', 'main', null, 4, 'Ekki til', ['product', null, 'product-pending', null]);
    nav('col', 'footer', null, 0, 'Dálkur', ['route', null, null, null]);
    nav('col-l', 'footer', 'col', 0, 'Tengill', ['route', '/faq', null, null]);
    nav('empty-col', 'footer', null, 1, 'Tómur', ['route', null, null, null]);
    const n = await reader(db).navigation('en');
    expect(n.main.map((i) => i.label)).toEqual(['Vörur EN', 'Flokkar EN', 'Vara EN']);
    expect(n.main[1]?.categoryMenu).toBe(true);
    expect(n.main[2]?.href).toEqual({ pathname: '/products/[slug]', params: { slug: 'repo' } });
    expect(n.footer).toEqual([{ title: 'Dálkur EN', links: [{ label: 'Tengill EN', href: { pathname: '/faq' } }] }]);
    expect(n.footerNote).toBe('Note');
  });

  it('pages: legal pages stay drafts without a verified approval and never carry imagery or sections', async () => {
    const db = siteFixture();
    run(db, `INSERT INTO pages (id, source, key, title_is, title_en, intro_is, body_is, body_en, status, hero_media_id) VALUES ('page-about', 'sanity', 'about', 'Um okkur', 'About', 'Inngangur', ?, ?, 'published', 'm-hero')`, JSON.stringify([{ _type: 'block', style: 'h2', children: [{ text: 'Fyrirsögn' }] }, { _type: 'block', children: [{ text: 'Texti' }] }]), JSON.stringify([]));
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, title_is, image_media_id) VALUES ('page-about:i', 'page-about', 'i', 0, 'imageFeature', 'Mynd', 'm-static')`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, title_is, visible, image_media_id) VALUES ('page-about:h', 'page-about', 'h', 1, 'imageFeature', 'Falið', 0, 'm-static')`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, data) VALUES ('page-about:g', 'page-about', 'g', 2, 'gallery', ?)`, JSON.stringify({ images: [{ mediaId: 'm-static' }] }));
    run(db, `INSERT INTO pages (id, source, key, title_is, is_legal, page_status, legal_approved_by, legal_approved_at, status, hero_media_id) VALUES ('page-terms', 'sanity', 'terms', 'Skilmálar', 1, 'approved', 'Owner', '2026-12-08', 'published', 'm-hero')`);
    run(db, `INSERT INTO page_sections (id, page_id, key, position, type, image_media_id) VALUES ('page-terms:i', 'page-terms', 'i', 0, 'imageFeature', 'm-static')`);

    const about = await reader(db).page('en', 'about');
    expect(about).toMatchObject({ key: 'about', title: 'About', intro: 'Inngangur', status: 'approved', isLegal: false });
    // English body is empty, so the Icelandic body is used.
    expect(about?.body).toEqual([{ type: 'heading', level: 2, text: 'Fyrirsögn' }, { type: 'paragraph', text: 'Texti' }]);
    expect(about?.hero?.image.url).toBe('/media/test/hero.webp');
    // Hidden section dropped; a gallery needs two images.
    expect(about?.sections.map((x) => x.key)).toEqual(['i']);

    // Legal: status says approved with approver and date, but there is no signed approval: draft.
    const terms = await reader(db).page('is', 'terms');
    expect(terms).toMatchObject({ isLegal: true, status: 'draft', hero: undefined, sections: [] });
    expect(await reader(db).page('is', 'privacy')).toBeNull();
  });

  it('FAQ in editor order and announcements windows evaluated at the given time', async () => {
    const db = siteFixture();
    run(db, `INSERT INTO faq_items (id, source, question_is, question_en, answer_is, sort_order) VALUES ('f2', 'cms', 'Spurning 2', 'Question 2', 'Svar 2', 2), ('f1', 'cms', 'Spurning 1', NULL, 'Svar 1', 1)`);
    run(db, `INSERT INTO faq_items (id, source, question_is, answer_is, sort_order, status) VALUES ('f3', 'cms', 'Dregin', 'Svar', 0, 'draft')`);
    expect((await reader(db).faqs('en')).map((f) => [f.id, f.question])).toEqual([['f1', 'Spurning 1'], ['f2', 'Question 2']]);

    run(db, `INSERT INTO announcements (id, source, title_is, starts_at, ends_at) VALUES ('open', 'cms', 'Opið', NULL, NULL), ('future', 'cms', 'Framtíð', '2099-01-01T00:00:00.000Z', NULL), ('past', 'cms', 'Liðið', NULL, '2020-01-01T00:00:00.000Z')`);
    const all = await reader(db).announcements('is');
    expect(all).toHaveLength(3);
    expect(activeAnnouncements(all, new Date('2026-12-10T00:00:00Z')).map((a) => a.id)).toEqual(['open']);
  });
});

describe('media rows', () => {
  it('serves only static paths below /media and content-addressed KV keys; private and deleted media never', async () => {
    const db = catalogFixture();
    addMedia(db, 'm-bad-path', { key: '/other/x.webp' });
    addMedia(db, 'm-bad-kv', { storage: 'kv', key: '/media/u/not-a-key', kv_key: 'not-a-key', source: 'upload' });
    addMedia(db, 'm-deleted', { deleted_at: '2026-12-09T00:00:00.000Z' });
    const id = addProduct(db, { slug: 'media-test', approval: 'repository', images: ['m-bad-path', 'm-bad-kv', 'm-deleted', 'm-private', 'm-static'] });
    const p = (await reader(db).products('is')).find((x) => x.id === id);
    expect(p?.images.map((i) => i.url)).toEqual(['/media/test/m-static.webp']);
  });
});
