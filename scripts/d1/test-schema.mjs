#!/usr/bin/env node
/**
 * Schema contract tests on isolated in-memory SQLite (Node 24 node:sqlite, no native deps).
 *
 *   node scripts/d1/test-schema.mjs [path-to-AromeIce_CMS/db/migrations]
 *
 * Applies every migration twice (idempotency), exercises the publication safeguards and views with
 * synthetic neutral rows, then applies the rollback files and checks that nothing is left.
 */
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import assert from 'node:assert/strict';

const dir = process.argv[2] || 'C:/GitHub/AromeIce_CMS/db/migrations';
const files = readdirSync(dir).filter((f) => f.endsWith('.sql')).sort();
const db = new DatabaseSync(':memory:');
db.exec('PRAGMA foreign_keys = ON');
let passed = 0;
const test = (name, fn) => {
  fn();
  passed++;
  console.log(`ok - ${name}`);
};
const throwsSql = (sql, re) => assert.throws(() => db.exec(sql), re);
const ids = (sql) => db.prepare(sql).all().map((r) => Object.values(r)[0]);

test('migrations apply twice (idempotent)', () => {
  for (let i = 0; i < 2; i++) for (const f of files) db.exec(readFileSync(join(dir, f), 'utf8'));
});

const H = 'a'.repeat(64);
const S = 'b'.repeat(64);
db.exec(`
INSERT INTO media (id, storage, key, source, mime, bytes, sha256) VALUES ('m1', 'static', '/media/x.webp', 'static', 'image/webp', 10, '${'c'.repeat(64)}');
INSERT INTO categories (id, source, slug, title_is, status) VALUES ('cat-a', 'cms', 'a', 'A', 'published');
INSERT INTO categories (id, source, slug, title_is, status, parent_id) VALUES ('cat-a1', 'cms', 'a1', 'A1', 'published', 'cat-a');
INSERT INTO products (id, source, slug, title_is, price, status, approval_status, approval_scheme, approval_content_hash, approved_by, approved_at, approval_source, substantive_hash)
  VALUES ('p1', 'repository', 'p1', 'P1', 1000, 'published', 'approved', 'repository', '${H}', 'owner', '2026-12-07', '{"title":"P1"}', '${H}');
INSERT INTO product_variants (id, product_id, is_default) VALUES ('p1:default', 'p1', 1);
INSERT INTO product_categories (product_id, category_id, position, is_primary) VALUES ('p1', 'cat-a1', 0, 1);
INSERT INTO product_media (product_id, position, media_id) VALUES ('p1', 0, 'm1');
UPDATE products SET substantive_hash = '${H}' WHERE id = 'p1';
`);

test('approved repository product is public', () => {
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1']);
  assert.deepEqual(ids('SELECT category_id FROM public_product_categories'), ['cat-a1']);
  assert.deepEqual(ids('SELECT variant_id FROM sellable_variants'), ['p1:default']);
});

test('operational flags do not invalidate approval; hidden/archived/draft remove it', () => {
  db.exec(`UPDATE products SET availability = 'low_stock', featured = 1, is_new = 1 WHERE id = 'p1'`);
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1']);
  for (const [set, reset] of [['hidden = 1', 'hidden = 0'], ['archived = 1', 'archived = 0'], [`status = 'draft'`, `status = 'published'`]]) {
    db.exec(`UPDATE products SET ${set} WHERE id = 'p1'`);
    assert.deepEqual(ids('SELECT id FROM public_products'), []);
    db.exec(`UPDATE products SET ${reset} WHERE id = 'p1'`);
  }
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1']);
});

test('substantive edit without new approval_source invalidates (trigger, fail closed)', () => {
  db.exec(`UPDATE products SET price = 900 WHERE id = 'p1'`);
  assert.equal(db.prepare(`SELECT substantive_hash h FROM products WHERE id = 'p1'`).get().h, null);
  assert.deepEqual(ids('SELECT id FROM public_products'), []);
  db.exec(`UPDATE products SET price = 1000, substantive_hash = '${H}' WHERE id = 'p1'`);
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1']);
  db.exec(`UPDATE product_media SET alt_is = 'x' WHERE product_id = 'p1'`);
  assert.deepEqual(ids('SELECT id FROM public_products'), []);
  db.exec(`UPDATE products SET substantive_hash = '${H}' WHERE id = 'p1'`);
  db.exec(`INSERT INTO seo (entity_type, entity_id, title_is) VALUES ('product', 'p1', 'x')`);
  assert.deepEqual(ids('SELECT id FROM public_products'), []);
  db.exec(`UPDATE products SET substantive_hash = '${H}' WHERE id = 'p1'`);
  // A same-value assignment is not a change.
  db.exec(`UPDATE products SET title_is = 'P1' WHERE id = 'p1'`);
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1']);
});

