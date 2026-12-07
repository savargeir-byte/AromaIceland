import { execFile } from 'node:child_process';
import { promises as fs, readFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { afterAll, describe, expect, it } from 'vitest';
import { runCli } from '../../scripts/migration/cli';
import {
  collectDuplicates,
  csvRowToRecord,
  findDuplicates,
  isProductImportable,
  loadRecordsFromBuffer,
  runValidation,
  validateProducts,
  validateRecords,
  type Dataset,
  type ValidationReport,
} from '../../scripts/migration/core';
import { decodeText, detectMojibake, parseCsv, sniffImage, splitMulti, stripBom } from '../../scripts/migration/io';
import { computeNewPath, isNewSitePath, normaliseOldUrl } from '../../scripts/migration/paths';
import { RECORD_KINDS, redirectsFileSchema, type ProductImport } from '../../scripts/migration/schemas';

const execFileAsync = promisify(execFile);
const ROOT = process.cwd();
const TEMPLATES = path.join(ROOT, 'content-import', 'templates');
const ICELANDIC = 'á ð é í ó ú ý þ æ ö Á Ð É Í Ó Ú Ý Þ Æ Ö';

const tempDirs: string[] = [];
async function makeTempDir(prefix = 'aroma-migration-'): Promise<string> {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), prefix));
  tempDirs.push(dir);
  return dir;
}
async function makeInbox(files: Record<string, string | Uint8Array>): Promise<string> {
  const dir = await makeTempDir();
  for (const [name, content] of Object.entries(files)) {
    const target = path.join(dir, name);
    await fs.mkdir(path.dirname(target), { recursive: true });
    await fs.writeFile(target, content);
  }
  return dir;
}

/** Minimal PNG header (signature + IHDR) – enough for magic-byte sniffing. */
function fakePng(width: number, height: number, salt = 0): Buffer {
  const buf = Buffer.alloc(33 + salt);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(buf, 0);
  buf.writeUInt32BE(13, 8);
  buf.write('IHDR', 12, 'latin1');
  buf.writeUInt32BE(width, 16);
  buf.writeUInt32BE(height, 20);
  return buf;
}

function validProduct(overrides: Partial<Record<keyof ProductImport, unknown>> = {}): Record<string, unknown> {
  return {
    slug: 'demo-example-product',
    title: { is: 'DÆMI – Ilmkerti með þægilegum ilmi', en: 'EXAMPLE – Candle' },
    shortDescription: { is: 'DÆMI – stutt lýsing', en: 'EXAMPLE – short' },
    description: { is: ['DÆMI – málsgrein'], en: ['EXAMPLE – paragraph'] },
    priceIsk: 4990,
    salePriceIsk: 3990,
    availability: 'in_stock',
    categories: ['demo-example-category'],
    images: ['demo.png'],
    legalReviewStatus: 'pending',
    ...overrides,
  };
}

const PRODUCTS_CSV_HEADER =
  'slug,title_is,title_en,short_is,short_en,description_is,description_en,price_isk,sale_price_isk,availability,categories,images,seo_title_is,seo_title_en,seo_description_is,seo_description_en,legal_review_status,old_wix_url_is,old_wix_url_en';

function productCsvRow(slug: string, opts: { status?: string; images?: string; title?: string; description?: string } = {}) {
  return [
    slug,
    opts.title ?? `DÆMI – ${slug} þæö`,
    `EXAMPLE – ${slug}`,
    'DÆMI – stutt',
    'EXAMPLE – short',
    opts.description ?? `DÆMI – lýsing ${slug}`,
    `EXAMPLE – description ${slug}`,
    '4990',
    '',
    'in_stock',
    'demo-cat',
    opts.images ?? 'a.png',
    '',
    '',
    '',
    '',
    opts.status ?? 'approved',
    '',
    '',
  ]
    .map((v) => `"${v}"`)
    .join(',');
}

const CATEGORIES_CSV = 'slug,title_is,title_en,description_is,description_en\n"demo-cat","DÆMI – Flokkur","EXAMPLE – Category","DÆMI – lýsing","EXAMPLE – description"\n';
const imageMapCsv = (rows: [file: string, rights?: string][]) =>
  ['file,sha256,alt_is,alt_en,usage,source_url,rights_confirmed', ...rows.map(([f, r]) => `"${f}","","DÆMI – mynd ${f}","EXAMPLE – image ${f}","product","","${r ?? 'yes'}"`)].join('\n');

