import { describe, expect, it } from 'vitest';
import type { ValidationContext } from 'sanity';
import { schemaTypes } from '@/sanity/schemaTypes';
import { AvailabilityInput } from '@/sanity/components/inputs/AvailabilityInput';
import { CategoryPickerInput } from '@/sanity/components/inputs/CategoryPickerInput';
import { PricingPreview } from '@/sanity/components/inputs/PricingPreview';
import { AVAILABILITY_OPTIONS, STATIC_ROUTE_VALUES } from '@/sanity/schemaTypes/constants';
import {
  checkCategoryParent,
  saleSwitchWarning,
  validateCategoryParent,
  validateDateRange,
  validatePrimaryCategory,
  validateSalePrice,
} from '@/sanity/schemaTypes/helpers';

/**
 * Product / category data model in the Studio schema (V3): field contract shared
 * with the Studio tools, editor groups, permissions and the pure validators.
 * Neutral fixtures only.
 */

type AnyDef = {
  name?: string;
  type: string;
  title?: string;
  description?: string;
  group?: string | string[];
  fieldset?: string;
  groups?: { name: string; title: string; default?: boolean }[];
  fields?: AnyDef[];
  of?: (AnyDef & { options?: { filter?: unknown } })[];
  to?: { type: string }[];
  options?: Record<string, unknown>;
  validation?: unknown;
  initialValue?: unknown;
  hidden?: unknown;
  readOnly?: unknown;
  components?: Record<string, unknown>;
  preview?: { prepare?: (value: Record<string, unknown>) => { title?: string; subtitle?: string } };
};

const defs = schemaTypes as unknown as AnyDef[];
const typeDef = (name: string) => defs.find((d) => d.name === name)!;
const field = (def: AnyDef, name: string) => {
  const f = def.fields?.find((x) => x.name === name);
  if (!f) throw new Error(`field ${name} not found on ${def.name}`);
  return f;
};
const groupsOf = (f: AnyDef) => (Array.isArray(f.group) ? f.group : f.group ? [f.group] : []);

type RuleCall = { name: string; args: unknown[] };
function recordRules(validation: unknown): RuleCall[] {
  const calls: RuleCall[] = [];
  const makeRule = (): unknown =>
    new Proxy({}, { get: (_t, prop) => (...args: unknown[]) => (calls.push({ name: String(prop), args }), makeRule()) });
  if (typeof validation === 'function') (validation as (r: unknown) => unknown)(makeRule());
  return calls;
}
const customValidators = (validation: unknown) =>
  recordRules(validation)
    .filter((c) => c.name === 'custom')
    .map((c) => c.args[0] as (value: unknown, context: unknown) => unknown);

const admin = { currentUser: { roles: [{ name: 'administrator' }] } };
const editor = { currentUser: { roles: [{ name: 'editor' }] } };

const product = typeDef('product');
const category = typeDef('category');

describe('product editor groups', () => {
  it('has the seven Icelandic tabs in the agreed order, general first and default', () => {
    expect(product.groups?.map((g) => g.title)).toEqual([
      'Almennar upplýsingar',
      'Vöruflokkar',
      'Verð og lagerstaða',
      'Myndir',
      'Íslenska og enska',
      'SEO',
      'Birting og yfirferð',
    ]);
    expect(product.groups?.[0]?.default).toBe(true);
  });

  it('puts every field in at least one existing group', () => {
    const names = new Set(product.groups!.map((g) => g.name));
    for (const f of product.fields!) {
      expect(groupsOf(f).length, f.name).toBeGreaterThan(0);
      for (const g of groupsOf(f)) expect(names.has(g), `${f.name} → ${g}`).toBe(true);
    }
  });

  it('places the contract fields in sensible groups', () => {
    const groupName = (title: string) => product.groups!.find((g) => g.title === title)!.name;
    const inGroup = (fieldName: string, title: string) => expect(groupsOf(field(product, fieldName))).toContain(groupName(title));
    inGroup('title', 'Almennar upplýsingar');
    inGroup('title', 'Íslenska og enska');
    inGroup('categories', 'Vöruflokkar');
    inGroup('primaryCategory', 'Vöruflokkar');
    for (const f of ['price', 'onSale', 'salePrice', 'saleStart', 'saleEnd', 'availability']) inGroup(f, 'Verð og lagerstaða');
    inGroup('images', 'Myndir');
    inGroup('seo', 'SEO');
    for (const f of ['hidden', 'isNew', 'featured', 'archived', 'approvalStatus', 'reviewNote', 'approval']) inGroup(f, 'Birting og yfirferð');
  });

  it('every product field has Icelandic help text except the self-explanatory SEO object', () => {
    const missing = product.fields!.filter((f) => !f.description && f.name !== 'seo').map((f) => f.name);
    expect(missing).toEqual([]);
  });
});