test('restricted product can never be approved and is never public', () => {
  throwsSql(
    `INSERT INTO products (id, source, slug, title_is, price, status, approval_status, approval_scheme, approval_content_hash, approval_signature, approved_by, approved_at, approval_source, substantive_hash, legal_restriction, legal_restriction_tier)
     VALUES ('r1', 'sanity', 'r1', 'R1', 1, 'published', 'approved', 'sanity-v1', '${H}', '${S}', 'x', 'y', '{}', '${H}', 'reason', 'R')`,
    /CHECK constraint failed/,
  );
  db.exec(`INSERT INTO products (id, source, slug, title_is, price, status, legal_restriction, legal_restriction_tier) VALUES ('r1', 'sanity', 'r1', 'R1', 1, 'published', 'reason', 'U')`);
  throwsSql(`UPDATE products SET approval_status = 'approved' WHERE id = 'r1'`, /CHECK constraint failed/);
  assert.ok(!ids('SELECT id FROM public_products').includes('r1'));
});

test('repository scheme cannot be used by CMS rows or assigned later', () => {
  throwsSql(
    `INSERT INTO products (id, source, slug, title_is, price, approval_scheme) VALUES ('c1', 'cms', 'c1', 'C1', 1, 'repository')`,
    /repository requires source repository/,
  );
  db.exec(`INSERT INTO products (id, source, slug, title_is, price) VALUES ('c1', 'cms', 'c1', 'C1', 1)`);
  throwsSql(`UPDATE products SET approval_scheme = 'repository' WHERE id = 'c1'`, /cannot be assigned/);
});

test('signed scheme without signature cannot be approved', () => {
  throwsSql(
    `UPDATE products SET status='published', approval_status = 'approved', approval_scheme = 'd1-v1', approval_content_hash = '${H}', approved_by = 'x', approved_at = 'y', approval_source = '{}' WHERE id = 'c1'`,
    /CHECK constraint failed/,
  );
});

test('category rule: hidden, archived, and hidden published parent', () => {
  assert.deepEqual(ids('SELECT id FROM public_categories ORDER BY id'), ['cat-a', 'cat-a1']);
  db.exec(`UPDATE categories SET visible = 0 WHERE id = 'cat-a'`);
  assert.deepEqual(ids('SELECT id FROM public_categories ORDER BY id'), []);
  assert.deepEqual(ids('SELECT id FROM public_products'), ['p1'], 'product stays public');
  assert.deepEqual(ids('SELECT variant_id FROM sellable_variants'), [], 'but is not sellable without a public category');
  db.exec(`UPDATE categories SET visible = 1, status = 'draft' WHERE id = 'cat-a'`);
  // Unpublished parent does not hide its child (Sanity parent-> resolves only published docs).
  assert.deepEqual(ids('SELECT id FROM public_categories ORDER BY id'), ['cat-a1']);
  db.exec(`UPDATE categories SET status = 'published' WHERE id = 'cat-a'`);
  db.exec(`UPDATE categories SET archived = 1 WHERE id = 'cat-a1'`);
  assert.deepEqual(ids('SELECT id FROM public_categories ORDER BY id'), ['cat-a']);
  db.exec(`UPDATE categories SET archived = 0 WHERE id = 'cat-a1'`);
});

