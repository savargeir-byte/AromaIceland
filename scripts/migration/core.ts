/**
 * Content-migration validation core: pure, exported functions plus a single
 * orchestrator (`runValidation`). Nothing here talks to the network, to Wix or
 * to Sanity. In dry-run mode the only files written are the reports in the
 * output directory.
 */
import { promises as fs, type Dirent } from 'node:fs';
import path from 'node:path';
import type { z } from 'zod';
import type { Locale } from '../../src/i18n/routing';
import {
  EXTENSION_FORMAT,
  decodeText,
  parseBoolean,
  parseCsv,
  parseInteger,
  parseJsonRecords,
  sha256,
  sniffImage,
  splitMulti,
  splitParagraphs,
  svgHasActiveContent,
  type ImageFormat,
} from './io';
import { computeNewPath, isNewSitePath, isStaticRouteKey, normaliseOldUrl } from './paths';
import {
  LOCALES,
  RECORD_KINDS,
  SCHEMA_BY_KIND,
  SEO_DESCRIPTION_MAX,
  SEO_TITLE_MAX,
  type EntityType,
  type ImageMapEntry,
  type Issue,
  type ProductImport,
  type RecordByKind,
  type RecordKind,
  type RedirectEntry,
} from './schemas';

export const TOOL_VERSION = '1.0.0';

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export interface RawRecord {
  kind: RecordKind;
  file: string;
  line?: number;
  record: unknown;
}

export interface Loaded<T> {
  value: T;
  file: string;
  line?: number;
  id: string;
}

export type Dataset = { [K in RecordKind]: Loaded<RecordByKind[K]>[] };

export interface FileSummary {
  file: string;
  kind: RecordKind;
  format: 'json' | 'csv';
  records: number;
  hadBom: boolean;
}

export interface DuplicateGroup {
  type: 'slug' | 'id' | 'key' | 'file' | 'title' | 'description' | 'image-content';
  kind: RecordKind | 'images';
  locale?: Locale;
  value: string;
  occurrences: string[];
  severity: 'error' | 'warning';
}

export interface MissingTranslation {
  kind: RecordKind;
  id: string;
  field: string;
  missing: Locale;
}

export interface ImageInspection {
  file: string;
  exists: boolean;
  bytes?: number;
  format?: ImageFormat;
  width?: number;
  height?: number;
  sha256?: string;
  usedBy: string[];
}

export interface ProposedRedirect extends RedirectEntry {
  origin: string;
}

export interface ValidationReport {
  tool: { name: string; version: string };
  generatedAt: string;
  mode: 'dry-run' | 'write';
  inputDir: string;
  outDir: string;
  status: 'empty' | 'ok' | 'warnings' | 'errors';
  message: string;
  files: FileSummary[];
  ignoredFiles: string[];
  counts: Record<RecordKind, number> & {
    errors: number;
    warnings: number;
    imagesReferenced: number;
    imagesFound: number;
    duplicates: number;
    missingTranslations: number;
    proposedRedirects: number;
    importableProducts: number;
  };
  translationCoverage: Record<string, { fields: number; is: number; en: number; enPercent: number }>;
  errors: Issue[];
  warnings: Issue[];
  duplicates: DuplicateGroup[];
  missingTranslations: MissingTranslation[];
  legalReview: {
    approved: { slug: string; title: string }[];
    pending: { slug: string; title: string; file: string }[];
    rejected: { slug: string; title: string; file: string }[];
    draftLegalPages: { key: string; title: string; file: string }[];
  };
  importable: {
    products: string[];
    blockedProducts: { slug: string; reasons: string[] }[];
  };
  images: ImageInspection[];
  slugMap: { oldUrl: string; locale: Locale; entityType: EntityType; entitySlug: string; newPath: string }[];
  proposedRedirects: ProposedRedirect[];
  normalizedWritten: string[];
}

// ---------------------------------------------------------------------------
// File classification & CSV mapping
// ---------------------------------------------------------------------------

/** Longest prefixes first so e.g. `image-map` wins over any shorter prefix. */
const PREFIXES: RecordKind[] = [...RECORD_KINDS].sort((a, b) => b.length - a.length);

const JSON_ONLY: RecordKind[] = ['pages'];

export function classifyFile(fileName: string): { kind: RecordKind; format: 'json' | 'csv' } | { kind: RecordKind; format: null } | null {
  const lower = fileName.toLowerCase();
  const kind = PREFIXES.find((p) => lower.startsWith(p));
  if (!kind) return null;
  const ext = path.extname(lower);
  if (ext === '.json') return { kind, format: 'json' };
  if (ext === '.csv' && !JSON_ONLY.includes(kind)) return { kind, format: 'csv' };
  return { kind, format: null };
}

interface CsvSpec {
  required: string[];
  optional: string[];
}

const SEO_COLUMNS = ['seo_title_is', 'seo_title_en', 'seo_description_is', 'seo_description_en'];

export const CSV_COLUMNS: Partial<Record<RecordKind, CsvSpec>> = {
  products: {
    required: ['slug', 'title_is', 'price_isk', 'availability', 'legal_review_status'],
    optional: [
      'title_en',
      'short_is',
      'short_en',
      'description_is',
      'description_en',
      'sale_price_isk',
      'categories',
      'images',
      ...SEO_COLUMNS,
      'old_wix_url_is',
      'old_wix_url_en',
      'featured',
      'is_new',
      'no_index',
      'og_image',
    ],
  },
  categories: {
    required: ['slug', 'title_is'],
    optional: ['title_en', 'description_is', 'description_en', 'image', 'featured', 'order', ...SEO_COLUMNS, 'old_wix_url_is', 'old_wix_url_en', 'no_index', 'og_image'],
  },
  faq: {
    required: ['id', 'question_is', 'answer_is'],
    optional: ['group_is', 'group_en', 'question_en', 'answer_en', 'order'],
  },
  'image-map': {
    required: ['file', 'alt_is', 'usage', 'rights_confirmed'],
    optional: ['sha256', 'alt_en', 'source_url'],
  },
  'translation-map': { required: ['key', 'is', 'status'], optional: ['en'] },
  'slug-map': { required: ['old_url', 'locale', 'entity_type'], optional: ['entity_slug', 'new_path'] },
  'seo-map': { required: ['entity_type'], optional: ['entity_slug', ...SEO_COLUMNS, 'og_image', 'no_index'] },
  redirects: { required: ['source', 'destination'], optional: ['permanent'] },
};

/** Removes `undefined` values; returns `undefined` when nothing is left and `keepEmpty` is false. */
function compact<T extends Record<string, unknown>>(obj: T, keepEmpty = false): Partial<T> | undefined {
  const out = Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as Partial<T>;
  return Object.keys(out).length > 0 || keepEmpty ? out : undefined;
}

const cell = (v: Record<string, string>, key: string) => (v[key] === undefined || v[key] === '' ? undefined : v[key]);
const locRequired = (v: Record<string, string>, base: string) => compact({ is: cell(v, `${base}_is`), en: cell(v, `${base}_en`) }, true);
const locOptional = (v: Record<string, string>, base: string) => compact({ is: cell(v, `${base}_is`), en: cell(v, `${base}_en`) });

function seoFromCsv(v: Record<string, string>) {
  return compact({
    title: locOptional(v, 'seo_title'),
    description: locOptional(v, 'seo_description'),
    noIndex: parseBoolean(v.no_index),
    ogImage: cell(v, 'og_image'),
  });
}