describe('product field contract', () => {
  it('implements the shared field names and types', () => {
    expect(field(product, 'primaryCategory')).toMatchObject({ type: 'reference', to: [{ type: 'category' }] });
    expect(field(product, 'onSale')).toMatchObject({ type: 'boolean', title: 'Á tilboði' });
    expect(field(product, 'saleStart').type).toBe('datetime');
    expect(field(product, 'saleEnd').type).toBe('datetime');
    expect(field(product, 'hidden')).toMatchObject({ type: 'boolean', title: 'Falin á vefnum', initialValue: false });
    expect(AVAILABILITY_OPTIONS.find((a) => a.value === 'out_of_stock')?.title).toBe('Uppseld');
    expect(AVAILABILITY_OPTIONS.find((a) => a.value === 'in_stock')?.title).toBe('Til á lager');
  });

  it('wires the shared Studio inputs: category tree picker, live pricing preview, sold-out toggle', () => {
    expect(field(product, 'categories').components?.input).toBe(CategoryPickerInput);
    expect(field(product, 'saleEnd').components?.field).toBe(PricingPreview);
    expect(field(product, 'saleEnd').fieldset).toBe('sale');
    expect(field(product, 'availability').components?.input).toBe(AvailabilityInput);
  });

  it('new products start with the sale switched off; existing documents are untouched (initial values only apply on create)', () => {
    expect(field(product, 'onSale').initialValue).toBe(false);
  });

  it('category references offer only visible, non-archived categories', () => {
    expect(field(product, 'categories').of?.[0]?.options?.filter).toBe('visible != false && archived != true');
  });

  it('the primary category picker is limited to the chosen categories (drafts included)', () => {
    const filter = (field(product, 'primaryCategory').options as { filter: (ctx: unknown) => { filter: string; params: { ids: string[] } } }).filter;
    const result = filter({ document: { categories: [{ _ref: 'cat-a' }, { _ref: 'cat-b' }, {}] } });
    expect(result.filter).toBe('_id in $ids');
    expect(result.params.ids.sort()).toEqual(['cat-a', 'cat-b', 'drafts.cat-a', 'drafts.cat-b']);
    expect(filter({ document: {} }).params.ids).toEqual([]);
  });

  it('keeps approval fields uneditable and technical fields admin-only', () => {
    const approvalStatus = field(product, 'approvalStatus').readOnly as (ctx: unknown) => boolean;
    expect(approvalStatus(editor)).toBe(true);
    expect(approvalStatus(admin)).toBe(false);
    const approval = field(product, 'approval');
    expect(approval.readOnly).toBe(true);
    expect((approval.hidden as (ctx: unknown) => boolean)(editor)).toBe(true);
    expect((approval.hidden as (ctx: unknown) => boolean)(admin)).toBe(false);
    const reviewNote = field(product, 'reviewNote').readOnly as (ctx: unknown) => boolean;
    expect(reviewNote(editor)).toBe(true);
    expect(reviewNote(admin)).toBe(false);
  });

  it('documents in the images help text that several files can be dropped at once and the first image is the main one', () => {
    const images = field(product, 'images');
    expect(images.options?.layout).toBe('grid');
    expect(images.description).toMatch(/margar myndir/);
    expect(images.description).toMatch(/Fyrsta myndin er aðalmyndin/);
  });

  it('preview shows hidden, sold-out and the active sale with its discount', () => {
    const prepare = (product as AnyDef).preview!.prepare!;
    const p = prepare({ title: 'Prufa', price: 10000, salePrice: 8000, status: 'approved', hidden: true, availability: 'out_of_stock' });
    expect(p.subtitle).toBe('Samþykkt · Falin · Uppseld · 8.000 kr. (−20%)');
    expect(prepare({ title: 'Prufa', price: 10000, salePrice: 8000, onSale: false }).subtitle).toBe('Bíður samþykkis · 10.000 kr.');
    expect(prepare({ title: 'Prufa', price: 10000, salePrice: 8000, saleEnd: '2000-01-01T00:00:00Z' }).subtitle).toBe('Bíður samþykkis · 10.000 kr.');
  });
});

