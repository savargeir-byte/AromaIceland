/**
 * Zod schemas for every owner-supplied import record.
 *
 * These describe the *import* shape (localized source data, file references,
 * review status), not the resolved per-locale shape the website renders. The
 * runtime enums are tied to the content model in `src/lib/content/types.ts`
 * with compile-time exhaustiveness checks so the two cannot drift apart.
 *
 * Rules that must not block an import (SEO length, missing English text) are
 * NOT encoded here; they are reported as warnings by `core.ts`.
 */
import { z } from 'zod';
import type { Availability, PageKey, PortableBlock } from '../../src/lib/content/types';
import { locales, type AppPathname, type Locale } from '../../src/i18n/routing';

// ---------------------------------------------------------------------------
// Enums tied to the content model
// ---------------------------------------------------------------------------

export const AVAILABILITY = ['in_stock', 'low_stock', 'out_of_stock', 'preorder'] as const satisfies readonly Availability[];
export const PAGE_KEYS = [
  'about',
  'contact',
  'faq',
  'delivery',
  'payment',
  'terms',
  'privacy',
  'cookies',
] as const satisfies readonly PageKey[];

/** Compile-time guard: fails type-checking if types.ts gains a value that is missing here. */
type Exhaustive<Union, List extends readonly unknown[]> = [Exclude<Union, List[number]>] extends [never] ? true : false;
const availabilityIsExhaustive: Exhaustive<Availability, typeof AVAILABILITY> = true;
const pageKeysAreExhaustive: Exhaustive<PageKey, typeof PAGE_KEYS> = true;
void availabilityIsExhaustive;
void pageKeysAreExhaustive;

export const LOCALES = locales;
export type { Locale };

/** Regulated product content may only be published after owner + legal sign-off. */
export const LEGAL_REVIEW_STATUSES = ['pending', 'approved', 'rejected'] as const;
export type LegalReviewStatus = (typeof LEGAL_REVIEW_STATUSES)[number];

export const TRANSLATION_STATUSES = ['todo', 'draft', 'approved'] as const;

/** Entities that can be the target of a redirect / SEO override. */
export const ENTITY_TYPES = ['product', 'category', 'page', 'home'] as const;
export type EntityType = (typeof ENTITY_TYPES)[number];

/**
 * Static (non-dynamic) routes, written without the leading slash, that an
 * entity of type `page` may point at: e.g. `about`, `products`, `terms`.
 */
export type StaticRouteKey = Exclude<AppPathname, '/' | '/products/[slug]' | '/categories/[slug]'> extends `/${infer K}`
  ? K
  : never;

export const IMAGE_USAGES = ['product', 'category', 'hero', 'hero-mobile', 'page', 'logo', 'og', 'other'] as const;
export const IMAGE_EXTENSIONS = ['png', 'jpg', 'jpeg', 'webp', 'gif', 'svg', 'avif'] as const;

export const SEO_TITLE_MAX = 60;
export const SEO_DESCRIPTION_MAX = 160;

// ---------------------------------------------------------------------------
// Primitives
// ---------------------------------------------------------------------------

export const SLUG_REGEX = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export const slugSchema = z
  .string({ error: 'slug is required' })
  .regex(SLUG_REGEX, 'slug must be lowercase ASCII letters/digits separated by single hyphens (e.g. "ilmkerti-lavender"); no Icelandic letters, spaces or underscores');

const text = z.string({ error: 'text is required' }).trim().min(1, 'must not be empty');

/** Whole ISK, no decimals, no thousand separators, no currency suffix. */
export const iskSchema = z
  .number({
    error: (issue) =>
      issue.input === undefined
        ? 'price is required (whole ISK)'
        : `must be a whole ISK integer without separators or currency, e.g. 4990 (got ${JSON.stringify(issue.input)})`,
  })
  .int('must be a whole ISK amount (no decimals)')
  .min(0, 'must be ≥ 0')
  .max(100_000_000, 'implausibly large ISK amount');

const imageExtRegex = new RegExp(`\\.(${IMAGE_EXTENSIONS.join('|')})$`, 'i');

/** A file name/path relative to `<input>/images/`. */
export const imageFileSchema = z
  .string({ error: 'image file name is required' })
  .trim()
  .min(1, 'image file name must not be empty')
  .refine((v) => !v.includes('\\'), 'use forward slashes in image paths')
  .refine((v) => !/^([a-zA-Z]:|\/)/.test(v), 'image paths must be relative to the images/ folder')
  .refine((v) => !v.split('/').includes('..'), 'image paths must not contain ".."')
  .refine((v) => imageExtRegex.test(v), `unsupported image type; allowed: ${IMAGE_EXTENSIONS.join(', ')} (convert HEIC/TIFF/PSD first)`);