/** Maps one CSV row (lower-cased headers) to the canonical import record for `kind`. */
export function csvRowToRecord(kind: RecordKind, v: Record<string, string>): Record<string, unknown> {
  let record: Record<string, unknown>;
  switch (kind) {
    case 'products':
      record = {
        slug: cell(v, 'slug'),
        title: locRequired(v, 'title'),
        shortDescription: locRequired(v, 'short'),
        description: compact({ is: splitParagraphs(v.description_is), en: splitParagraphs(v.description_en) }, true),
        priceIsk: parseInteger(v.price_isk),
        salePriceIsk: parseInteger(v.sale_price_isk),
        availability: cell(v, 'availability'),
        categories: splitMulti(v.categories),
        images: splitMulti(v.images),
        seo: seoFromCsv(v),
        legalReviewStatus: cell(v, 'legal_review_status')?.toLowerCase(),
        oldWixUrl: locOptional(v, 'old_wix_url'),
        featured: parseBoolean(v.featured),
        isNew: parseBoolean(v.is_new),
      };
      break;
    case 'categories':
      record = {
        slug: cell(v, 'slug'),
        title: locRequired(v, 'title'),
        description: locRequired(v, 'description'),
        image: cell(v, 'image'),
        featured: parseBoolean(v.featured),
        order: parseInteger(v.order),
        seo: seoFromCsv(v),
        oldWixUrl: locOptional(v, 'old_wix_url'),
      };
      break;
    case 'faq':
      record = {
        id: cell(v, 'id'),
        group: locRequired(v, 'group'),
        question: locRequired(v, 'question'),
        answer: locRequired(v, 'answer'),
        order: parseInteger(v.order),
      };
      break;
    case 'image-map':
      record = {
        file: cell(v, 'file'),
        sha256: cell(v, 'sha256'),
        alt: locRequired(v, 'alt'),
        usage: cell(v, 'usage'),
        sourceUrl: cell(v, 'source_url'),
        rightsConfirmed: parseBoolean(v.rights_confirmed),
      };
      break;
    case 'translation-map':
      record = { key: cell(v, 'key'), is: cell(v, 'is'), en: cell(v, 'en'), status: cell(v, 'status')?.toLowerCase() };
      break;
    case 'slug-map':
      record = {
        oldUrl: cell(v, 'old_url'),
        locale: cell(v, 'locale')?.toLowerCase(),
        entityType: cell(v, 'entity_type')?.toLowerCase(),
        entitySlug: cell(v, 'entity_slug'),
        newPath: cell(v, 'new_path'),
      };
      break;
    case 'seo-map':
      record = {
        entityType: cell(v, 'entity_type')?.toLowerCase(),
        entitySlug: cell(v, 'entity_slug'),
        title: locOptional(v, 'seo_title'),
        description: locOptional(v, 'seo_description'),
        ogImage: cell(v, 'og_image'),
        noIndex: parseBoolean(v.no_index),
      };
      break;
    case 'redirects':
      record = { source: cell(v, 'source'), destination: cell(v, 'destination'), permanent: parseBoolean(v.permanent) ?? true };
      break;
    case 'pages':
      throw new Error('pages must be supplied as JSON');
  }
  return compact(record, true) as Record<string, unknown>;
}

// ---------------------------------------------------------------------------
// Loading
// ---------------------------------------------------------------------------

export interface LoadedFileResult {
  summary: FileSummary;
  raws: RawRecord[];
  issues: Issue[];
}

/** Parses the text of one import file into raw (not yet validated) records. */
export function loadRecordsFromBuffer(buffer: Uint8Array, file: string, kind: RecordKind, format: 'json' | 'csv'): LoadedFileResult {
  const decoded = decodeText(buffer, file);
  const issues: Issue[] = [...decoded.issues];
  const raws: RawRecord[] = [];
  if (format === 'json') {
    const parsed = parseJsonRecords(decoded.text, file);
    issues.push(...parsed.issues);
    for (const r of parsed.records) raws.push({ kind, file, line: r.line, record: r.record });
  } else {
    const parsed = parseCsv(decoded.text, file);
    issues.push(...parsed.issues);
    const spec = CSV_COLUMNS[kind];
    if (spec && parsed.headers.length > 0) {
      const missing = spec.required.filter((c) => !parsed.headers.includes(c));
      const known = new Set([...spec.required, ...spec.optional]);
      const unknown = parsed.headers.filter((h) => !known.has(h));
      if (unknown.length > 0) {
        issues.push({ severity: 'warning', code: 'csv-unknown-column', file, line: 1, message: `Unknown column(s) ignored: ${unknown.join(', ')}` });
      }
      if (missing.length > 0) {
        issues.push({ severity: 'error', code: 'csv-missing-column', file, line: 1, message: `Missing required column(s): ${missing.join(', ')} – rows were not validated` });
      } else {
        for (const row of parsed.rows) raws.push({ kind, file, line: row.line, record: csvRowToRecord(kind, row.values) });
      }
    }
  }
  return { summary: { file, kind, format, records: raws.length, hadBom: decoded.hadBom }, raws, issues };
}

// ---------------------------------------------------------------------------
// Schema validation
// ---------------------------------------------------------------------------

export function recordId(kind: RecordKind, record: unknown, fallback = '?'): string {
  if (!record || typeof record !== 'object') return fallback;
  const r = record as Record<string, unknown>;
  const pick = (...keys: string[]) => keys.map((k) => r[k]).find((v) => typeof v === 'string' && v !== '') as string | undefined;
  switch (kind) {
    case 'pages':
      return pick('key') ?? fallback;
    case 'faq':
      return pick('id') ?? fallback;
    case 'image-map':
      return pick('file') ?? fallback;
    case 'translation-map':
      return pick('key') ?? fallback;
    case 'slug-map':
      return pick('oldUrl') ?? fallback;
    case 'seo-map':
      return `${pick('entityType') ?? '?'}:${pick('entitySlug') ?? ''}`;
    case 'redirects':
      return pick('source') ?? fallback;
    default:
      return pick('slug') ?? fallback;
  }
}

/** Validates raw records of one kind against its schema. */
export function validateRecords<K extends RecordKind>(kind: K, raws: RawRecord[]): { valid: Loaded<RecordByKind[K]>[]; issues: Issue[] } {
  const schema = SCHEMA_BY_KIND[kind] as unknown as z.ZodType<RecordByKind[K]>;
  const valid: Loaded<RecordByKind[K]>[] = [];
  const issues: Issue[] = [];
  raws.forEach((raw, index) => {
    const id = recordId(kind, raw.record, `#${index + 1}`);
    const result = schema.safeParse(raw.record);
    if (result.success) {
      valid.push({ value: result.data, file: raw.file, line: raw.line, id });
    } else {
      for (const zi of result.error.issues) {
        issues.push({
          severity: 'error',
          code: 'schema',
          file: raw.file,
          line: raw.line,
          record: id,
          field: zi.path.map(String).join('.') || undefined,
          message: zi.message,
        });
      }
    }
  });
  return { valid, issues };
}

/** Schema validation + per-record warnings + legal gating notes for products. */
export function validateProducts(records: unknown[], file = '(inline)'): { valid: Loaded<ProductImport>[]; issues: Issue[] } {
  const { valid, issues } = validateRecords(
    'products',
    records.map((record) => ({ kind: 'products' as const, file, record })),
  );
  for (const p of valid) issues.push(...productWarnings(p));
  return { valid, issues };
}

// ---------------------------------------------------------------------------
// Per-record warnings, translations, SEO
// ---------------------------------------------------------------------------

