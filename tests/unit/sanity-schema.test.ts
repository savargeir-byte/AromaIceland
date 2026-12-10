import { describe, expect, it, vi } from 'vitest';

// The provider is server-only and talks to Sanity; neither is wanted in unit tests.
vi.mock('server-only', () => ({}));
vi.mock('@/sanity/client', () => ({
  getSanityClient: () => {
    throw new Error('network access is not allowed in unit tests');
  },
  getSanityPreviewClient: () => {
    throw new Error('network access is not allowed in unit tests');
  },
}));

import type { Availability, HomeSectionType, PageKey } from '@/lib/content/types';
import {
  ANNOUNCEMENTS_QUERY,
  APPROVED_PRODUCT_FILTER,
  CATEGORY_QUERY,
  HOME_PAGE_QUERY,
  PAGE_QUERY,
  PRODUCTS_QUERY,
  PRODUCT_QUERY,
  isAnnouncementActive,
  loc,
  mapCategory,
  mapContactInfo,
  mapCta,
  mapHomeSection,
  mapInternalHref,
  mapNavItems,
  mapPortableText,
  mapProduct,
  normalizeSalePrice,
  resolvePageStatus,
  splitParagraphs,
} from '@/lib/content/sanity-provider';
import { toImageAsset } from '@/sanity/image';
import { schemaTypes } from '@/sanity/schemaTypes';
import { SINGLETONS, SINGLETON_TYPES, STATIC_ROUTE_VALUES } from '@/sanity/schemaTypes/constants';
import {
  isAdministrator,
  isUniqueAcrossType,
  slugifyIs,
  validateDateRange,
  validateLegalApproval,
  validateSalePrice,
} from '@/sanity/schemaTypes/helpers';
import {
  PAGE_TEMPLATE_GENERAL,
  PAGE_TEMPLATE_LEGAL,
  resolveDocumentActions,
  resolveNewDocumentOptions,
  resolveTemplates,
} from '@/sanity/structure';

/* -------------------------------------------------------------------------- */
/* Helpers to introspect plain schema definitions                             */
/* -------------------------------------------------------------------------- */

type AnyDef = {
  name?: string;
  type: string;
  title?: string;
  fields?: AnyDef[];
  of?: AnyDef[];
  to?: { type: string }[];
  options?: Record<string, unknown> & { list?: { value: string }[] };
  validation?: unknown;
  preview?: { select?: Record<string, string> };
  initialValue?: unknown;
  hidden?: unknown;
  readOnly?: unknown;
};

const defs = schemaTypes as unknown as AnyDef[];
const byName = new Map(defs.map((d) => [d.name!, d]));
const typeDef = (name: string): AnyDef => {
  const def = byName.get(name);
  if (!def) throw new Error(`schema type ${name} not found`);
  return def;
};
const field = (def: AnyDef, name: string): AnyDef => {
  const f = def.fields?.find((x) => x.name === name);
  if (!f) throw new Error(`field ${name} not found on ${def.name}`);
  return f;
};
const optionValues = (def: AnyDef) => (def.options?.list ?? []).map((o) => o.value);

type RuleCall = { name: string; args: unknown[] };

/** Run a field's `validation` callback against a recording fake Rule. */
function recordRules(validation: unknown): RuleCall[] {
  const calls: RuleCall[] = [];
  const makeRule = (): unknown =>
    new Proxy(
      {},
      {
        get: (_target, prop) =>
          (...args: unknown[]) => {
            calls.push({ name: String(prop), args });
            return makeRule();
          },
      },
    );
  if (typeof validation === 'function') (validation as (r: unknown) => unknown)(makeRule());
  return calls;
}
const ruleNames = (validation: unknown) => recordRules(validation).map((c) => c.name);
const customValidator = (validation: unknown) =>
  recordRules(validation).find((c) => c.name === 'custom')?.args[0] as
    | ((value: unknown, context: unknown) => unknown)
    | undefined;

const BUILT_IN_TYPES = new Set([
  'string', 'text', 'number', 'boolean', 'datetime', 'date', 'url', 'email', 'slug', 'image', 'file',
  'reference', 'array', 'object', 'block', 'document', 'span', 'geopoint',
]);