describe('content migration tooling', () => {
  afterAll(async () => {
    await Promise.all(tempDirs.map((d) => fs.rm(d, { recursive: true, force: true })));
  });

  describe('templates', () => {
    it('products JSON template passes schema validation', () => {
      const buf = readFileSync(path.join(TEMPLATES, 'products.template.json'));
      const loaded = loadRecordsFromBuffer(buf, 'products.template.json', 'products', 'json');
      expect(loaded.issues).toEqual([]);
      const { valid, issues } = validateRecords('products', loaded.raws);
      expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
      expect(valid).toHaveLength(1);
      expect(valid[0]!.value.slug).toBe('demo-example-product');
    });

    it('every template file validates without errors (full run, dry-run)', async () => {
      const out = await makeTempDir();
      const { report, exitCode, written } = await runValidation({ inputDir: TEMPLATES, outDir: out });
      expect(report.errors).toEqual([]);
      expect(exitCode).toBe(0);
      expect(report.status).toBe('warnings');
      for (const kind of RECORD_KINDS) expect(report.counts[kind], kind).toBeGreaterThan(0);
      expect(written.every((f) => f.startsWith(out))).toBe(true);
    });

    it('content-import/redirects.json and the redirects template have the next.config shape', () => {
      const live = JSON.parse(readFileSync(path.join(ROOT, 'content-import', 'redirects.json'), 'utf8'));
      expect(redirectsFileSchema.safeParse(live).success).toBe(true);
      const template = JSON.parse(readFileSync(path.join(TEMPLATES, 'redirects.template.json'), 'utf8'));
      expect(redirectsFileSchema.safeParse(template).success).toBe(true);
    });
  });

  describe('product schema', () => {
    it('accepts a valid product', () => {
      const { valid, issues } = validateProducts([validProduct()]);
      expect(valid).toHaveLength(1);
      expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
    });

    it('rejects salePrice >= price', () => {
      for (const salePriceIsk of [4990, 5990]) {
        const { valid, issues } = validateProducts([validProduct({ salePriceIsk })]);
        expect(valid).toHaveLength(0);
        expect(issues).toContainEqual(expect.objectContaining({ severity: 'error', field: 'salePriceIsk' }));
      }
    });

    it('rejects non-integer / formatted ISK prices', () => {
      for (const priceIsk of [49.9, -1, '4.990', '4990 kr']) {
        const { issues } = validateProducts([validProduct({ priceIsk, salePriceIsk: undefined })]);
        expect(issues, String(priceIsk)).toContainEqual(expect.objectContaining({ severity: 'error', field: 'priceIsk' }));
      }
    });

    it('rejects bad slugs', () => {
      for (const slug of ['Ilmkerti', 'ilmkerti_lavender', 'þægilegt-kerti', 'a--b', '-a', 'a b']) {
        const { issues } = validateProducts([validProduct({ slug })]);
        expect(issues, slug).toContainEqual(expect.objectContaining({ severity: 'error', field: 'slug' }));
      }
    });

    it('rejects unknown availability and missing legal_review_status', () => {
      const { issues } = validateProducts([validProduct({ availability: 'available', legalReviewStatus: undefined })]);
      expect(issues).toContainEqual(expect.objectContaining({ field: 'availability' }));
      expect(issues).toContainEqual(expect.objectContaining({ field: 'legalReviewStatus' }));
    });

    it('reports missing English and long SEO text as warnings, not errors', () => {
      const { valid, issues } = validateProducts([
        validProduct({
          title: { is: 'DÆMI – aðeins íslenska' },
          seo: { title: { is: 'x'.repeat(61) }, description: { is: 'y'.repeat(161) } },
        }),
      ]);
      expect(valid).toHaveLength(1);
      expect(issues.filter((i) => i.severity === 'error')).toEqual([]);
      expect(issues).toContainEqual(expect.objectContaining({ severity: 'warning', code: 'missing-translation' }));
      expect(issues).toContainEqual(expect.objectContaining({ severity: 'warning', code: 'seo-title-length' }));
      expect(issues).toContainEqual(expect.objectContaining({ severity: 'warning', code: 'seo-description-length' }));
    });
  });

  describe('image map', () => {
    it('requires alt text', () => {
      const record = csvRowToRecord('image-map', { file: 'a.png', alt_is: '', alt_en: 'Alt', usage: 'product', rights_confirmed: 'yes' });
      const { valid, issues } = validateRecords('image-map', [{ kind: 'image-map', file: 'image-map.csv', record }]);
      expect(valid).toHaveLength(0);
      expect(issues).toContainEqual(expect.objectContaining({ severity: 'error', field: 'alt.is' }));
    });

    it('sniffs image formats and dimensions from magic bytes', () => {
      expect(sniffImage(fakePng(640, 480))).toEqual({ format: 'png', width: 640, height: 480 });
      const gif = Buffer.alloc(13);
      gif.write('GIF89a', 0, 'latin1');
      gif.writeUInt16LE(32, 6);
      gif.writeUInt16LE(16, 8);
      expect(sniffImage(gif)).toEqual({ format: 'gif', width: 32, height: 16 });
      const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x04, 0x00, 0x00, 0xff, 0xc0, 0x00, 0x11, 0x08, 0x01, 0x2c, 0x01, 0x90, 0x03, 0, 0, 0, 0]);
      expect(sniffImage(jpeg)).toEqual({ format: 'jpeg', width: 400, height: 300 });
      const webp = Buffer.alloc(30);
      webp.write('RIFF', 0, 'latin1');
      webp.write('WEBPVP8X', 8, 'latin1');
      webp.writeUIntLE(2399, 24, 3);
      webp.writeUIntLE(1599, 27, 3);
      expect(sniffImage(webp)).toEqual({ format: 'webp', width: 2400, height: 1600 });
      const avif = Buffer.alloc(64);
      avif.writeUInt32BE(24, 0);
      avif.write('ftypavif', 4, 'latin1');
      avif.write('ispe', 40, 'latin1');
      avif.writeUInt32BE(1000, 48);
      avif.writeUInt32BE(800, 52);
      expect(sniffImage(avif)).toEqual({ format: 'avif', width: 1000, height: 800 });
      expect(sniffImage(Buffer.from('<?xml version="1.0"?>\n<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 60"></svg>'))).toEqual({ format: 'svg', width: 120, height: 60 });
      expect(sniffImage(Buffer.from('<!DOCTYPE html><html></html>'))).toBeNull();
      expect(sniffImage(Buffer.alloc(0))).toBeNull();
    });
  });

  describe('encoding', () => {
    it('detects mojibake but not correct Icelandic', () => {
      expect(detectMojibake(ICELANDIC)).toEqual([]);
      expect(detectMojibake('IlmkertiÃ° meÃ° Ã¾Ã¦gilegum ilmi')).toEqual(['Ã°', 'Ã°', 'Ã¾', 'Ã¦']);
      expect(detectMojibake('Ã¶ Ã¡')).toHaveLength(2);
      expect(detectMojibake('ÃžÃ–')).toHaveLength(2); // "Þ" and "Ö" via Windows-1252
      expect(detectMojibake('broken � char')).toEqual(['�']);
      expect(detectMojibake('â€“ dash')).toHaveLength(1);
    });

    it('reports mojibake with line numbers and rejects non-UTF-8 files', () => {
      const decoded = decodeText(Buffer.from('slug,title_is\n"a","GÃ³Ã° vara"\n', 'utf8'), 'products.csv');
      expect(decoded.issues).toContainEqual(expect.objectContaining({ severity: 'error', code: 'mojibake', line: 2 }));
      const latin1 = Buffer.from('slug,title_is\n"a","Góð vara"\n', 'latin1');
      expect(decodeText(latin1, 'products.csv').issues).toContainEqual(expect.objectContaining({ severity: 'error', code: 'encoding' }));
      const utf16 = Buffer.concat([Buffer.from([0xff, 0xfe]), Buffer.from('slug', 'utf16le')]);
      expect(decodeText(utf16).issues).toContainEqual(expect.objectContaining({ code: 'encoding' }));
    });

    it('strips the UTF-8 BOM and normalises Windows line endings', () => {
      expect(stripBom('﻿slug')).toBe('slug');
      const decoded = decodeText(Buffer.from('﻿slug,title_is\r\n"a","Þ"\r\n', 'utf8'));
      expect(decoded.hadBom).toBe(true);
      expect(decoded.text).toBe('slug,title_is\n"a","Þ"\n');
      const csv = parseCsv(decoded.text);
      expect(csv.headers).toEqual(['slug', 'title_is']);
      expect(csv.rows[0]!.values).toEqual({ slug: 'a', title_is: 'Þ' });
    });

    it('parses multi-value cells and multi-line quoted fields', () => {
      expect(splitMulti(' a | b ||c| ')).toEqual(['a', 'b', 'c']);
      const text = `${PRODUCTS_CSV_HEADER}\r\n${productCsvRow('x', { images: 'one.png| two.png |three.webp', description: 'Fyrsta málsgrein.\r\n\r\nÖnnur málsgrein.' })}\r\n`;
      const csv = parseCsv(decodeText(Buffer.from(text, 'utf8')).text);
      expect(csv.issues).toEqual([]);
      expect(csv.rows[0]!.line).toBe(2);
      const record = csvRowToRecord('products', csv.rows[0]!.values);
      expect(record.images).toEqual(['one.png', 'two.png', 'three.webp']);
      expect(record.description).toEqual({ is: ['Fyrsta málsgrein.', 'Önnur málsgrein.'], en: ['EXAMPLE – description x'] });
    });

    it('preserves Icelandic characters through CSV → validation → normalised JSON', async () => {
      const title = `DÆMI – ${ICELANDIC}`;
      const inbox = await makeInbox({
        'products.csv': `﻿${PRODUCTS_CSV_HEADER}\r\n${productCsvRow('demo-a', { title })}\r\n`,
        'categories.csv': CATEGORIES_CSV,
        'image-map.csv': imageMapCsv([['a.png']]),
        'images/a.png': fakePng(1200, 1200),
      });
      const normalized = path.join(inbox, 'normalized');
      const { report, exitCode } = await runValidation({ inputDir: inbox, outDir: path.join(inbox, 'out'), dryRun: false, normalizedDir: normalized });
      expect(report.errors).toEqual([]);
      expect(exitCode).toBe(0);
      const products = JSON.parse(await fs.readFile(path.join(normalized, 'products.json'), 'utf8'));
      expect(products[0].title.is).toBe(title);
      const md = await fs.readFile(path.join(inbox, 'out', 'validation-report.md'), 'utf8');
      expect(detectMojibake(md)).toEqual([]);
    });
  });

  describe('duplicates', () => {
    it('findDuplicates groups by key', () => {
      expect(findDuplicates(['a', 'b', 'a', '', 'c', 'b'], (x) => x)).toEqual([
        { key: 'a', items: ['a', 'a'] },
        { key: 'b', items: ['b', 'b'] },
      ]);
    });

    it('detects duplicate slugs, titles and descriptions', () => {
      const { valid } = validateProducts([
        validProduct(),
        validProduct({ title: { is: 'Annað', en: 'Other' }, description: { is: ['Önnur'], en: ['Other'] }, shortDescription: { is: 'x', en: 'y' } }),
        validProduct({ slug: 'demo-other' }),
      ]);
      const data = Object.fromEntries(RECORD_KINDS.map((k) => [k, []])) as unknown as Dataset;
      data.products = valid;
      const groups = collectDuplicates(data);
      expect(groups).toContainEqual(expect.objectContaining({ type: 'slug', kind: 'products', value: 'demo-example-product', severity: 'error' }));
      expect(groups).toContainEqual(expect.objectContaining({ type: 'title', locale: 'is', severity: 'warning' }));
      expect(groups).toContainEqual(expect.objectContaining({ type: 'description', locale: 'en', severity: 'warning' }));
    });

    it('detects duplicate slugs across files and duplicate image content by SHA-256', async () => {
      const png = fakePng(1200, 1200);
      const inbox = await makeInbox({
        'products-1.csv': `${PRODUCTS_CSV_HEADER}\n${productCsvRow('demo-a', { images: 'a.png' })}\n`,
        'products-2.csv': `${PRODUCTS_CSV_HEADER}\n${productCsvRow('demo-a', { images: 'b.png', title: 'Annar titill' })}\n`,
        'categories.csv': CATEGORIES_CSV,
        'image-map.csv': imageMapCsv([['a.png'], ['b.png']]),
        'images/a.png': png,
        'images/b.png': png,
      });
      const { report, exitCode } = await runValidation({ inputDir: inbox, outDir: path.join(inbox, 'out') });
      expect(exitCode).toBe(1);
      expect(report.duplicates).toContainEqual(expect.objectContaining({ type: 'slug', value: 'demo-a', severity: 'error' }));
      expect(report.duplicates).toContainEqual(expect.objectContaining({ type: 'image-content', occurrences: ['images/a.png', 'images/b.png'] }));
      expect(report.importable.products).toEqual([]);
    });
  });

  describe('paths and redirects', () => {
    it('computes localized paths from the next-intl pathnames', () => {
      expect(computeNewPath('product', 'ilmkerti', 'is')).toBe('/is/vorur/ilmkerti');
      expect(computeNewPath('product', 'ilmkerti', 'en')).toBe('/en/products/ilmkerti');
      expect(computeNewPath('category', 'gjafir', 'is')).toBe('/is/flokkar/gjafir');
      expect(computeNewPath('category', 'gjafir', 'en')).toBe('/en/categories/gjafir');
      expect(computeNewPath('page', 'about', 'is')).toBe('/is/um-okkur');
      expect(computeNewPath('page', 'terms', 'en')).toBe('/en/terms');
      expect(computeNewPath('page', 'products', 'is')).toBe('/is/vorur');
      expect(computeNewPath('home', '', 'is')).toBe('/is');
      expect(() => computeNewPath('page', 'blog', 'is')).toThrow(/Unknown page/);
    });

    it('normalises old Wix URLs and protects new routes', () => {
      expect(normaliseOldUrl('https://www.aromaiceland.com/product-page/x/?utm=1#top').path).toBe('/product-page/x');
      expect(normaliseOldUrl('/').errors).not.toEqual([]);
      expect(normaliseOldUrl('https://example.com/a').warnings).not.toEqual([]);
      expect(isNewSitePath('/is/vorur/abc')).toBe(true);
      expect(isNewSitePath('/en/about')).toBe(true);
      expect(isNewSitePath('/product-page/abc')).toBe(false);
    });

    it('turns the slug map into redirect proposals and flags conflicts', async () => {
      const inbox = await makeInbox({
        'slug-map.csv': [
          'old_url,locale,entity_type,entity_slug,new_path',
          '"/product-page/old",en,product,demo-a,',
          '"/is/product-page/old",is,product,demo-a,',
          '"/old-about",en,page,about,',
          '"/old-about",en,page,contact,',
          '"/en/about",en,page,about,',
        ].join('\n'),
      });
      const { report } = await runValidation({ inputDir: inbox, outDir: path.join(inbox, 'out') });
      expect(report.proposedRedirects.map(({ source, destination }) => ({ source, destination }))).toEqual(
        expect.arrayContaining([
          { source: '/product-page/old', destination: '/en/products/demo-a' },
          { source: '/is/product-page/old', destination: '/is/vorur/demo-a' },
        ]),
      );
      expect(report.errors).toContainEqual(expect.objectContaining({ code: 'redirect-conflict' }));
      expect(report.errors).toContainEqual(expect.objectContaining({ code: 'redirect-shadows-route' }));
      const proposed = JSON.parse(await fs.readFile(path.join(inbox, 'out', 'proposed-redirects.json'), 'utf8'));
      expect(redirectsFileSchema.safeParse(proposed).success).toBe(true);
    });
  });

  describe('legal review gating', () => {
    it('only approved products can be importable', () => {
      const base = validateProducts([validProduct()]).valid[0]!.value;
      expect(isProductImportable({ ...base, legalReviewStatus: 'pending' }, { hasErrors: false, imageProblems: [] }).importable).toBe(false);
      expect(isProductImportable({ ...base, legalReviewStatus: 'rejected' }, { hasErrors: false, imageProblems: [] }).importable).toBe(false);
      expect(isProductImportable({ ...base, legalReviewStatus: 'approved' }, { hasErrors: false, imageProblems: [] }).importable).toBe(true);
      expect(isProductImportable({ ...base, legalReviewStatus: 'approved' }, { hasErrors: true, imageProblems: [] }).importable).toBe(false);
    });

    it('end to end: pending, rejected and unconfirmed-rights products are blocked', async () => {
      const inbox = await makeInbox({
        'products.csv': [
          PRODUCTS_CSV_HEADER,
          productCsvRow('demo-approved', { status: 'approved', images: 'a.png' }),
          productCsvRow('demo-pending', { status: 'pending', images: 'a.png' }),
          productCsvRow('demo-rejected', { status: 'rejected', images: 'a.png' }),
          productCsvRow('demo-no-rights', { status: 'approved', images: 'b.png' }),
        ].join('\n'),
        'categories.csv': CATEGORIES_CSV,
        'image-map.csv': imageMapCsv([['a.png', 'yes'], ['b.png', 'no']]),
        'images/a.png': fakePng(1200, 1200, 1),
        'images/b.png': fakePng(1200, 1200, 2),
      });
      const { report } = await runValidation({ inputDir: inbox, outDir: path.join(inbox, 'out') });
      expect(report.errors).toEqual([]);
      expect(report.importable.products).toEqual(['demo-approved']);
      expect(report.legalReview.pending.map((p) => p.slug)).toEqual(['demo-pending']);
      expect(report.legalReview.rejected.map((p) => p.slug)).toEqual(['demo-rejected']);
      const blocked = Object.fromEntries(report.importable.blockedProducts.map((b) => [b.slug, b.reasons.join('; ')]));
      expect(blocked['demo-no-rights']).toMatch(/usage rights/);
    });

    it('reports missing images, missing image-map entries and unknown categories as errors', async () => {
      const inbox = await makeInbox({
        'products.csv': `${PRODUCTS_CSV_HEADER}\n${productCsvRow('demo-a', { images: 'missing.png|unmapped.png' })}\n`,
        'image-map.csv': imageMapCsv([['missing.png']]),
        'images/unmapped.png': fakePng(1200, 1200),
        'images/empty.png': '',
      });
      const { report, exitCode } = await runValidation({ inputDir: inbox, outDir: path.join(inbox, 'out') });
      expect(exitCode).toBe(1);
      const codes = report.errors.map((e) => e.code);
      expect(codes).toEqual(expect.arrayContaining(['image-missing', 'image-not-mapped', 'unknown-category']));
      expect(report.warnings.map((w) => w.code)).toContain('image-unreferenced');
    });
  });

  describe('CLI', () => {
    it('exits 0 with a clear message for an empty inbox', async () => {
      const inbox = await makeInbox({ '.gitkeep': '' });
      const out = path.join(inbox, 'out');
      const lines: string[] = [];
      const code = await runCli(['--input', inbox, '--out', out], (l) => lines.push(l));
      expect(code).toBe(0);
      expect(lines.join('\n')).toMatch(/inbox is empty/i);
      const report = JSON.parse(await fs.readFile(path.join(out, 'validation-report.json'), 'utf8')) as ValidationReport;
      expect(report.status).toBe('empty');
    });

    it('exits 1 for a missing input folder or unknown flag', async () => {
      const quiet = () => undefined;
      expect(await runCli(['--input', path.join(os.tmpdir(), 'does-not-exist-aroma-xyz')], quiet)).toBe(1);
      expect(await runCli(['--bogus'], quiet)).toBe(1);
    });

    it('end-to-end dry run of the real CLI against a copy of the templates', { timeout: 60_000 }, async () => {
      const input = await makeTempDir('aroma-templates-');
      await fs.cp(TEMPLATES, input, { recursive: true });
      const before = (await fs.readdir(input, { recursive: true })).sort();
      const out = path.join(await makeTempDir('aroma-report-'), 'migration');
      const { stdout } = await execFileAsync(
        process.execPath,
        ['--import', 'tsx', path.join(ROOT, 'scripts', 'migration', 'validate.ts'), '--input', input, '--dry-run', '--out', out],
        { cwd: ROOT, encoding: 'utf8' },
      );
      expect(stdout).toMatch(/errors: 0/);
      const report = JSON.parse(await fs.readFile(path.join(out, 'validation-report.json'), 'utf8')) as ValidationReport;
      expect(report.mode).toBe('dry-run');
      expect(report.counts.errors).toBe(0);
      expect(report.counts.products).toBe(3);
      expect(report.legalReview.pending).toHaveLength(3);
      expect(report.counts.importableProducts).toBe(0);
      expect(report.proposedRedirects.length).toBeGreaterThan(0);
      const md = await fs.readFile(path.join(out, 'validation-report.md'), 'utf8');
      expect(md).toContain('DÆMI – Ilmkerti');
      expect((await fs.readdir(out)).sort()).toEqual(['proposed-redirects.json', 'validation-report.json', 'validation-report.md']);
      // Dry run must not write anything into the input folder.
      expect((await fs.readdir(input, { recursive: true })).sort()).toEqual(before);
    });
  });
});