describe('price validation', () => {
  const [saleError, saleWarning] = customValidators(field(product, 'salePrice').validation);

  it('price is a required whole number ≥ 0', () => {
    const calls = recordRules(field(product, 'price').validation);
    expect(calls.map((c) => c.name)).toEqual(expect.arrayContaining(['required', 'integer', 'min']));
    expect(calls.find((c) => c.name === 'min')?.args).toEqual([0]);
  });

  it('sale price must be a positive whole number below the price (error)', () => {
    expect(saleError!(undefined, { parent: { price: 5000 } })).toBe(true);
    expect(saleError!(3990, { parent: { price: 5000 } })).toBe(true);
    expect(saleError!(5000, { parent: { price: 5000 } })).toMatch(/lægra en verðið/);
    expect(saleError!(0, { parent: { price: 5000 } })).toMatch(/hærri en 0/);
    expect(saleError!(-5, { parent: { price: 5000 } })).toMatch(/whole/);
    expect(validateSalePrice(100, undefined)).toMatch(/price first/);
  });

  it('sale price is required while "Á tilboði" is on', () => {
    expect(saleError!(undefined, { parent: { price: 5000, onSale: true } })).toMatch(/required while the product is on sale/);
    expect(saleError!(undefined, { parent: { price: 5000, onSale: false } })).toBe(true);
    expect(validateSalePrice(null, 5000, true)).toMatch(/Settu inn tilboðsverð/);
  });

  it('warns (does not block) when a sale price is set but the switch is off', () => {
    const warningCall = recordRules(field(product, 'salePrice').validation).map((c) => c.name);
    expect(warningCall).toContain('warning');
    expect(saleWarning!(3990, { parent: { onSale: false } })).toMatch(/slökkt/);
    expect(saleWarning!(3990, { parent: { onSale: true } })).toBe(true);
    expect(saleWarning!(3990, { parent: {} })).toBe(true);
    expect(saleSwitchWarning(undefined, false)).toBe(true);
  });

  it('sale end must be after sale start', () => {
    const [validateEnd] = customValidators(field(product, 'saleEnd').validation);
    expect(validateEnd!('2027-02-01T00:00:00Z', { parent: { saleStart: '2027-01-01T00:00:00Z' } })).toBe(true);
    expect(validateEnd!('2027-01-01T00:00:00Z', { parent: { saleStart: '2027-01-01T00:00:00Z' } })).toMatch(/after the start/);
    expect(validateEnd!('2026-12-01T00:00:00Z', { parent: { saleStart: '2027-01-01T00:00:00Z' } })).toMatch(/after the start/);
    expect(validateEnd!('2027-01-01T00:00:00Z', { parent: {} })).toBe(true);
    expect(validateDateRange(undefined, undefined)).toBe(true);
  });
});

describe('primary category', () => {
  it('must be one of the product categories (draft and published ids are the same category)', () => {
    const cats = [{ _ref: 'cat-a' }, { _ref: 'cat-b' }];
    expect(validatePrimaryCategory(undefined, cats)).toBe(true);
    expect(validatePrimaryCategory({ _ref: 'cat-b' }, cats)).toBe(true);
    expect(validatePrimaryCategory({ _ref: 'drafts.cat-a' }, cats)).toBe(true);
    expect(validatePrimaryCategory({ _ref: 'cat-c' }, cats)).toMatch(/Aðalflokkurinn/);
    expect(validatePrimaryCategory({ _ref: 'cat-a' }, undefined)).toMatch(/Aðalflokkurinn/);
  });

  it('is wired into the schema validation', () => {
    const [validate] = customValidators(field(product, 'primaryCategory').validation);
    expect(validate!({ _ref: 'cat-x' }, { document: { categories: [{ _ref: 'cat-a' }] } })).toMatch(/Aðalflokkurinn/);
    expect(validate!({ _ref: 'cat-a' }, { document: { categories: [{ _ref: 'cat-a' }] } })).toBe(true);
  });
});