function walkFields(def: AnyDef, visit: (f: AnyDef, owner: AnyDef) => void) {
  for (const f of def.fields ?? []) {
    visit(f, def);
    walkFields(f, visit);
    for (const m of f.of ?? []) {
      visit(m, f);
      walkFields(m, visit);
    }
  }
  for (const m of def.of ?? []) {
    visit(m, def);
    walkFields(m, visit);
  }
}

const documentTypes = defs.filter((d) => d.type === 'document');

/* -------------------------------------------------------------------------- */
/* Schema structure                                                           */
/* -------------------------------------------------------------------------- */

describe('schemaTypes', () => {
  it('has unique type names', () => {
    const names = defs.map((d) => d.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('contains every required document type', () => {
    expect(documentTypes.map((d) => d.name).sort()).toEqual(
      [
        'announcement', 'category', 'contactInfo', 'faqItem', 'footer', 'homePage',
        'navigation', 'page', 'product', 'siteSettings',
      ].sort(),
    );
  });

  it('only references types that exist', () => {
    const missing: string[] = [];
    for (const def of defs) {
      walkFields(def, (f) => {
        if (!BUILT_IN_TYPES.has(f.type) && !byName.has(f.type)) missing.push(`${def.name}: ${f.type}`);
        for (const t of f.to ?? []) if (!byName.has(t.type)) missing.push(`${def.name} → ${t.type}`);
      });
    }
    expect(missing).toEqual([]);
  });

  it.each(documentTypes.map((d) => [d.name!, d] as const))('document %s has a title and preview.select', (_n, def) => {
    expect(def.title).toBeTruthy();
    expect(def.preview?.select).toBeTruthy();
    expect(Object.keys(def.preview!.select!).length).toBeGreaterThan(0);
  });

  it('every field has a title', () => {
    const untitled: string[] = [];
    for (const def of defs) {
      for (const f of def.fields ?? []) if (!f.title) untitled.push(`${def.name}.${f.name}`);
    }
    expect(untitled).toEqual([]);
  });
});

describe('localized types', () => {
  it.each(['localeString', 'localeText', 'localeBlockContent'])('%s requires `is` and only warns for `en`', (name) => {
    const def = typeDef(name);
    expect(def.fields?.map((f) => f.name)).toEqual(['is', 'en']);
    expect(ruleNames(field(def, 'is').validation)).toContain('required');
    const en = ruleNames(field(def, 'en').validation);
    expect(en).not.toContain('required');
    expect(en).toContain('warning');
  });

  it('user-facing string/text fields are localized (raw strings only where intentional)', () => {
    // Raw strings are allowed for option lists, technical values and data that
    // is the same in both languages (names, ids, numbers, the approver's name).
    const allowedRaw = new Set([
      'localeString.is', 'localeString.en', 'localeText.is', 'localeText.en',
      'notice.text', // inside blockContent, which is already per-locale
      'contactInfo.companyName', 'contactInfo.registrationId', 'contactInfo.phone', 'contactInfo.addressLines',
      'page.approvedBy', 'product.reviewNote',
      // Read-only record of the category on the old Wix site (historical data, one language).
      'category.name', 'category.path', 'category.note',
      // Server-signed approval record: technical values written only by /api/approval.
      'approvalRecord.approvedBy', 'approvalRecord.contentHash', 'approvalRecord.signature',
    ]);
    const offenders: string[] = [];
    for (const def of defs) {
      walkFields(def, (f, owner) => {
        if (f.type !== 'string' && f.type !== 'text') return;
        if (f.options?.list) return; // option list → value is a key, not copy
        const id = `${def.name}.${f.name ?? owner.name}`;
        if (!allowedRaw.has(id)) offenders.push(id);
      });
    }
    expect(offenders).toEqual([]);
  });
});

describe('images', () => {
  it('accessibleImage has hotspot and required localized alt text', () => {
    const img = typeDef('accessibleImage');
    expect(img.type).toBe('image');
    expect(img.options?.hotspot).toBe(true);
    const alt = field(img, 'alt');
    expect(alt.type).toBe('localeString');
    expect(ruleNames(alt.validation)).toContain('required');
  });

  it('no schema uses a bare `image` type (alt text would be missing)', () => {
    const bare: string[] = [];
    for (const def of defs) {
      if (def.name === 'accessibleImage') continue;
      walkFields(def, (f) => {
        if (f.type === 'image') bare.push(`${def.name}.${f.name}`);
      });
    }
    expect(bare).toEqual([]);
  });
});

describe('product', () => {
  const product = typeDef('product');

  it('has approvalStatus pending|approved|rejected defaulting to pending and admin-only', () => {
    const f = field(product, 'approvalStatus');
    expect(optionValues(f)).toEqual(['pending', 'approved', 'rejected']);
    expect(f.initialValue).toBe('pending');
    expect(ruleNames(f.validation)).toContain('required');
    const readOnly = f.readOnly as (ctx: unknown) => boolean;
    expect(readOnly({ currentUser: { roles: [{ name: 'editor' }] } })).toBe(true);
    expect(readOnly({ currentUser: { roles: [{ name: 'administrator' }] } })).toBe(false);
  });

  it('price is a required non-negative integer', () => {
    const names = ruleNames(field(product, 'price').validation);
    expect(names).toEqual(expect.arrayContaining(['required', 'integer', 'min']));
  });

  it('salePrice must be lower than price', () => {
    const validate = customValidator(field(product, 'salePrice').validation)!;
    expect(validate).toBeTypeOf('function');
    expect(validate(undefined, { parent: { price: 5000 } })).toBe(true);
    expect(validate(3990, { parent: { price: 5000 } })).toBe(true);
    expect(validate(5000, { parent: { price: 5000 } })).toMatch(/lower/);
    expect(validate(6000, { parent: { price: 5000 } })).toMatch(/lower/);
    expect(validate(10.5, { parent: { price: 5000 } })).toMatch(/whole/);
    expect(validateSalePrice(100, undefined)).toMatch(/price first/);
  });

  it('availability options match the Availability union', () => {
    const expected: Record<Availability, true> = { in_stock: true, low_stock: true, out_of_stock: true, preorder: true };
    expect(optionValues(field(product, 'availability')).sort()).toEqual(Object.keys(expected).sort());
  });

  it('has featured, isNew, publishedAt, categories references and an images array', () => {
    expect(field(product, 'featured').type).toBe('boolean');
    expect(field(product, 'isNew').type).toBe('boolean');
    expect(field(product, 'publishedAt').type).toBe('datetime');
    const categories = field(product, 'categories');
    expect(categories.of?.[0]?.type).toBe('reference');
    expect(categories.of?.[0]?.to).toEqual([{ type: 'category' }]);
    const images = field(product, 'images');
    expect(images.of?.[0]?.type).toBe('accessibleImage');
    expect(ruleNames(images.validation)).toEqual(expect.arrayContaining(['required', 'min']));
  });
});

describe('slugs', () => {
  it('every slug field is required and uses the per-type isUnique check', () => {
    const slugFields: string[] = [];
    for (const def of documentTypes) {
      for (const f of def.fields ?? []) {
        if (f.type !== 'slug') continue;
        slugFields.push(def.name!);
        expect(f.options?.isUnique).toBe(isUniqueAcrossType);
        expect(ruleNames(f.validation)).toContain('required');
      }
    }
    expect(slugFields.sort()).toEqual(['category', 'product']);
  });

  it('isUniqueAcrossType queries the same type and excludes the document itself', async () => {
    const fetch = vi.fn(async () => 0);
    const context = {
      document: { _id: 'drafts.abc', _type: 'product' },
      getClient: () => ({ fetch }),
    };
    await expect(isUniqueAcrossType('ilmkerti', context as never)).resolves.toBe(true);
    const [query, params] = fetch.mock.calls[0] as unknown as [string, Record<string, string>];
    expect(query).toContain('_type == $type');
    expect(params).toMatchObject({ type: 'product', slug: 'ilmkerti', published: 'abc', draft: 'drafts.abc' });

    fetch.mockResolvedValueOnce(1);
    await expect(isUniqueAcrossType('ilmkerti', context as never)).resolves.toBe(false);
  });

  it('slugifyIs transliterates Icelandic characters', () => {
    expect(slugifyIs('Þæfð ullarteppi – Ísland')).toBe('thaefd-ullarteppi-island');
    expect(slugifyIs('  Ilmkerti: Birki & Mosi ')).toBe('ilmkerti-birki-mosi');
    expect(slugifyIs('Ölgerð')).toBe('olgerd');
  });
});

describe('homepage sections', () => {
  it('section `type` options exactly match HomeSectionType', () => {
    const expected: Record<HomeSectionType, true> = {
      featuredCategories: true, featuredProducts: true, newArrivals: true, offers: true, announcements: true,
      customerService: true, delivery: true, about: true, faq: true, contact: true, bento: true, imageBand: true,
    };
    const section = typeDef('homeSection');
    expect(optionValues(field(section, 'type')).sort()).toEqual(Object.keys(expected).sort());
  });

  it('sections have visible/title/intro/body/cta/limit and homePage.sections is an ordered array', () => {
    const section = typeDef('homeSection');
    for (const name of ['visible', 'title', 'intro', 'body', 'cta', 'limit']) expect(field(section, name)).toBeTruthy();
    expect(field(section, 'visible').initialValue).toBe(true);
    expect(ruleNames(field(section, 'title').validation)).toContain('required');
    const sections = field(typeDef('homePage'), 'sections');
    expect(sections.type).toBe('array');
    expect(sections.of?.[0]?.type).toBe('homeSection');
  });
});

describe('pages and legal approval', () => {
  const page = typeDef('page');

  it('page key options exactly match PageKey', () => {
    const expected: Record<PageKey, true> = {
      about: true, contact: true, faq: true, delivery: true, payment: true, terms: true, privacy: true, cookies: true,
    };
    expect(optionValues(field(page, 'key')).sort()).toEqual(Object.keys(expected).sort());
  });

  it('status is draft|approved and defaults to draft', () => {
    const status = field(page, 'status');
    expect(optionValues(status)).toEqual(['draft', 'approved']);
    expect(status.initialValue).toBe('draft');
    expect(field(page, 'approvedBy').type).toBe('string');
    expect(field(page, 'approvedAt').type).toBe('datetime');
  });

  it('approving a legal page requires approvedBy and approvedAt', () => {
    expect(validateLegalApproval({ isLegal: true, status: 'draft' })).toBe(true);
    expect(validateLegalApproval({ isLegal: true, status: 'approved' })).toMatch(/owner/);
    expect(validateLegalApproval({ isLegal: true, status: 'approved', approvedBy: 'Jón' })).toMatch(/when/);
    expect(
      validateLegalApproval({ isLegal: true, status: 'approved', approvedBy: 'Jón', approvedAt: '2026-01-01T00:00:00Z' }),
    ).toBe(true);
    const statusValidator = customValidator(field(page, 'status').validation)!;
    expect(statusValidator('approved', { document: { isLegal: true, status: 'approved' } })).not.toBe(true);
  });

  it('only administrators can change approval fields', () => {
    expect(isAdministrator({ roles: [{ name: 'administrator' }] })).toBe(true);
    expect(isAdministrator({ roles: [{ name: 'editor' }] })).toBe(false);
    expect(isAdministrator(null)).toBe(false);
  });
});

describe('other documents', () => {
  it('contactInfo has a `verified` flag defaulting to false', () => {
    const verified = field(typeDef('contactInfo'), 'verified');
    expect(verified.type).toBe('boolean');
    expect(verified.initialValue).toBe(false);
  });

  it('announcement has startsAt/endsAt with range validation', () => {
    const a = typeDef('announcement');
    expect(field(a, 'startsAt').type).toBe('datetime');
    expect(field(a, 'endsAt').type).toBe('datetime');
    expect(validateDateRange('2026-02-01', '2026-01-01')).toMatch(/after/);
    expect(validateDateRange('2026-01-01', '2026-02-01')).toBe(true);
  });

  it('rich text supports h2/h3, paragraphs, bullet lists and info|warning notices', () => {
    const block = typeDef('blockContent');
    const blockMember = block.of?.find((m) => m.type === 'block') as AnyDef & { styles: { value: string }[]; lists: { value: string }[] };
    expect(blockMember.styles.map((s) => s.value)).toEqual(['normal', 'h2', 'h3']);
    expect(blockMember.lists.map((l) => l.value)).toEqual(['bullet']);
    expect(block.of?.some((m) => m.type === 'notice')).toBe(true);
    expect(optionValues(field(typeDef('notice'), 'tone'))).toEqual(['info', 'warning']);
  });
});

/* -------------------------------------------------------------------------- */
/* Studio structure: singletons                                               */
/* -------------------------------------------------------------------------- */

describe('singletons', () => {
  it('cover site settings, navigation, homepage, footer and contact info (no unused delivery singleton)', () => {
    expect([...SINGLETON_TYPES].sort()).toEqual(
      ['contactInfo', 'footer', 'homePage', 'navigation', 'siteSettings'].sort(),
    );
    for (const s of SINGLETONS) expect(typeDef(s.type).type).toBe('document');
  });

  it('are removed from templates and the new-document menu', () => {
    const prev = [...SINGLETONS.map((s) => ({ id: s.type, schemaType: s.type })), { id: 'product', schemaType: 'product' }, { id: 'page', schemaType: 'page' }];
    const templates = resolveTemplates(prev as never).map((t) => t.id);
    expect(templates).toContain('product');
    expect(templates).toEqual(expect.arrayContaining([PAGE_TEMPLATE_GENERAL, PAGE_TEMPLATE_LEGAL]));
    for (const s of SINGLETONS) expect(templates).not.toContain(s.type);

    const items = resolveNewDocumentOptions([{ templateId: 'siteSettings' }, { templateId: 'product' }] as never);
    expect(items.map((i) => i.templateId)).toEqual(['product']);
  });

  it('cannot be duplicated, deleted or unpublished', () => {
    const actions = ['publish', 'discardChanges', 'restore', 'duplicate', 'delete', 'unpublish'].map((action) =>
      Object.assign(() => null, { action }),
    );
    const kept = resolveDocumentActions(actions as never, { schemaType: 'homePage' }).map((a) => a.action);
    expect(kept).toEqual(['publish', 'discardChanges', 'restore']);
    // Products and pages keep every default action and gain the server-verified approve / revoke actions.
    const productActions = resolveDocumentActions(actions as never, { schemaType: 'product' });
    expect(productActions).toHaveLength(actions.length + 2);
    expect(productActions.slice(-2).map((a) => a.displayName)).toEqual(['ApproveAction', 'RevokeApprovalAction']);
  });
});

/* -------------------------------------------------------------------------- */
/* Provider: GROQ + pure mappers                                              */
/* -------------------------------------------------------------------------- */

describe('sanity provider queries', () => {
  it('resolves locale with coalesce(field[$locale], field.is)', () => {
    expect(loc('title')).toBe('coalesce(title[$locale], title.is)');
    expect(PRODUCTS_QUERY).toContain('coalesce(title[$locale], title.is)');
  });

  it('only ever queries approved products', () => {
    expect(APPROVED_PRODUCT_FILTER).toContain('approvalStatus == "approved"');
    expect(PRODUCTS_QUERY).toContain(APPROVED_PRODUCT_FILTER);
    expect(PRODUCT_QUERY).toContain(APPROVED_PRODUCT_FILTER);
    // product links resolve only to approved products
    expect(HOME_PAGE_QUERY).toContain('product->approvalStatus == "approved"');
  });

  it('parameterises slugs/keys instead of interpolating them', () => {
    expect(PRODUCT_QUERY).toContain('$slug');
    expect(CATEGORY_QUERY).toContain('$slug');
    expect(PAGE_QUERY).toContain('$key');
    expect(ANNOUNCEMENTS_QUERY).not.toContain('now()');
  });
});

describe('mapInternalHref', () => {
  it('maps static routes', () => {
    for (const route of STATIC_ROUTE_VALUES) expect(mapInternalHref({ kind: 'route', route })).toEqual({ pathname: route });
  });
  it('maps product and category references', () => {
    expect(mapInternalHref({ kind: 'product', productSlug: 'ilmkerti' })).toEqual({
      pathname: '/products/[slug]',
      params: { slug: 'ilmkerti' },
    });
    expect(mapInternalHref({ kind: 'category', categorySlug: 'kerti' })).toEqual({
      pathname: '/categories/[slug]',
      params: { slug: 'kerti' },
    });
  });
  it('returns null for unknown routes, unapproved products and empty links', () => {
    expect(mapInternalHref({ kind: 'route', route: '/admin' })).toBeNull();
    expect(mapInternalHref({ kind: 'product', productSlug: null })).toBeNull();
    expect(mapInternalHref({ kind: 'other' })).toBeNull();
    expect(mapInternalHref(null)).toBeNull();
  });
  it('drops CTAs and nav items whose link cannot be resolved', () => {
    expect(mapCta({ label: 'Skoða', link: { kind: 'product', productSlug: null } })).toBeUndefined();
    expect(mapCta({ label: 'Skoða', link: { kind: 'route', route: '/products' }, variant: 'secondary' })).toEqual({
      label: 'Skoða',
      href: { pathname: '/products' },
      variant: 'secondary',
    });
    expect(
      mapNavItems([
        { label: 'Vörur', link: { kind: 'route', route: '/products' }, children: [{ label: 'X', link: null }] },
        { label: 'Broken', link: { kind: 'route', route: '/nope' } },
      ]),
    ).toEqual([{ label: 'Vörur', href: { pathname: '/products' } }]);
  });
});

describe('mapPortableText', () => {
  it('maps headings, paragraphs, grouped bullet lists and notices', () => {
    const span = (text: string) => [{ _type: 'span', text }];
    expect(
      mapPortableText([
        { _type: 'block', style: 'h2', children: span('Afhending') },
        { _type: 'block', style: 'normal', children: span('Við sendum um allt land.') },
        { _type: 'block', style: 'normal', listItem: 'bullet', children: span('Pósturinn') },
        { _type: 'block', style: 'normal', listItem: 'bullet', children: span('Dropp') },
        { _type: 'block', style: 'h3', children: span('Verð') },
        { _type: 'notice', tone: 'warning', text: 'Drög' },
        { _type: 'block', style: 'normal', children: span('   ') },
        { _type: 'unknown' },
      ]),
    ).toEqual([
      { type: 'heading', level: 2, text: 'Afhending' },
      { type: 'paragraph', text: 'Við sendum um allt land.' },
      { type: 'list', items: ['Pósturinn', 'Dropp'] },
      { type: 'heading', level: 3, text: 'Verð' },
      { type: 'notice', tone: 'warning', text: 'Drög' },
    ]);
    expect(mapPortableText(null)).toEqual([]);
  });

  it('splits plain text paragraphs on blank lines', () => {
    expect(splitParagraphs('Fyrsta.\n\nÖnnur\nlína.\r\n\r\nÞriðja.')).toEqual(['Fyrsta.', 'Önnur\nlína.', 'Þriðja.']);
    expect(splitParagraphs(undefined)).toEqual([]);
  });
});

describe('mapContactInfo', () => {
  it('never returns values from unverified contact info', () => {
    // Only the owner-approved public phone/WhatsApp channels (M10.7) are carried while unverified.
    const unverified = mapContactInfo({ verified: false, email: 'a@b.is', companyName: 'X ehf', phone: '555 1234' });
    expect(unverified).toEqual({ verified: false, phone: '555 1234' });
    expect(unverified.email).toBeUndefined();
    expect(unverified.companyName).toBeUndefined();
    expect(mapContactInfo(null)).toEqual({ verified: false });
  });
  it('returns cleaned values when verified', () => {
    expect(
      mapContactInfo({
        verified: true,
        email: 'hallo@example.is',
        addressLines: ['Laugavegur 1', '', null],
        social: [
          { network: 'instagram', url: 'https://instagram.com/x' },
          { network: 'myspace', url: 'https://x' },
          { network: 'facebook', url: 'http://insecure' },
        ],
      }),
    ).toEqual({
      verified: true,
      email: 'hallo@example.is',
      addressLines: ['Laugavegur 1'],
      social: [{ network: 'instagram', url: 'https://instagram.com/x' }],
    });
  });
});

describe('page status', () => {
  it('non-legal pages are always approved', () => {
    expect(resolvePageStatus({ isLegal: false, status: 'draft' })).toBe('approved');
  });
  it('legal pages need status + approver + date', () => {
    expect(resolvePageStatus({ isLegal: true, status: 'approved' })).toBe('draft');
    expect(resolvePageStatus({ isLegal: true, status: 'approved', approvedBy: 'Jón', approvedAt: null })).toBe('draft');
    expect(resolvePageStatus({ isLegal: true, status: 'approved', approvedBy: 'Jón', approvedAt: '2026-01-01' })).toBe(
      'approved',
    );
  });
});

describe('products, categories, sections, announcements', () => {
  const rawImage = {
    alt: 'Kerti',
    hotspot: { x: 0.5, y: 0.5 },
    crop: { top: 0, bottom: 0.5, left: 0, right: 0 },
    asset: { _id: 'image-abc-1000x800-jpg', url: 'https://cdn.sanity.io/x.jpg', metadata: { lqip: 'data:x', dimensions: { width: 1000, height: 800 } } },
  };

  it('normalizeSalePrice keeps only lower whole-number prices', () => {
    expect(normalizeSalePrice(5000, 3990)).toBe(3990);
    expect(normalizeSalePrice(5000, 5000)).toBeUndefined();
    expect(normalizeSalePrice(5000, 6000)).toBeUndefined();
    expect(normalizeSalePrice(5000, null)).toBeUndefined();
  });

  it('mapProduct produces the Product shape', () => {
    const p = mapProduct({
      _id: 'p1',
      slug: 'ilmkerti',
      title: 'Ilmkerti',
      shortDescription: 'Stutt',
      description: 'A\n\nB',
      price: 4990,
      salePrice: 5990,
      availability: 'weird',
      categorySlugs: ['kerti', null],
      images: [rawImage, { alt: 'no asset', asset: null }],
      details: [{ label: 'Stærð', value: '200 ml' }, { label: '', value: 'x' }],
      featured: true,
      isNew: null,
      publishedAt: '2026-01-01T00:00:00Z',
      seo: null,
    });
    expect(p).toMatchObject({
      id: 'p1',
      slug: 'ilmkerti',
      description: ['A', 'B'],
      price: 4990,
      availability: 'out_of_stock',
      categorySlugs: ['kerti'],
      details: [{ label: 'Stærð', value: '200 ml' }],
      featured: true,
      isNew: false,
      isDemo: false,
      seo: {},
    });
    expect(p?.salePrice).toBeUndefined();
    expect(p?.images).toHaveLength(1);
    expect(mapProduct({ _id: 'x', slug: null, title: 'T', price: 1 })).toBeNull();
  });

  it('toImageAsset maps dimensions after crop, hotspot relative to crop and lqip', () => {
    const img = toImageAsset(rawImage)!;
    expect(img.alt).toBe('Kerti');
    expect(img.url).toBeTruthy();
    expect(img.width).toBe(1000);
    expect(img.height).toBe(400);
    expect(img.hotspot).toEqual({ x: 0.5, y: 1 });
    expect(img.lqip).toBe('data:x');
    expect(toImageAsset({ asset: null })).toBeUndefined();
    expect(toImageAsset({ ...rawImage, alt: null }, 'Fallback')!.alt).toBe('Fallback');
  });

  it('mapCategory falls back to an alt-only image when none is uploaded', () => {
    expect(mapCategory({ _id: 'c', slug: 'kerti', title: 'Kerti', image: null })).toMatchObject({
      image: { alt: 'Kerti' },
      order: 9999,
      featured: false,
    });
  });

  it('mapHomeSection keeps order key, visibility and drops unknown types', () => {
    expect(mapHomeSection({ _key: 'k1', type: 'faq', visible: false, title: 'Spurningar', body: 'a\n\nb', limit: 4 })).toEqual({
      key: 'k1',
      type: 'faq',
      visible: false,
      title: 'Spurningar',
      body: ['a', 'b'],
      limit: 4,
      // an unset layout resolves to the type's default preset
      layout: 'split',
      // documents saved before the WOW-polish look fields get the default look
      visual: { preset: 'signature', intensity: 'standard', background: 'auto' },
    });
    expect(mapHomeSection({ _key: 'k2', type: 'carousel', title: 'x' })).toBeNull();
  });

  it('isAnnouncementActive respects the optional window', () => {
    const now = new Date('2026-06-15T12:00:00Z');
    expect(isAnnouncementActive({}, now)).toBe(true);
    expect(isAnnouncementActive({ startsAt: '2026-06-16T00:00:00Z' }, now)).toBe(false);
    expect(isAnnouncementActive({ endsAt: '2026-06-15T00:00:00Z' }, now)).toBe(false);
    expect(isAnnouncementActive({ startsAt: '2026-06-01T00:00:00Z', endsAt: '2026-07-01T00:00:00Z' }, now)).toBe(true);
  });
});