/** `is` is mandatory; `en` may be missing (reported as a missing translation, not an error). */
export const localizedRequired = z.strictObject({ is: text, en: text.optional() });
export const localizedOptional = z.strictObject({ is: text.optional(), en: text.optional() });
const localizedParagraphs = z.strictObject({
  is: z.array(text, { error: 'Icelandic text is required (at least one paragraph)' }).min(1, 'at least one paragraph is required'),
  en: z.array(text).optional(),
});

const oldUrlSchema = z
  .string()
  .trim()
  .refine((v) => v.startsWith('/') || /^https?:\/\//i.test(v), 'old URL must be a path ("/shop/x") or an absolute http(s) URL');

export const seoImportSchema = z.strictObject({
  title: localizedOptional.optional(),
  description: localizedOptional.optional(),
  noIndex: z.boolean().optional(),
  ogImage: imageFileSchema.optional(),
});

// ---------------------------------------------------------------------------
// Records
// ---------------------------------------------------------------------------

export const productImportSchema = z
  .strictObject({
    slug: slugSchema,
    title: localizedRequired,
    shortDescription: localizedRequired,
    description: localizedParagraphs,
    priceIsk: iskSchema,
    salePriceIsk: iskSchema.optional(),
    availability: z.enum(AVAILABILITY, { error: `availability must be one of: ${AVAILABILITY.join(', ')}` }),
    categories: z.array(slugSchema).default([]),
    images: z.array(imageFileSchema).default([]),
    seo: seoImportSchema.optional(),
    legalReviewStatus: z.enum(LEGAL_REVIEW_STATUSES, {
      error: `legalReviewStatus is required and must be one of: ${LEGAL_REVIEW_STATUSES.join(', ')}`,
    }),
    oldWixUrl: z.strictObject({ is: oldUrlSchema.optional(), en: oldUrlSchema.optional() }).optional(),
    featured: z.boolean().optional(),
    isNew: z.boolean().optional(),
  })
  .superRefine((p, ctx) => {
    if (p.salePriceIsk !== undefined && p.salePriceIsk >= p.priceIsk) {
      ctx.addIssue({
        code: 'custom',
        path: ['salePriceIsk'],
        message: `sale price (${p.salePriceIsk}) must be lower than price (${p.priceIsk})`,
      });
    }
  });
export type ProductImport = z.infer<typeof productImportSchema>;

export const categoryImportSchema = z.strictObject({
  slug: slugSchema,
  title: localizedRequired,
  description: localizedRequired,
  image: imageFileSchema.optional(),
  featured: z.boolean().default(false),
  order: z.number().int().min(0).default(0),
  seo: seoImportSchema.optional(),
  oldWixUrl: z.strictObject({ is: oldUrlSchema.optional(), en: oldUrlSchema.optional() }).optional(),
});
export type CategoryImport = z.infer<typeof categoryImportSchema>;

const portableBlockSchema = z.discriminatedUnion('type', [
  z.strictObject({ type: z.literal('heading'), level: z.union([z.literal(2), z.literal(3)]), text }),
  z.strictObject({ type: z.literal('paragraph'), text }),
  z.strictObject({ type: z.literal('list'), items: z.array(text).min(1) }),
  z.strictObject({ type: z.literal('notice'), tone: z.enum(['info', 'warning']), text }),
]) satisfies z.ZodType<PortableBlock>;

export const pageImportSchema = z.strictObject({
  key: z.enum(PAGE_KEYS, { error: `key must be one of: ${PAGE_KEYS.join(', ')}` }),
  title: localizedRequired,
  intro: localizedOptional.optional(),
  body: z.strictObject({
    is: z.array(portableBlockSchema).min(1, 'Icelandic body needs at least one block'),
    en: z.array(portableBlockSchema).optional(),
  }),
  isLegal: z.boolean().default(false),
  /** Legal and policy pages stay 'draft' until the owner (and legal reviewer) approves them. */
  status: z.enum(['draft', 'approved']).default('draft'),
  seo: seoImportSchema.optional(),
  oldWixUrl: z.strictObject({ is: oldUrlSchema.optional(), en: oldUrlSchema.optional() }).optional(),
});
export type PageImport = z.infer<typeof pageImportSchema>;

export const faqImportSchema = z.strictObject({
  id: slugSchema,
  group: localizedRequired,
  question: localizedRequired,
  answer: localizedRequired,
  order: z.number().int().min(0).default(0),
});
export type FaqImport = z.infer<typeof faqImportSchema>;

export const imageMapSchema = z.strictObject({
  file: imageFileSchema,
  sha256: z
    .string()
    .trim()
    .regex(/^[a-f0-9]{64}$/i, 'sha256 must be 64 hex characters (or leave it empty)')
    .optional(),
  alt: z.strictObject(
    {
      is: z.string({ error: 'alt text (alt_is) is required for every image' }).trim().min(1, 'alt text (alt_is) is required for every image'),
      en: text.optional(),
    },
    { error: 'alt text is required for every image' },
  ),
  usage: z
    .string({ error: 'usage is required' })
    .trim()
    .refine(
      (v) => (IMAGE_USAGES as readonly string[]).includes(v.split(':')[0] ?? ''),
      `usage must be "<kind>" or "<kind>:<slug>" with kind one of: ${IMAGE_USAGES.join(', ')}`,
    ),
  sourceUrl: z.url('sourceUrl must be an absolute URL (stored for provenance only, never fetched)').optional(),
  rightsConfirmed: z.boolean({ error: 'rights_confirmed must be yes/no' }),
});
export type ImageMapEntry = z.infer<typeof imageMapSchema>;

export const translationMapSchema = z.strictObject({
  key: z.string().trim().regex(/^[a-zA-Z0-9][a-zA-Z0-9_.-]*$/, 'key must be dot.separated ASCII, e.g. "home.hero.title"'),
  is: text,
  en: text.optional(),
  status: z.enum(TRANSLATION_STATUSES, { error: `status must be one of: ${TRANSLATION_STATUSES.join(', ')}` }),
});
export type TranslationEntry = z.infer<typeof translationMapSchema>;

export const slugMapSchema = z
  .strictObject({
    oldUrl: oldUrlSchema,
    locale: z.enum(locales, { error: `locale must be one of: ${locales.join(', ')}` }),
    entityType: z.enum(ENTITY_TYPES, { error: `entity_type must be one of: ${ENTITY_TYPES.join(', ')}` }),
    entitySlug: z.string().trim().default(''),
    newPath: z
      .string()
      .trim()
      .refine((v) => v.startsWith('/'), 'new_path must start with "/" (or be left empty to compute it)')
      .optional(),
  })
  .superRefine((r, ctx) => {
    if (r.entityType !== 'home' && !SLUG_REGEX.test(r.entitySlug)) {
      ctx.addIssue({ code: 'custom', path: ['entitySlug'], message: `entity_slug is required for entity_type "${r.entityType}" and must be a valid slug` });
    }
  });
export type SlugMapEntry = z.infer<typeof slugMapSchema>;

export const seoMapSchema = z
  .strictObject({
    entityType: z.enum(ENTITY_TYPES, { error: `entity_type must be one of: ${ENTITY_TYPES.join(', ')}` }),
    entitySlug: z.string().trim().default(''),
    title: localizedOptional.optional(),
    description: localizedOptional.optional(),
    ogImage: imageFileSchema.optional(),
    noIndex: z.boolean().optional(),
  })
  .superRefine((r, ctx) => {
    if (r.entityType !== 'home' && !SLUG_REGEX.test(r.entitySlug)) {
      ctx.addIssue({ code: 'custom', path: ['entitySlug'], message: `entity_slug is required for entity_type "${r.entityType}"` });
    }
  });
export type SeoMapEntry = z.infer<typeof seoMapSchema>;

/** Shape consumed by next.config (`content-import/redirects.json`). */
export const redirectSchema = z.strictObject({
  source: z.string().startsWith('/', 'source must start with "/"'),
  destination: z.string().startsWith('/', 'destination must start with "/"'),
  permanent: z.boolean(),
});
export const redirectsFileSchema = z.array(redirectSchema);
export type RedirectEntry = z.infer<typeof redirectSchema>;

// ---------------------------------------------------------------------------
// Kinds
// ---------------------------------------------------------------------------

export const RECORD_KINDS = [
  'products',
  'categories',
  'pages',
  'faq',
  'image-map',
  'translation-map',
  'slug-map',
  'seo-map',
  'redirects',
] as const;
export type RecordKind = (typeof RECORD_KINDS)[number];

export const SCHEMA_BY_KIND = {
  products: productImportSchema,
  categories: categoryImportSchema,
  pages: pageImportSchema,
  faq: faqImportSchema,
  'image-map': imageMapSchema,
  'translation-map': translationMapSchema,
  'slug-map': slugMapSchema,
  'seo-map': seoMapSchema,
  redirects: redirectSchema,
} as const satisfies Record<RecordKind, z.ZodType>;

export type RecordByKind = { [K in RecordKind]: z.infer<(typeof SCHEMA_BY_KIND)[K]> };

// ---------------------------------------------------------------------------
// Report primitives
// ---------------------------------------------------------------------------

export type Severity = 'error' | 'warning';

export interface Issue {
  severity: Severity;
  /** Stable machine-readable code, e.g. `schema`, `mojibake`, `image-missing`. */
  code: string;
  message: string;
  /** File path relative to the input directory. */
  file?: string;
  /** 1-based line (CSV / JSON text) when known. */
  line?: number;
  /** Record identifier (slug, id, key, file) when known. */
  record?: string;
  field?: string;
}
