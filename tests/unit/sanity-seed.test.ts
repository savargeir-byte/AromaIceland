import { existsSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { buildSeedDocuments, LOCAL_ASSET_PREFIX, PRODUCT_REVIEW_NOTE, toCliImportDocuments, type SanityDoc as SeedDoc } from '../../scripts/sanity/build-seed';
import { siteHero, siteHomeSections } from '@/data/site/content';
import { schemaTypes } from '@/sanity/schemaTypes';
import { SINGLETON_TYPES } from '@/sanity/schemaTypes/constants';

type Def = { name?: string; type: string; fields?: Def[]; of?: Def[]; options?: { list?: ({ value: string } | string)[] } };

const byName = new Map((schemaTypes as unknown as Def[]).map((d) => [d.name!, d]));
const SYSTEM_KEYS = new Set(['_id', '_type', '_key', '_ref', '_weak', '_sanityAsset', 'asset', 'hotspot', 'crop']);
const LEAF: Record<string, string> = { string: 'string', text: 'string', url: 'string', email: 'string', datetime: 'string', date: 'string', number: 'number', boolean: 'boolean' };

/** Field definitions that point at a named type inherit its fields / members. */
function resolve(def: Def): Def {
  if (def.fields || def.of) return def;
  const named = byName.get(def.type);
  return named && named !== def ? { ...resolve(named), options: def.options ?? named.options } : def;
}

/** Structural check of a seed value against the Studio schema. Returns human-readable errors. */
function validate(value: unknown, def: Def, at: string, errors: string[]): void {
  const d = resolve(def);
  if (value === undefined || value === null) return;
  if (Array.isArray(value)) {
    if (!d.of) return void errors.push(`${at}: array given, schema type ${d.type} is not an array`);
    const keys = new Set<string>();
    value.forEach((item, i) => {
      const itemType = (item as { _type?: string })?._type;
      const member = itemType ? d.of!.find((m) => m.type === itemType || m.name === itemType) : d.of![0];
      if (!member) return void errors.push(`${at}[${i}]: _type ${itemType} not allowed here`);
      if (item && typeof item === 'object') {
        const key = (item as { _key?: string })._key;
        if (!key) errors.push(`${at}[${i}]: missing _key`);
        else if (keys.has(key)) errors.push(`${at}[${i}]: duplicate _key ${key}`);
        else keys.add(key);
      }
      validate(item, member, `${at}[${i}]`, errors);
    });
    return;
  }
  if (d.type === 'block' || d.type === 'reference' || d.type === 'slug') return;
  if (typeof value === 'object') {
    if (!d.fields) return void errors.push(`${at}: object given, schema type ${d.type} has no fields`);
    for (const [k, v] of Object.entries(value)) {
      if (SYSTEM_KEYS.has(k)) continue;
      const field = d.fields.find((f) => f.name === k);
      if (!field) errors.push(`${at}.${k}: not a field of ${def.name ?? d.name ?? d.type}`);
      else validate(v, field, `${at}.${k}`, errors);
    }
    return;
  }
  const expected = LEAF[d.type];
  if (expected && typeof value !== expected) errors.push(`${at}: expected ${expected}, got ${typeof value}`);
  const list = d.options?.list?.map((o) => (typeof o === 'string' ? o : o.value));
  if (list && !list.includes(value as string)) errors.push(`${at}: "${String(value)}" is not one of ${list.join(', ')}`);
}

const publicDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'public');
const { documents: docs, assets } = buildSeedDocuments();
const ofType = (type: string) => docs.filter((d) => d._type === type);

describe('seed schema validator (self-check)', () => {
  it('rejects unknown fields, invalid presets, wrong types and missing keys', () => {
    const errors: string[] = [];
    const bad = {
      _id: 'homePage',
      _type: 'homePage',
      heroo: {},
      hero: { _type: 'hero', scenes: [{ _type: 'heroScene', lighting: 'disco', headline: { _type: 'localeString', is: 1 } }] },
    };
    validate(bad, byName.get('homePage')!, 'homePage', errors);
    expect(errors.join('\n')).toMatch(/heroo: not a field/);
    expect(errors.join('\n')).toMatch(/lighting: "disco" is not one of/);
    expect(errors.join('\n')).toMatch(/headline\.is: expected string/);
    expect(errors.join('\n')).toMatch(/missing _key/);
  });
});