type LocalizedLike = { is?: unknown; en?: unknown } | undefined;

/** Localized fields of a validated record, keyed by dotted field name. */
export function localizedFields(kind: RecordKind, value: unknown): [string, LocalizedLike][] {
  const r = value as Record<string, unknown>;
  const seo = (r.seo ?? {}) as Record<string, LocalizedLike>;
  const seoFields: [string, LocalizedLike][] = [
    ['seo.title', seo.title],
    ['seo.description', seo.description],
  ];
  const f = (name: string): [string, LocalizedLike] => [name, r[name] as LocalizedLike];
  switch (kind) {
    case 'products':
      return [f('title'), f('shortDescription'), f('description'), ...seoFields];
    case 'categories':
      return [f('title'), f('description'), ...seoFields];
    case 'pages':
      return [f('title'), f('intro'), f('body'), ...seoFields];
    case 'faq':
      return [f('group'), f('question'), f('answer')];
    case 'image-map':
      return [f('alt')];
    case 'translation-map':
      return [['text', { is: r.is, en: r.en }]];
    case 'seo-map':
      return [f('title'), f('description')];
    default:
      return [];
  }
}

const present = (v: unknown) => v !== undefined && v !== null && v !== '' && !(Array.isArray(v) && v.length === 0);

export function findMissingTranslations(kind: RecordKind, id: string, value: unknown): MissingTranslation[] {
  const out: MissingTranslation[] = [];
  for (const [field, loc] of localizedFields(kind, value)) {
    if (!loc || (!present(loc.is) && !present(loc.en))) continue;
    for (const locale of LOCALES) if (!present(loc[locale])) out.push({ kind, id, field, missing: locale });
  }
  return out;
}

export function seoLengthWarnings(seo: { title?: LocalizedLike; description?: LocalizedLike } | undefined, ctx: Pick<Issue, 'file' | 'line' | 'record'>, prefix = 'seo'): Issue[] {
  const issues: Issue[] = [];
  if (!seo) return issues;
  for (const locale of LOCALES) {
    const title = seo.title?.[locale];
    const description = seo.description?.[locale];
    if (typeof title === 'string' && [...title].length > SEO_TITLE_MAX) {
      issues.push({ severity: 'warning', code: 'seo-title-length', ...ctx, field: `${prefix}.title.${locale}`, message: `SEO title is ${[...title].length} characters (recommended ≤ ${SEO_TITLE_MAX})` });
    }
    if (typeof description === 'string' && [...description].length > SEO_DESCRIPTION_MAX) {
      issues.push({ severity: 'warning', code: 'seo-description-length', ...ctx, field: `${prefix}.description.${locale}`, message: `SEO description is ${[...description].length} characters (recommended ≤ ${SEO_DESCRIPTION_MAX})` });
    }
  }
  return issues;
}

function missingTranslationWarning(kind: RecordKind, l: Loaded<unknown>): Issue[] {
  const missing = findMissingTranslations(kind, l.id, l.value);
  if (missing.length === 0) return [];
  const byLocale = LOCALES.map((loc) => [loc, missing.filter((m) => m.missing === loc).map((m) => m.field)] as const).filter(([, f]) => f.length > 0);
  return byLocale.map(([loc, fields]) => ({
    severity: 'warning' as const,
    code: 'missing-translation',
    file: l.file,
    line: l.line,
    record: l.id,
    message: `${loc === 'en' ? 'English' : 'Icelandic'} text missing for: ${fields.join(', ')}`,
  }));
}

export function productWarnings(p: Loaded<ProductImport>): Issue[] {
  const ctx = { file: p.file, line: p.line, record: p.id };
  const issues: Issue[] = [...seoLengthWarnings(p.value.seo, ctx), ...missingTranslationWarning('products', p)];
  if (p.value.images.length === 0) issues.push({ severity: 'warning', code: 'no-images', ...ctx, message: 'Product has no images' });
  if (p.value.categories.length === 0) issues.push({ severity: 'warning', code: 'no-categories', ...ctx, message: 'Product is not in any category' });
  if (p.value.legalReviewStatus === 'pending') {
    issues.push({ severity: 'warning', code: 'legal-review-pending', ...ctx, field: 'legalReviewStatus', message: 'Legal review pending – product is NOT importable until owner + legal reviewer set it to "approved"' });
  } else if (p.value.legalReviewStatus === 'rejected') {
    issues.push({ severity: 'warning', code: 'legal-review-rejected', ...ctx, field: 'legalReviewStatus', message: 'Legal review rejected – product will not be imported' });
  }
  return issues;
}

/** Kind-specific warnings for validated records (everything except products). */
export function recordWarnings(kind: RecordKind, l: Loaded<unknown>): Issue[] {
  const ctx = { file: l.file, line: l.line, record: l.id };
  const v = l.value as Record<string, unknown>;
  const issues: Issue[] = [];
  switch (kind) {
    case 'products':
      return productWarnings(l as Loaded<ProductImport>);
    case 'categories':
      issues.push(...seoLengthWarnings(v.seo as never, ctx));
      if (!v.image) issues.push({ severity: 'warning', code: 'no-image', ...ctx, message: 'Category has no image (generated artwork will be shown)' });
      break;
    case 'pages':
      issues.push(...seoLengthWarnings(v.seo as never, ctx));
      if (v.isLegal && v.status !== 'approved') {
        issues.push({ severity: 'warning', code: 'legal-page-draft', ...ctx, message: 'Legal/policy page is still "draft" – it needs owner + legal approval before publication' });
      }
      break;
    case 'seo-map':
      issues.push(...seoLengthWarnings(v as never, ctx, 'seo-map'));
      break;
    case 'image-map':
      if (v.rightsConfirmed !== true) {
        issues.push({ severity: 'warning', code: 'image-rights', ...ctx, message: 'Usage rights not confirmed – the image (and products using it) will not be imported' });
      }
      break;
    case 'translation-map':
      if (!v.en && v.status === 'approved') {
        issues.push({ severity: 'warning', code: 'translation-status', ...ctx, message: 'Status is "approved" but the English text is empty' });
      }
      break;
    default:
      break;
  }
  if (kind !== 'translation-map') issues.push(...missingTranslationWarning(kind, l));
  return issues;
}

// ---------------------------------------------------------------------------
// Duplicates
// ---------------------------------------------------------------------------

/** Groups items by key and returns only groups with more than one member. Undefined/empty keys are skipped. */
export function findDuplicates<T>(items: readonly T[], key: (item: T) => string | undefined): { key: string; items: T[] }[] {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const k = key(item);
    if (k === undefined || k === '') continue;
    const list = groups.get(k);
    if (list) list.push(item);
    else groups.set(k, [item]);
  }
  return [...groups.entries()].filter(([, list]) => list.length > 1).map(([k, list]) => ({ key: k, items: list }));
}

const where = (l: { file: string; line?: number; id: string }) => `${l.file}${l.line ? `:${l.line}` : ''} (${l.id})`;
const normText = (s: string) => s.normalize('NFC').toLowerCase().replace(/\s+/g, ' ').trim();