describe('category tree rules', () => {
  // id → parent id; a two-level tree: toys › vibrators, lubes (leaf, top level).
  const tree = new Map<string, string | undefined>([
    ['toys', undefined],
    ['vibrators', 'toys'],
    ['lubes', undefined],
  ]);

  it('allows no parent, and a top-level parent for a category without subcategories', () => {
    expect(checkCategoryParent('lubes', undefined, tree)).toBe(true);
    expect(checkCategoryParent('lubes', 'toys', tree)).toBe(true);
    expect(checkCategoryParent('drafts.lubes', 'toys', tree)).toBe(true);
  });

  it('rejects itself as parent (draft or published id)', () => {
    expect(checkCategoryParent('toys', 'toys', tree)).toMatch(/eigin yfirflokkur/);
    expect(checkCategoryParent('drafts.toys', 'toys', tree)).toMatch(/eigin yfirflokkur/);
  });

  it('detects cycles, direct and indirect', () => {
    expect(checkCategoryParent('toys', 'vibrators', tree)).toMatch(/Hringtilvísun/);
    const long = new Map<string, string | undefined>([
      ['a', 'c'],
      ['b', 'a'],
      ['c', 'b'],
    ]);
    expect(checkCategoryParent('a', 'b', long)).toMatch(/Hringtilvísun/);
    // A pre-existing loop elsewhere in the data never hangs the validator.
    const broken = new Map<string, string | undefined>([
      ['x', 'y'],
      ['y', 'x'],
    ]);
    expect(checkCategoryParent('new', 'x', broken)).toMatch(/Hringtilvísun/);
  });

  it('allows at most two levels', () => {
    // vibrators is itself a subcategory → a third level.
    expect(checkCategoryParent('lubes', 'vibrators', tree)).toMatch(/tvö þrep/);
    // toys has subcategories → cannot become a subcategory itself.
    expect(checkCategoryParent('toys', 'lubes', tree)).toMatch(/hefur undirflokka/);
  });

  it('the Studio validator reads the stored tree, letting drafts override published values', async () => {
    const rows = [
      { _id: 'toys' },
      { _id: 'lubes' },
      { _id: 'vibrators', parent: 'toys' },
      // Unpublished change: lubes now sits under toys.
      { _id: 'drafts.lubes', parent: 'toys' },
    ];
    const queries: string[] = [];
    const context = {
      document: { _id: 'drafts.toys', _type: 'category' },
      getClient: () => ({ fetch: async (q: string) => (queries.push(q), rows) }),
    } as unknown as ValidationContext;
    expect(await validateCategoryParent({ _ref: 'lubes' }, context)).toMatch(/Hringtilvísun/);
    expect(queries[0]).toContain('_type == "category"');
    expect(await validateCategoryParent(undefined, context)).toBe(true);
    const [schemaValidator] = customValidators(field(category, 'parent').validation);
    await expect(schemaValidator!({ _ref: 'toys' }, context)).resolves.toMatch(/eigin yfirflokkur/);
  });
});

describe('category fields', () => {
  it('has visible (default true), parent, order, description, image and title', () => {
    expect(field(category, 'visible')).toMatchObject({ type: 'boolean', initialValue: true });
    expect(field(category, 'parent')).toMatchObject({ type: 'reference', to: [{ type: 'category' }] });
    expect(field(category, 'order').type).toBe('number');
    expect(field(category, 'title').type).toBe('localeString');
    expect(field(category, 'description').type).toBe('localeText');
    expect(field(category, 'image').type).toBe('accessibleImage');
    expect(field(category, 'slug').type).toBe('slug');
  });

  it('preview marks hidden categories', () => {
    const prepare = (category as AnyDef).preview!.prepare!;
    expect(prepare({ title: 'Flokkur', subtitle: 'flokkur', visible: false }).subtitle).toBe('/flokkur · Falinn á vefnum');
    expect(prepare({ title: 'Flokkur', subtitle: 'flokkur', showInMenu: false }).subtitle).toBe('/flokkur · Ekki í valmynd');
  });
});

describe('links', () => {
  it('editors can link to the automatic offers page', () => {
    expect(STATIC_ROUTE_VALUES).toContain('/offers');
  });
});

describe('seed builder maps the V3 catalog fields and keeps its safety rules', () => {
  it('products: primary category = first category, onSale only with a verified offer price, never hidden, never approved', async () => {
    const { buildSeedDocuments } = await import('../../scripts/sanity/build-seed');
    const docs = buildSeedDocuments().documents;
    const products = docs.filter((d) => d._type === 'product');
    expect(products.length).toBeGreaterThan(0);
    for (const p of products) {
      const cats = p.categories as { _ref: string }[];
      expect((p.primaryCategory as { _ref: string } | undefined)?._ref, p._id).toBe(cats[0]?._ref);
      expect(p.onSale, p._id).toBe(typeof p.salePrice === 'number');
      expect(p.hidden, p._id).toBe(false);
      expect(p.approvalStatus).toBe('pending');
      expect(p.approval).toBeUndefined();
      expect(p.saleStart).toBeUndefined();
      expect(p.saleEnd).toBeUndefined();
    }
    for (const c of docs.filter((d) => d._type === 'category')) expect(c.visible, c._id).toBe(true);
  });
});