test('sale price only inside the window; variant price rule', () => {
  const sale = () => db.prepare(`SELECT active_sale_price s FROM public_product_prices WHERE product_id = 'p1'`).get().s;
  const set = (sql) => {
    db.exec(`UPDATE products SET ${sql} WHERE id = 'p1'`);
    db.exec(`UPDATE products SET substantive_hash = '${H}' WHERE id = 'p1'`);
  };
  set(`sale_price = 800`);
  assert.equal(sale(), 800);
  set(`on_sale = 0`);
  assert.equal(sale(), null);
  set(`on_sale = 1, sale_start = '2999-01-01T00:00:00Z'`);
  assert.equal(sale(), null);
  set(`sale_start = '2000-01-01T00:00:00.000Z', sale_end = '2001-01-01T00:00:00Z'`);
  assert.equal(sale(), null);
  set(`sale_end = '2999-01-01T00:00:00Z'`);
  assert.equal(sale(), 800);
  set(`sale_start = 'not a date'`);
  assert.equal(sale(), null, 'unparseable date fails closed');
  set(`sale_start = NULL, sale_price = 1000`);
  assert.equal(sale(), null, 'sale price must be below price');
  set(`sale_price = 800`);
  db.exec(`UPDATE product_variants SET price = 700 WHERE id = 'p1:default'`);
  const v = db.prepare(`SELECT unit_price u, active_sale_price s FROM sellable_variants`).get();
  assert.deepEqual([v.u, v.s], [700, null], 'own variant price does not inherit the product sale');
  db.exec(`UPDATE product_variants SET price = NULL WHERE id = 'p1:default'`);
  const w = db.prepare(`SELECT unit_price u, active_sale_price s FROM sellable_variants`).get();
  assert.deepEqual([w.u, w.s], [1000, 800]);
});

test('inventory cannot go negative; movement ledger is idempotent per op', () => {
  db.exec(`INSERT INTO inventory (variant_id, quantity) VALUES ('p1:default', 2)`);
  throwsSql(`UPDATE inventory SET quantity = quantity - 3 WHERE variant_id = 'p1:default'`, /CHECK constraint failed/);
  db.exec(`INSERT INTO inventory_movements (variant_id, delta, reason, op_id) VALUES ('p1:default', -1, 'order_confirm', 'op1')`);
  throwsSql(`INSERT INTO inventory_movements (variant_id, delta, reason, op_id) VALUES ('p1:default', -1, 'order_confirm', 'op1')`, /UNIQUE/);
});

test('one primary category and one default variant per product', () => {
  db.exec(`INSERT INTO product_categories (product_id, category_id, position) VALUES ('p1', 'cat-a', 1)`);
  throwsSql(`UPDATE product_categories SET is_primary = 1 WHERE product_id = 'p1' AND category_id = 'cat-a'`, /UNIQUE/);
  throwsSql(`INSERT INTO product_variants (id, product_id, is_default) VALUES ('p1:v2', 'p1', 1)`, /UNIQUE/);
});

test('foreign keys: media in use cannot be deleted; deleting a product cascades and cleans up', () => {
  throwsSql(`DELETE FROM media WHERE id = 'm1'`, /FOREIGN KEY/);
  db.exec(`INSERT INTO media_references (media_id, entity_type, entity_id, path) VALUES ('m1', 'product', 'p1', 'gallery[0]')`);
  assert.equal(db.prepare(`SELECT usage_count c FROM media_usage WHERE media_id = 'm1'`).get().c, 1);
  db.exec(`DELETE FROM products WHERE id = 'p1'`);
  assert.equal(db.prepare(`SELECT count(*) c FROM product_media`).get().c, 0);
  assert.equal(db.prepare(`SELECT count(*) c FROM seo WHERE entity_id = 'p1'`).get().c, 0);
  assert.equal(db.prepare(`SELECT count(*) c FROM media_references`).get().c, 0);
  assert.equal(db.prepare(`SELECT live_bytes b FROM media_storage_usage WHERE storage = 'static'`).get().b, 10);
});

test('audit_events is append-only', () => {
  db.exec(`INSERT INTO audit_events (actor_label, action) VALUES ('test', 'x')`);
  throwsSql(`UPDATE audit_events SET action = 'y'`, /append-only/);
  throwsSql(`DELETE FROM audit_events`, /append-only/);
});

test('rollback files remove every object (reverse order)', () => {
  const rb = join(dir, 'rollback');
  for (const f of readdirSync(rb).filter((x) => x.endsWith('.down.sql')).sort().reverse()) db.exec(readFileSync(join(rb, f), 'utf8'));
  const left = db.prepare(`SELECT type, name FROM sqlite_master WHERE name NOT LIKE 'sqlite_%'`).all();
  assert.deepEqual(left, []);
  // ...and the schema re-applies cleanly afterwards.
  for (const f of files) db.exec(readFileSync(join(dir, f), 'utf8'));
});

console.log(`\n${passed} tests passed`);