/** Duplicate slugs / ids / keys (errors) and duplicate titles / descriptions (warnings). */
export function collectDuplicates(data: Dataset): DuplicateGroup[] {
  const out: DuplicateGroup[] = [];
  const hard = <K extends RecordKind>(kind: K, type: DuplicateGroup['type'], key: (l: Loaded<RecordByKind[K]>) => string | undefined) => {
    for (const g of findDuplicates(data[kind], key)) out.push({ type, kind, value: g.key, occurrences: g.items.map(where), severity: 'error' });
  };
  hard('products', 'slug', (l) => l.value.slug);
  hard('categories', 'slug', (l) => l.value.slug);
  hard('pages', 'key', (l) => l.value.key);
  hard('faq', 'id', (l) => l.value.id);
  hard('image-map', 'file', (l) => l.value.file.normalize('NFC').toLowerCase());
  hard('translation-map', 'key', (l) => l.value.key);
  hard('seo-map', 'key', (l) => `${l.value.entityType}:${l.value.entitySlug}`);

  const soft = <K extends 'products' | 'categories'>(kind: K, type: DuplicateGroup['type'], locale: Locale, key: (l: Loaded<RecordByKind[K]>) => string | undefined) => {
    for (const g of findDuplicates(data[kind], key)) out.push({ type, kind, locale, value: g.key, occurrences: g.items.map(where), severity: 'warning' });
  };
  for (const locale of LOCALES) {
    soft('products', 'title', locale, (l) => (l.value.title[locale] ? normText(l.value.title[locale]) : undefined));
    soft('categories', 'title', locale, (l) => (l.value.title[locale] ? normText(l.value.title[locale]) : undefined));
    soft('products', 'description', locale, (l) => {
      const d = l.value.description[locale];
      return d && d.length > 0 ? normText(d.join(' ')) : undefined;
    });
    soft('products', 'description', locale, (l) => (l.value.shortDescription[locale] ? normText(l.value.shortDescription[locale]) : undefined));
  }
  return out;
}

export function duplicateIssues(groups: DuplicateGroup[]): Issue[] {
  return groups.map((g) => ({
    severity: g.severity,
    code: `duplicate-${g.type}`,
    record: g.value.length > 80 ? `${g.value.slice(0, 77)}…` : g.value,
    message: `Duplicate ${g.type}${g.locale ? ` (${g.locale})` : ''} in ${g.kind}: ${g.occurrences.join(', ')}`,
  }));
}

// ---------------------------------------------------------------------------
// Cross references
// ---------------------------------------------------------------------------

export interface ImageReference {
  file: string;
  usedBy: string;
  sourceFile: string;
  line?: number;
}

export function collectImageReferences(data: Dataset): ImageReference[] {
  const refs: ImageReference[] = [];
  const add = (file: string | undefined, usedBy: string, l: Loaded<unknown>) => {
    if (file) refs.push({ file, usedBy, sourceFile: l.file, line: l.line });
  };
  for (const p of data.products) {
    p.value.images.forEach((f) => add(f, `product:${p.value.slug}`, p));
    add(p.value.seo?.ogImage, `product:${p.value.slug} (og)`, p);
  }
  for (const c of data.categories) {
    add(c.value.image, `category:${c.value.slug}`, c);
    add(c.value.seo?.ogImage, `category:${c.value.slug} (og)`, c);
  }
  for (const pg of data.pages) add(pg.value.seo?.ogImage, `page:${pg.value.key} (og)`, pg);
  for (const s of data['seo-map']) add(s.value.ogImage, `seo-map:${s.id} (og)`, s);
  return refs;
}

function entityExists(data: Dataset, type: EntityType, slug: string): boolean | 'unknown' {
  switch (type) {
    case 'home':
      return true;
    case 'page':
      return isStaticRouteKey(slug);
    case 'product':
      return data.products.length === 0 ? 'unknown' : data.products.some((p) => p.value.slug === slug);
    case 'category':
      return data.categories.length === 0 ? 'unknown' : data.categories.some((c) => c.value.slug === slug);
  }
}

/** Category links, entity references in slug/seo maps, and image-map coverage. */
export function checkCrossReferences(data: Dataset): Issue[] {
  const issues: Issue[] = [];
  const categorySlugs = new Set(data.categories.map((c) => c.value.slug));
  for (const p of data.products) {
    for (const cat of p.value.categories) {
      if (!categorySlugs.has(cat)) {
        issues.push({
          severity: 'error',
          code: 'unknown-category',
          file: p.file,
          line: p.line,
          record: p.id,
          field: 'categories',
          message: data.categories.length === 0 ? `Category "${cat}" cannot be resolved: no categories file was supplied` : `Category "${cat}" does not exist in the categories file(s)`,
        });
      }
    }
  }
  for (const kind of ['slug-map', 'seo-map'] as const) {
    for (const l of data[kind]) {
      const exists = entityExists(data, l.value.entityType, l.value.entitySlug);
      if (exists === false) {
        issues.push({ severity: 'error', code: 'unknown-entity', file: l.file, line: l.line, record: l.id, message: `${l.value.entityType} "${l.value.entitySlug}" does not exist` });
      } else if (exists === 'unknown') {
        issues.push({ severity: 'warning', code: 'unverified-entity', file: l.file, line: l.line, record: l.id, message: `${l.value.entityType} "${l.value.entitySlug}" cannot be verified (no ${l.value.entityType === 'product' ? 'products' : 'categories'} file supplied)` });
      }
    }
  }
  const mapped = new Set(data['image-map'].map((m) => m.value.file.normalize('NFC')));
  const reported = new Set<string>();
  for (const ref of collectImageReferences(data)) {
    const key = ref.file.normalize('NFC');
    if (!mapped.has(key) && !reported.has(key)) {
      reported.add(key);
      issues.push({ severity: 'error', code: 'image-not-mapped', file: ref.sourceFile, line: ref.line, record: ref.usedBy, message: `Image "${ref.file}" has no image-map entry (alt text and usage rights are required for every image)` });
    }
  }
  const referenced = new Set(collectImageReferences(data).map((r) => r.file.normalize('NFC')));
  for (const m of data['image-map']) {
    const kind = m.value.usage.split(':')[0];
    if ((kind === 'product' || kind === 'category') && !referenced.has(m.value.file.normalize('NFC'))) {
      issues.push({ severity: 'warning', code: 'image-unused', file: m.file, line: m.line, record: m.id, message: `Image is mapped as "${m.value.usage}" but no ${kind} references it` });
    }
  }
  return issues;
}

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

const RASTER_MIN_WIDTH = 800;
const HERO_MIN_WIDTH = 2400;