describe('sanity seed (dry run)', () => {
  it('every document matches the Studio schema (fields, option lists, array keys)', () => {
    const errors: string[] = [];
    for (const doc of docs) {
      const def = byName.get(doc._type);
      if (!def) errors.push(`${doc._id}: unknown type ${doc._type}`);
      else validate(doc, def, doc._id, errors);
    }
    expect(errors).toEqual([]);
  });

  it('has unique ids, the singletons at their fixed ids, and only resolvable references', () => {
    const ids = docs.map((d) => d._id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const type of ['siteSettings', 'navigation', 'footer', 'homePage', 'contactInfo']) {
      expect(SINGLETON_TYPES.has(type)).toBe(true);
      expect(ofType(type).map((d) => d._id)).toEqual([type]);
    }
    const refs: string[] = [];
    const walk = (v: unknown) => {
      if (Array.isArray(v)) v.forEach(walk);
      else if (v && typeof v === 'object') {
        const r = (v as { _ref?: unknown })._ref;
        if (typeof r === 'string') refs.push(r);
        Object.values(v).forEach(walk);
      }
    };
    walk(docs);
    expect(refs.length).toBeGreaterThan(0);
    // Document references point at seeded documents; image references are placeholders for listed assets.
    const assetRefs = new Set(assets.map((a) => a.ref));
    expect(refs.filter((r) => !ids.includes(r) && !assetRefs.has(r))).toEqual([]);
    expect(refs.filter((r) => r.startsWith(LOCAL_ASSET_PREFIX)).length).toBeGreaterThan(0);
  });

  it('uses deterministic ids', () => {
    for (const d of docs) {
      if (SINGLETON_TYPES.has(d._type)) expect(d._id).toBe(d._type);
      else if (d._type === 'product') expect(d._id).toBe(`product-${(d.slug as { current: string }).current}`);
      else if (d._type === 'category') expect(d._id).toBe(`category-${(d.slug as { current: string }).current}`);
      else if (d._type === 'page') expect(d._id).toBe(`page-${d.key as string}`);
      else if (d._type === 'faqItem') expect(d._id).toMatch(/^faq-[a-z0-9-]+$/);
      expect(d._id).not.toMatch(/^(drafts|versions)\.|demo/i);
    }
    expect(JSON.stringify(buildSeedDocuments())).toBe(JSON.stringify({ documents: docs, assets }));
  });

  it('never seeds an approval: products pending, legal pages draft, contact unverified', () => {
    const products = ofType('product');
    expect(products.length).toBeGreaterThan(0);
    for (const p of products) {
      expect(p.approvalStatus).toBe('pending');
      expect(p).not.toHaveProperty('approval');
      expect(p).not.toHaveProperty('archived');
      expect(p.reviewNote).toBe(PRODUCT_REVIEW_NOTE);
    }
    for (const page of ofType('page') as (SeedDoc & { isLegal?: boolean })[]) {
      expect(page).not.toHaveProperty('approval');
      expect(page).not.toHaveProperty('approvedBy');
      if (page.isLegal) expect(page.status).toBe('draft');
    }
    expect(ofType('contactInfo')[0]!.verified).toBe(false);
    expect(JSON.stringify(docs)).not.toMatch(/"signature"/);
  });

  it('leaves out development-only texts', () => {
    const all = JSON.stringify(docs);
    expect(all).not.toMatch(/Ný vefsíða í smíðum|under construction/);
    expect(all).not.toMatch(/Vefsíða í þróun|Website in development/);
    expect(all).not.toMatch(/innkaupapokinn er eingöngu sýnishorn/);
    expect(ofType('footer')[0]).not.toHaveProperty('note');
  });

  it('the home page carries the V2 hero scenes and a bento section with tiles', () => {
    const home = ofType('homePage')[0] as SeedDoc & { hero: { scenes: unknown[] }; sections: { type: string; tiles?: unknown[] }[] };
    expect(home.hero.scenes.length).toBeGreaterThan(0);
    expect(home.sections.find((s) => s.type === 'bento')?.tiles?.length).toBeGreaterThanOrEqual(2);
  });

  it('maps the V3 homepage: Midnight Steel lighting, tile look fields, visibility and editorial images', () => {
    type Img = { asset: { _ref: string }; alt: { is: string; en: string } };
    type Tile = { visible: boolean; lighting: string; overlay: string; textPlacement: string; aspect: string; image?: Img; mobileImage?: Img; foreground?: Img };
    const home = ofType('homePage')[0] as SeedDoc & {
      hero: { scenes: { lighting: string; image?: Img; mobileImage?: Img; layers: { image?: Img; art?: string }[] }[] };
      sections: { type: string; lighting?: string; tiles?: Tile[] }[];
    };
    const lightings = [...home.hero.scenes.map((s) => s.lighting), ...home.sections.flatMap((s) => [s.lighting, ...(s.tiles ?? []).map((t) => t.lighting)])];
    for (const l of lightings.filter(Boolean)) expect(['steel', 'midnight', 'graphite', 'cobalt']).toContain(l);
    expect(JSON.stringify(home)).not.toMatch(/amethyst|nebula|"dusk"/);

    const tiles = home.sections.find((s) => s.type === 'bento')!.tiles!;
    for (const t of tiles) {
      expect(typeof t.visible).toBe('boolean');
      expect(['soft', 'medium', 'strong']).toContain(t.overlay);
      expect(['bottom-left', 'bottom-center', 'top-left', 'center']).toContain(t.textPlacement);
      expect(['auto', 'landscape', 'portrait', 'square']).toContain(t.aspect);
    }

    // Every homepage image is a local editorial placeholder that carries its alt text in both languages.
    const images: Img[] = [
      ...home.hero.scenes.flatMap((s) => [s.image, s.mobileImage, ...s.layers.map((l) => l.image)]),
      ...tiles.flatMap((t) => [t.image, t.mobileImage, t.foreground]),
    ].filter((i): i is Img => Boolean(i));
    for (const img of images) {
      expect(img.asset._ref.startsWith(`${LOCAL_ASSET_PREFIX}/media/editorial/`)).toBe(true);
      expect(img.asset._ref).toMatch(/\/media\/editorial\/[a-z0-9-]+\.webp$/);
      expect(img.alt.is.trim()).not.toBe('');
      expect(img.alt.en.trim()).not.toBe('');
      const asset = assets.find((a) => a.ref === img.asset._ref)!;
      expect(asset.alt.is).toBe(img.alt.is);
    }
    // Once the local content carries editorial imagery, the seed must carry it too.
    const localImageCount = JSON.stringify([siteHero, siteHomeSections]).match(/\/media\/editorial\//g)?.length ?? 0;
    expect(images.length).toBe(localImageCount);
  });

  it('lists every image as an asset whose file exists under public/', () => {
    expect(assets.length).toBeGreaterThan(0);
    expect(new Set(assets.map((a) => a.localPath)).size).toBe(assets.length);
    for (const a of assets) {
      expect(a.ref).toBe(`${LOCAL_ASSET_PREFIX}${a.localPath}`);
      expect(a.alt.is.trim()).not.toBe('');
    }
    expect(assets.filter((a) => !existsSync(path.join(publicDir, a.localPath)))).toEqual([]);
  });

  it('the CLI review file swaps placeholders for _sanityAsset file URLs', () => {
    const cli = JSON.stringify(toCliImportDocuments(docs, publicDir));
    expect(cli).not.toContain(LOCAL_ASSET_PREFIX);
    expect(cli).toMatch(/"_sanityAsset":"image@file:\/\/\//);
  });
});

describe('seed ↔ importer contract', () => {
  it("passes the importer's own safety check (scripts/sanity/import.ts)", async () => {
    const { assertSafeSeed } = await import('../../scripts/sanity/import');
    expect(() => assertSafeSeed(docs)).not.toThrow();
    expect(() => assertSafeSeed([...docs, { _id: 'product-x', _type: 'product', approvalStatus: 'approved' }])).toThrow(/pending/);
  });
});