/** Pure checks for one image file's bytes. */
export function evaluateImage(file: string, buffer: Uint8Array, mapEntry?: ImageMapEntry): { inspection: Omit<ImageInspection, 'usedBy'>; issues: Issue[] } {
  const issues: Issue[] = [];
  const ctx = { file: `images/${file}`, record: file };
  const inspection: Omit<ImageInspection, 'usedBy'> = { file, exists: true, bytes: buffer.byteLength };
  if (buffer.byteLength === 0) {
    issues.push({ severity: 'error', code: 'image-empty', ...ctx, message: 'Image file is empty (0 bytes)' });
    return { inspection, issues };
  }
  inspection.sha256 = sha256(buffer);
  const sniffed = sniffImage(buffer);
  if (!sniffed) {
    issues.push({ severity: 'error', code: 'image-invalid', ...ctx, message: 'Not a recognised PNG/JPEG/WebP/GIF/SVG/AVIF image (check the file is not HEIC, a web page or a broken download)' });
    return { inspection, issues };
  }
  Object.assign(inspection, { format: sniffed.format, width: sniffed.width, height: sniffed.height });
  const expected = EXTENSION_FORMAT[path.extname(file).slice(1).toLowerCase()];
  if (expected && expected !== sniffed.format) {
    issues.push({ severity: 'warning', code: 'image-extension', ...ctx, message: `File extension says ${expected} but the content is ${sniffed.format}; rename the file` });
  }
  if (sniffed.format === 'svg' && svgHasActiveContent(buffer)) {
    issues.push({ severity: 'error', code: 'svg-active-content', ...ctx, message: 'SVG contains scripts/event handlers/foreignObject – export a clean SVG' });
  }
  if (mapEntry?.sha256 && mapEntry.sha256.toLowerCase() !== inspection.sha256) {
    issues.push({ severity: 'error', code: 'image-hash-mismatch', ...ctx, message: `sha256 in image-map does not match the file (file is ${inspection.sha256})` });
  }
  const usage = mapEntry?.usage.split(':')[0];
  if (sniffed.format !== 'svg' && sniffed.width !== undefined && sniffed.height !== undefined) {
    if (usage === 'hero' && sniffed.width < HERO_MIN_WIDTH) {
      issues.push({ severity: 'warning', code: 'image-small', ...ctx, message: `Hero image is ${sniffed.width}px wide (recommended ≥ ${HERO_MIN_WIDTH}px)` });
    } else if (usage === 'hero-mobile' && sniffed.height <= sniffed.width) {
      issues.push({ severity: 'warning', code: 'image-orientation', ...ctx, message: 'Mobile hero image should be portrait (taller than wide)' });
    } else if ((usage === 'product' || usage === 'category') && sniffed.width < RASTER_MIN_WIDTH) {
      issues.push({ severity: 'warning', code: 'image-small', ...ctx, message: `Image is ${sniffed.width}px wide (recommended ≥ ${RASTER_MIN_WIDTH}px for ${usage} photos)` });
    }
  }
  return { inspection, issues };
}

function resolveInside(baseDir: string, relative: string): string | null {
  const resolved = path.resolve(baseDir, relative);
  const rel = path.relative(baseDir, resolved);
  return rel.startsWith('..') || path.isAbsolute(rel) ? null : resolved;
}

async function listFilesRecursive(dir: string, prefix = ''): Promise<string[]> {
  let entries: Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return [];
  }
  const out: string[] = [];
  for (const e of entries) {
    if (e.name.startsWith('.')) continue;
    const rel = prefix ? `${prefix}/${e.name}` : e.name;
    if (e.isDirectory()) out.push(...(await listFilesRecursive(path.join(dir, e.name), rel)));
    else if (e.isFile()) out.push(rel);
  }
  return out;
}

/** Reads every referenced/mapped image from `<input>/images/`, checks it and detects duplicate content. */
export async function inspectImages(imagesDir: string, data: Dataset): Promise<{ images: ImageInspection[]; issues: Issue[]; duplicates: DuplicateGroup[] }> {
  const issues: Issue[] = [];
  const usedBy = new Map<string, Set<string>>();
  const addUse = (file: string, use: string) => {
    const key = file.normalize('NFC');
    if (!usedBy.has(key)) usedBy.set(key, new Set());
    if (use) usedBy.get(key)!.add(use);
  };
  for (const ref of collectImageReferences(data)) addUse(ref.file, ref.usedBy);
  const mapByFile = new Map<string, ImageMapEntry>();
  for (const m of data['image-map']) {
    mapByFile.set(m.value.file.normalize('NFC'), m.value);
    addUse(m.value.file, '');
  }

  const images: ImageInspection[] = [];
  for (const [file, uses] of usedBy) {
    const usedByList = [...uses];
    const abs = resolveInside(imagesDir, file);
    if (!abs) {
      issues.push({ severity: 'error', code: 'image-path', file: `images/${file}`, record: file, message: 'Image path escapes the images/ folder' });
      images.push({ file, exists: false, usedBy: usedByList });
      continue;
    }
    let buffer: Buffer;
    try {
      buffer = await fs.readFile(abs);
    } catch {
      issues.push({ severity: 'error', code: 'image-missing', file: `images/${file}`, record: file, message: `Image file not found in images/ (used by: ${usedByList.join(', ') || 'image-map'})` });
      images.push({ file, exists: false, usedBy: usedByList });
      continue;
    }
    const { inspection, issues: imgIssues } = evaluateImage(file, buffer, mapByFile.get(file));
    issues.push(...imgIssues);
    images.push({ ...inspection, usedBy: usedByList });
  }

  const known = new Set(usedBy.keys());
  for (const f of await listFilesRecursive(imagesDir)) {
    if (!known.has(f.normalize('NFC'))) {
      issues.push({ severity: 'warning', code: 'image-unreferenced', file: `images/${f}`, record: f, message: 'Image file is not referenced by any record or image-map entry' });
    }
  }

  const duplicates: DuplicateGroup[] = findDuplicates(
    images.filter((i) => i.sha256),
    (i) => i.sha256,
  ).map((g) => ({
    type: 'image-content' as const,
    kind: 'images' as const,
    value: g.key,
    occurrences: g.items.map((i) => `images/${i.file}`),
    severity: 'warning' as const,
  }));
  return { images, issues, duplicates };
}

// ---------------------------------------------------------------------------
// Redirects
// ---------------------------------------------------------------------------

export function buildRedirects(data: Dataset): { redirects: ProposedRedirect[]; slugMap: ValidationReport['slugMap']; issues: Issue[] } {
  const issues: Issue[] = [];
  const candidates: ProposedRedirect[] = [];
  const slugMap: ValidationReport['slugMap'] = [];

  const addCandidate = (oldUrl: string, destination: string, origin: string, ctx: Pick<Issue, 'file' | 'line' | 'record'>) => {
    const norm = normaliseOldUrl(oldUrl);
    for (const w of norm.warnings) issues.push({ severity: 'warning', code: 'redirect-source', ...ctx, message: `${oldUrl}: ${w}` });
    for (const e of norm.errors) issues.push({ severity: 'error', code: 'redirect-source', ...ctx, message: `${oldUrl}: ${e}` });
    if (norm.errors.length > 0) return;
    if (isNewSitePath(norm.path)) {
      issues.push({ severity: 'error', code: 'redirect-shadows-route', ...ctx, message: `Redirect source "${norm.path}" is a route of the new site and would hide it` });
      return;
    }
    if (norm.path === destination) {
      issues.push({ severity: 'error', code: 'redirect-loop', ...ctx, message: `Redirect "${norm.path}" points to itself` });
      return;
    }
    candidates.push({ source: norm.path, destination, permanent: true, origin });
  };

  for (const s of data['slug-map']) {
    const ctx = { file: s.file, line: s.line, record: s.id };
    let computed: string | undefined;
    try {
      computed = computeNewPath(s.value.entityType, s.value.entitySlug, s.value.locale);
    } catch (error) {
      issues.push({ severity: 'error', code: 'slug-map-entity', ...ctx, field: 'entitySlug', message: (error as Error).message });
    }
    let destination = computed;
    if (s.value.newPath) {
      if (!isNewSitePath(s.value.newPath)) {
        issues.push({ severity: 'error', code: 'slug-map-new-path', ...ctx, field: 'newPath', message: `new_path "${s.value.newPath}" is not a route of the new site (expected e.g. ${computed ?? '/is/vorur/<slug>'})` });
        continue;
      }
      if (computed && s.value.newPath !== computed) {
        issues.push({ severity: 'warning', code: 'slug-map-new-path', ...ctx, field: 'newPath', message: `new_path "${s.value.newPath}" differs from the computed "${computed}"; the supplied value is used` });
      }
      destination = s.value.newPath;
    }
    if (!destination) continue;
    slugMap.push({ oldUrl: s.value.oldUrl, locale: s.value.locale, entityType: s.value.entityType, entitySlug: s.value.entitySlug, newPath: destination });
    addCandidate(s.value.oldUrl, destination, `slug-map ${s.file}`, ctx);
  }

  const fromRecord = (type: EntityType, slug: string, old: { is?: string; en?: string } | undefined, l: Loaded<unknown>, kind: string) => {
    if (!old) return;
    for (const locale of LOCALES) {
      const url = old[locale];
      if (url) addCandidate(url, computeNewPath(type, slug, locale), `${kind} ${l.file}`, { file: l.file, line: l.line, record: l.id });
    }
  };
  for (const p of data.products) fromRecord('product', p.value.slug, p.value.oldWixUrl, p, 'products');
  for (const c of data.categories) fromRecord('category', c.value.slug, c.value.oldWixUrl, c, 'categories');
  for (const pg of data.pages) fromRecord('page', pg.value.key, pg.value.oldWixUrl, pg, 'pages');

  for (const r of data.redirects) {
    const ctx = { file: r.file, line: r.line, record: r.id };
    if (!isNewSitePath(r.value.destination) && !/^https?:\/\//.test(r.value.destination)) {
      issues.push({ severity: 'warning', code: 'redirect-destination', ...ctx, message: `Destination "${r.value.destination}" is not a known route of the new site` });
    }
    const before = candidates.length;
    addCandidate(r.value.source, r.value.destination, `redirects ${r.file}`, ctx);
    if (candidates.length > before) candidates[candidates.length - 1]!.permanent = r.value.permanent;
  }

  const redirects: ProposedRedirect[] = [];
  for (const group of findDuplicates(candidates, (c) => c.source.toLowerCase())) {
    const destinations = new Set(group.items.map((i) => i.destination));
    if (destinations.size > 1) {
      issues.push({ severity: 'error', code: 'redirect-conflict', record: group.key, message: `Old URL "${group.key}" maps to different destinations: ${[...destinations].join(', ')} (from ${group.items.map((i) => i.origin).join('; ')})` });
    }
  }
  const seen = new Set<string>();
  for (const c of candidates) {
    const key = c.source.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    redirects.push(c);
  }
  const sources = new Set(redirects.map((r) => r.source));
  for (const r of redirects) {
    if (sources.has(r.destination)) issues.push({ severity: 'warning', code: 'redirect-chain', record: r.source, message: `Redirect chain: ${r.source} → ${r.destination} is itself redirected` });
  }
  redirects.sort((a, b) => a.source.localeCompare(b.source));
  return { redirects, slugMap, issues };
}

// ---------------------------------------------------------------------------
// Legal review & importability
// ---------------------------------------------------------------------------

/** A product can only be marked importable when legal review is "approved", it has no errors and all its images are cleared. */
export function isProductImportable(product: ProductImport, opts: { hasErrors: boolean; imageProblems: string[] }): { importable: boolean; reasons: string[] } {
  const reasons: string[] = [];
  if (product.legalReviewStatus !== 'approved') reasons.push(`legal review is "${product.legalReviewStatus}" (must be "approved")`);
  if (opts.hasErrors) reasons.push('record has validation errors');
  reasons.push(...opts.imageProblems);
  return { importable: reasons.length === 0, reasons };
}

function legalAndImportability(data: Dataset, errors: Issue[], images: ImageInspection[]) {
  const legalReview: ValidationReport['legalReview'] = { approved: [], pending: [], rejected: [], draftLegalPages: [] };
  for (const p of data.products) {
    const entry = { slug: p.value.slug, title: p.value.title.is, file: p.file };
    if (p.value.legalReviewStatus === 'approved') legalReview.approved.push({ slug: entry.slug, title: entry.title });
    else legalReview[p.value.legalReviewStatus].push(entry);
  }
  for (const pg of data.pages) {
    if (pg.value.isLegal && pg.value.status !== 'approved') legalReview.draftLegalPages.push({ key: pg.value.key, title: pg.value.title.is, file: pg.file });
  }

  const productFiles = new Set(data.products.map((p) => p.file));
  const erroredIds = new Set(errors.filter((e) => e.file && productFiles.has(e.file) && e.record).map((e) => e.record!));
  const duplicateSlugs = new Set(
    errors.filter((e) => e.code === 'duplicate-slug').map((e) => e.record),
  );
  const imageErrors = new Set(errors.filter((e) => e.code.startsWith('image') || e.code === 'svg-active-content').map((e) => e.record));
  const rights = new Map(data['image-map'].map((m) => [m.value.file.normalize('NFC'), m.value.rightsConfirmed]));
  const found = new Map(images.map((i) => [i.file, i]));

  const importable: ValidationReport['importable'] = { products: [], blockedProducts: [] };
  for (const p of data.products) {
    const imageProblems: string[] = [];
    for (const f of p.value.images) {
      const key = f.normalize('NFC');
      if (!found.get(key)?.exists) imageProblems.push(`image "${f}" missing`);
      else if (imageErrors.has(key)) imageProblems.push(`image "${f}" has errors`);
      if (rights.get(key) !== true) imageProblems.push(`image "${f}" has no confirmed usage rights`);
    }
    const hasErrors = erroredIds.has(p.id) || duplicateSlugs.has(p.value.slug) || errors.some((e) => e.record === `product:${p.value.slug}`);
    const result = isProductImportable(p.value, { hasErrors, imageProblems });
    if (result.importable) importable.products.push(p.value.slug);
    else importable.blockedProducts.push({ slug: p.value.slug, reasons: result.reasons });
  }
  return { legalReview, importable };
}

// ---------------------------------------------------------------------------
// Orchestration
// ---------------------------------------------------------------------------

export interface RunOptions {
  inputDir: string;
  outDir: string;
  /** Default true. When false, normalised JSON is written to `normalizedDir` (only if there are no errors). */
  dryRun?: boolean;
  normalizedDir?: string;
  /** Injected clock for deterministic tests. */
  now?: () => Date;
}

export interface RunResult {
  report: ValidationReport;
  exitCode: 0 | 1;
  written: string[];
}

const IGNORED_TOP_LEVEL = /^(\.|readme|images$)/i;

function emptyDataset(): Dataset {
  return Object.fromEntries(RECORD_KINDS.map((k) => [k, []])) as unknown as Dataset;
}

function translationCoverage(data: Dataset): ValidationReport['translationCoverage'] {
  const out: ValidationReport['translationCoverage'] = {};
  for (const kind of RECORD_KINDS) {
    let fields = 0;
    let is = 0;
    let en = 0;
    for (const l of data[kind] as Loaded<unknown>[]) {
      for (const [, loc] of localizedFields(kind, l.value)) {
        if (!loc || (!present(loc.is) && !present(loc.en))) continue;
        fields++;
        if (present(loc.is)) is++;
        if (present(loc.en)) en++;
      }
    }
    if (fields > 0) out[kind] = { fields, is, en, enPercent: Math.round((en / fields) * 1000) / 10 };
  }
  return out;
}

/** Validates everything in `inputDir` and writes the reports. Never imports anything. */
export async function runValidation(options: RunOptions): Promise<RunResult> {
  const inputDir = path.resolve(options.inputDir);
  const outDir = path.resolve(options.outDir);
  const dryRun = options.dryRun ?? true;
  const now = options.now ?? (() => new Date());
  const issues: Issue[] = [];
  const files: FileSummary[] = [];
  const ignoredFiles: string[] = [];
  const data = emptyDataset();
  const raws = Object.fromEntries(RECORD_KINDS.map((k) => [k, [] as RawRecord[]])) as Record<RecordKind, RawRecord[]>;

  const entries = await fs.readdir(inputDir, { withFileTypes: true });
  for (const entry of entries.sort((a, b) => a.name.localeCompare(b.name))) {
    if (IGNORED_TOP_LEVEL.test(entry.name)) continue;
    if (!entry.isFile()) {
      ignoredFiles.push(`${entry.name}/`);
      continue;
    }
    const cls = classifyFile(entry.name);
    if (!cls) {
      ignoredFiles.push(entry.name);
      issues.push({ severity: 'warning', code: 'file-ignored', file: entry.name, message: `Unrecognised file name – expected a prefix of: ${RECORD_KINDS.join(', ')}` });
      continue;
    }
    if (cls.format === null) {
      ignoredFiles.push(entry.name);
      issues.push({ severity: 'error', code: 'file-format', file: entry.name, message: cls.kind === 'pages' ? 'pages must be supplied as JSON' : 'Only .json and .csv files are supported (export spreadsheets as "CSV UTF-8")' });
      continue;
    }
    const buffer = await fs.readFile(path.join(inputDir, entry.name));
    const loaded = loadRecordsFromBuffer(buffer, entry.name, cls.kind, cls.format);
    files.push(loaded.summary);
    issues.push(...loaded.issues);
    raws[cls.kind].push(...loaded.raws);
  }

  for (const kind of RECORD_KINDS) {
    const { valid, issues: schemaIssues } = validateRecords(kind, raws[kind]);
    (data[kind] as Loaded<unknown>[]).push(...valid);
    issues.push(...schemaIssues);
    for (const l of valid) issues.push(...recordWarnings(kind, l));
  }

  const isEmpty = files.length === 0;
  const duplicates = collectDuplicates(data);
  issues.push(...duplicateIssues(duplicates));
  issues.push(...checkCrossReferences(data));
  const imageResult = isEmpty ? { images: [], issues: [], duplicates: [] } : await inspectImages(path.join(inputDir, 'images'), data);
  issues.push(...imageResult.issues);
  duplicates.push(...imageResult.duplicates);
  issues.push(...duplicateIssues(imageResult.duplicates));
  const redirectResult = buildRedirects(data);
  issues.push(...redirectResult.issues);

  const missingTranslations = RECORD_KINDS.flatMap((kind) => (data[kind] as Loaded<unknown>[]).flatMap((l) => findMissingTranslations(kind, l.id, l.value)));
  const errors = issues.filter((i) => i.severity === 'error');
  const warnings = issues.filter((i) => i.severity === 'warning');
  const { legalReview, importable } = legalAndImportability(data, errors, imageResult.images);

  const status: ValidationReport['status'] = isEmpty ? 'empty' : errors.length > 0 ? 'errors' : warnings.length > 0 ? 'warnings' : 'ok';
  const message = isEmpty
    ? `No content files found in ${inputDir}. The inbox is empty – drop the owner's exports there (see content-import/README.md) and run again.`
    : errors.length > 0
      ? `${errors.length} error(s) and ${warnings.length} warning(s). Fix the errors and run again; nothing was imported.`
      : `No errors (${warnings.length} warning(s)). ${importable.products.length} product(s) would be importable. Nothing was imported.`;

  const counts = Object.fromEntries(RECORD_KINDS.map((k) => [k, data[k].length])) as Record<RecordKind, number>;
  const report: ValidationReport = {
    tool: { name: 'scripts/migration/validate.ts', version: TOOL_VERSION },
    generatedAt: now().toISOString(),
    mode: dryRun ? 'dry-run' : 'write',
    inputDir,
    outDir,
    status,
    message,
    files,
    ignoredFiles,
    counts: {
      ...counts,
      errors: errors.length,
      warnings: warnings.length,
      imagesReferenced: imageResult.images.length,
      imagesFound: imageResult.images.filter((i) => i.exists).length,
      duplicates: duplicates.length,
      missingTranslations: missingTranslations.length,
      proposedRedirects: redirectResult.redirects.length,
      importableProducts: importable.products.length,
    },
    translationCoverage: translationCoverage(data),
    errors,
    warnings,
    duplicates,
    missingTranslations,
    legalReview,
    importable,
    images: imageResult.images,
    slugMap: redirectResult.slugMap,
    proposedRedirects: redirectResult.redirects,
    normalizedWritten: [],
  };

  const written: string[] = [];
  if (!dryRun && !isEmpty && errors.length === 0) {
    const normalizedDir = path.resolve(options.normalizedDir ?? 'content-import/normalized');
    await fs.mkdir(normalizedDir, { recursive: true });
    for (const [name, content] of Object.entries(buildNormalized(data, report))) {
      const target = path.join(normalizedDir, name);
      await fs.writeFile(target, `${JSON.stringify(content, null, 2)}\n`, 'utf8');
      written.push(target);
    }
    report.normalizedWritten = [...written];
  }

  await fs.mkdir(outDir, { recursive: true });
  const reportFiles: [string, string][] = [
    ['validation-report.json', `${JSON.stringify(report, null, 2)}\n`],
    ['validation-report.md', renderMarkdown(report)],
    ['proposed-redirects.json', `${JSON.stringify(report.proposedRedirects.map(({ source, destination, permanent }) => ({ source, destination, permanent })), null, 2)}\n`],
  ];
  for (const [name, content] of reportFiles) {
    const target = path.join(outDir, name);
    await fs.writeFile(target, content, 'utf8');
    written.push(target);
  }
  return { report, exitCode: errors.length > 0 ? 1 : 0, written };
}

/** Normalised JSON (still NOT imported anywhere) for a later, separate Sanity import step. */
export function buildNormalized(data: Dataset, report: ValidationReport): Record<string, unknown> {
  const imageByFile = new Map(report.images.map((i) => [i.file, i]));
  const mapByFile = new Map(data['image-map'].map((m) => [m.value.file.normalize('NFC'), m.value]));
  const image = (file: string | undefined) => {
    if (!file) return undefined;
    const key = file.normalize('NFC');
    const info = imageByFile.get(key);
    const map = mapByFile.get(key);
    return { file, alt: map?.alt, width: info?.width, height: info?.height, format: info?.format, sha256: info?.sha256, rightsConfirmed: map?.rightsConfirmed ?? false };
  };
  const paths = (type: EntityType, slug: string) => Object.fromEntries(LOCALES.map((l) => [l, computeNewPath(type, slug, l)]));
  const importable = new Set(report.importable.products);
  const out: Record<string, unknown> = {
    'products.json': data.products.map((p) => ({
      ...p.value,
      images: p.value.images.map(image),
      paths: paths('product', p.value.slug),
      importable: importable.has(p.value.slug),
      source: p.file,
    })),
    'categories.json': data.categories.map((c) => ({ ...c.value, image: image(c.value.image), paths: paths('category', c.value.slug), source: c.file })),
    'pages.json': data.pages.map((pg) => ({ ...pg.value, paths: paths('page', pg.value.key), source: pg.file })),
    'faq.json': data.faq.map((f) => ({ ...f.value, source: f.file })),
    'translations.json': data['translation-map'].map((t) => t.value),
    'seo-map.json': data['seo-map'].map((s) => s.value),
    'redirects.proposed.json': report.proposedRedirects.map(({ source, destination, permanent }) => ({ source, destination, permanent })),
    'manifest.json': { generatedAt: report.generatedAt, tool: report.tool, counts: report.counts, note: 'Validated, normalised content. NOT imported. A separate Sanity import step (requiring owner credentials) consumes these files.' },
  };
  return out;
}

// ---------------------------------------------------------------------------
// Markdown report
// ---------------------------------------------------------------------------

const md = (s: unknown) => String(s ?? '').replace(/\|/g, '\\|').replace(/\n/g, ' ');

function issueTable(list: Issue[]): string {
  if (list.length === 0) return '_None._\n';
  const rows = list.map((i) => `| ${md(i.file ? `${i.file}${i.line ? `:${i.line}` : ''}` : '–')} | ${md(i.record ?? '')} | ${md(i.field ?? '')} | ${md(i.code)} | ${md(i.message)} |`);
  return ['| Location | Record | Field | Code | Message |', '| --- | --- | --- | --- | --- |', ...rows].join('\n') + '\n';
}

export function renderMarkdown(r: ValidationReport): string {
  const lines: string[] = [];
  const statusLabel = { empty: 'EMPTY INBOX', ok: 'OK', warnings: 'OK WITH WARNINGS', errors: 'ERRORS' }[r.status];
  lines.push('# Content migration – validation report', '');
  lines.push(`> **${statusLabel}** – ${r.message}`, '');
  lines.push(`- Generated: ${r.generatedAt}`);
  lines.push(`- Mode: **${r.mode}**${r.mode === 'dry-run' ? ' (nothing written outside the report folder)' : ''}`);
  lines.push(`- Input: \`${r.inputDir}\``);
  lines.push(`- Nothing has been imported or published. A Sanity import is a separate, later step that needs the owner's credentials.`, '');

  if (r.status === 'empty') {
    lines.push('## Next step', '', 'Fill the templates in `content-import/templates/`, put the files (and an `images/` folder) into `content-import/inbox/`, and run:', '', '```sh', 'npx tsx scripts/migration/validate.ts --input content-import/inbox --dry-run', '```', '');
    return lines.join('\n');
  }

  lines.push('## Summary', '', '| Item | Count |', '| --- | --- |');
  for (const kind of RECORD_KINDS) lines.push(`| ${kind} records | ${r.counts[kind]} |`);
  lines.push(
    `| Images referenced / found | ${r.counts.imagesReferenced} / ${r.counts.imagesFound} |`,
    `| **Errors** | **${r.counts.errors}** |`,
    `| Warnings | ${r.counts.warnings} |`,
    `| Duplicate groups | ${r.counts.duplicates} |`,
    `| Missing translations | ${r.counts.missingTranslations} |`,
    `| Legal review pending / rejected | ${r.legalReview.pending.length} / ${r.legalReview.rejected.length} |`,
    `| Importable products | ${r.counts.importableProducts} of ${r.counts.products} |`,
    `| Proposed redirects | ${r.counts.proposedRedirects} |`,
    '',
  );

  lines.push('## Files', '', '| File | Kind | Format | Records | BOM |', '| --- | --- | --- | --- | --- |');
  for (const f of r.files) lines.push(`| ${md(f.file)} | ${f.kind} | ${f.format} | ${f.records} | ${f.hadBom ? 'stripped' : '–'} |`);
  if (r.ignoredFiles.length > 0) lines.push('', `Ignored: ${r.ignoredFiles.map((f) => `\`${f}\``).join(', ')}`);
  lines.push('');

  lines.push(`## Errors (${r.errors.length})`, '', issueTable(r.errors));
  lines.push(`## Warnings (${r.warnings.length})`, '', issueTable(r.warnings));

  lines.push(`## Duplicates (${r.duplicates.length})`, '');
  if (r.duplicates.length === 0) lines.push('_None._');
  for (const d of r.duplicates) lines.push(`- **${d.severity}** ${d.type}${d.locale ? ` (${d.locale})` : ''} in ${d.kind}: \`${md(d.value.length > 60 ? `${d.value.slice(0, 57)}…` : d.value)}\` → ${d.occurrences.join(', ')}`);
  lines.push('');

  lines.push(`## Missing translations (${r.missingTranslations.length})`, '');
  if (Object.keys(r.translationCoverage).length > 0) {
    lines.push('| Kind | Localized fields | IS | EN | EN coverage |', '| --- | --- | --- | --- | --- |');
    for (const [kind, c] of Object.entries(r.translationCoverage)) lines.push(`| ${kind} | ${c.fields} | ${c.is} | ${c.en} | ${c.enPercent}% |`);
    lines.push('');
  }
  if (r.missingTranslations.length === 0) lines.push('_None._');
  else {
    lines.push('| Kind | Record | Field | Missing |', '| --- | --- | --- | --- |');
    for (const m of r.missingTranslations) lines.push(`| ${m.kind} | ${md(m.id)} | ${m.field} | ${m.missing} |`);
  }
  lines.push('');

  lines.push('## Legal review', '', 'Products are only importable when `legal_review_status` is `approved` (owner + legal reviewer sign-off for regulated product content).', '');
  lines.push(`- Approved: ${r.legalReview.approved.length}`);
  lines.push(`- Pending (${r.legalReview.pending.length}): ${r.legalReview.pending.map((p) => `\`${p.slug}\` (${md(p.title)})`).join(', ') || '–'}`);
  lines.push(`- Rejected (${r.legalReview.rejected.length}): ${r.legalReview.rejected.map((p) => `\`${p.slug}\` (${md(p.title)})`).join(', ') || '–'}`);
  lines.push(`- Legal pages still draft (${r.legalReview.draftLegalPages.length}): ${r.legalReview.draftLegalPages.map((p) => `\`${p.key}\``).join(', ') || '–'}`, '');

  lines.push('## Importability', '');
  lines.push(`Importable products (${r.importable.products.length}): ${r.importable.products.map((s) => `\`${s}\``).join(', ') || '–'}`, '');
  if (r.importable.blockedProducts.length > 0) {
    lines.push('| Blocked product | Reasons |', '| --- | --- |');
    for (const b of r.importable.blockedProducts) lines.push(`| ${md(b.slug)} | ${md(b.reasons.join('; '))} |`);
  }
  lines.push('');

  lines.push(`## Images (${r.images.length})`, '');
  if (r.images.length > 0) {
    lines.push('| File | Found | Format | Size (px) | Bytes | SHA-256 | Used by |', '| --- | --- | --- | --- | --- | --- | --- |');
    for (const i of r.images) {
      lines.push(`| ${md(i.file)} | ${i.exists ? 'yes' : '**no**'} | ${i.format ?? '–'} | ${i.width && i.height ? `${i.width}×${i.height}` : '–'} | ${i.bytes ?? '–'} | ${i.sha256 ? `\`${i.sha256.slice(0, 12)}…\`` : '–'} | ${md(i.usedBy.join(', ') || 'image-map only')} |`);
    }
  } else lines.push('_None._');
  lines.push('');

  lines.push(`## Proposed redirects (${r.proposedRedirects.length})`, '', 'Review, then copy the approved entries from `proposed-redirects.json` into `content-import/redirects.json` (read by next.config).', '');
  if (r.proposedRedirects.length > 0) {
    lines.push('| Source (old) | Destination (new) | Permanent | Origin |', '| --- | --- | --- | --- |');
    for (const x of r.proposedRedirects) lines.push(`| \`${md(x.source)}\` | \`${md(x.destination)}\` | ${x.permanent} | ${md(x.origin)} |`);
  } else lines.push('_None._');
  lines.push('');
  if (r.normalizedWritten.length > 0) {
    lines.push('## Normalised output', '', ...r.normalizedWritten.map((f) => `- \`${f}\``), '');
  }
  return lines.join('\n');
}
