/**
 * SEO completeness report (M10.5). Reads content READ-ONLY and writes reports/SEO_COMPLETENESS.md:
 * counts and per-item lists of missing or weak SEO fields, in Icelandic and English. No secrets, no
 * customer data, no content bodies (slugs and field names only).
 *
 *   npx tsx scripts/seo-completeness.ts                 # repository data (local provider)
 *   npx tsx scripts/seo-completeness.ts --source d1-remote   # remote D1 via `wrangler d1 execute` (SELECT only)
 *   npx tsx scripts/seo-completeness.ts --source d1-local
 *   npx tsx scripts/seo-completeness.ts --sqlite <file>      # a local D1 sqlite file, opened read-only
 *   options: --out <file>  --db <name> (default aromaiceland-db)
 *
 * D1 modes read with `preview: true` so that no approval signing secret is needed. Hidden, archived
 * and legally restricted records are still excluded by the reader; unapproved records are reported
 * in their own count. The signature check itself is not re-run here.
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import type { D1DatabaseLike, D1StatementLike } from '../src/lib/d1/database';
import { createD1Reader } from '../src/lib/content/d1-reader';
import { localProvider } from '../src/lib/content/local-provider';
import type { Category, ContentProvider, ImageAsset, Locale, Page, PageKey, Product } from '../src/lib/content/types';

const args = process.argv.slice(2);
const opt = (name: string, fallback: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 && args[i + 1] ? args[i + 1]! : fallback;
};
const SQLITE = opt('sqlite', '');
const SOURCE = SQLITE ? 'sqlite' : opt('source', 'repo');
const OUT = opt('out', 'reports/SEO_COMPLETENESS.md');
const DB_NAME = opt('db', 'aromaiceland-db');
const WRANGLER = 'node_modules/wrangler/bin/wrangler.js';
const LOCALES: Locale[] = ['is', 'en'];
const PAGE_KEYS: PageKey[] = ['about', 'contact', 'faq', 'delivery', 'payment', 'terms', 'privacy', 'cookies'];

/* ------------------------------------------------------------------ read-only D1 over wrangler */

const literal = (v: unknown): string => {
  if (v === null || v === undefined) return 'NULL';
  if (typeof v === 'number') return String(v);
  return `'${String(v).replace(/'/g, "''")}'`;
};
const inline = (sql: string, values: unknown[]) => {
  let i = 0;
  return sql.replace(/\?/g, () => literal(values[i++]));
};

function wranglerDb(remote: boolean): D1DatabaseLike {
  const run = <T>(sql: string): T[] => {
    if (!/^\s*SELECT\b/i.test(sql)) throw new Error('read-only: only SELECT is allowed');
    const r = spawnSync(process.execPath, [WRANGLER, 'd1', 'execute', DB_NAME, remote ? '--remote' : '--local', '--json', '--command', sql], {
      encoding: 'utf8',
      maxBuffer: 256 * 1024 * 1024,
    });
    if (!r.stdout.trim().startsWith('[')) {
      const text = /"text":\s*"([^"]+)"/.exec(r.stdout)?.[1] ?? r.stderr.slice(0, 200);
      throw new Error(`wrangler d1 failed: ${text}`);
    }
    const parsed = JSON.parse(r.stdout) as { results?: T[] }[];
    return parsed[0]?.results ?? [];
  };
  const statement = (sql: string, values: unknown[] = []): D1StatementLike => ({
    bind: (...v: unknown[]) => statement(sql, v),
    all: async <T,>() => ({ results: run<T>(inline(sql, values)), success: true }),
    first: async <T,>() => run<T>(inline(sql, values))[0] ?? null,
  });
  return {
    prepare: (sql: string) => statement(sql),
    batch: async <T,>(list: D1StatementLike[]) => Promise.all(list.map((s) => s.all<T>())),
  };
}

function sqliteDb(file: string): D1DatabaseLike {
  const db = new DatabaseSync(file, { readOnly: true });
  const statement = (sql: string, values: unknown[] = []): D1StatementLike => ({
    bind: (...v: unknown[]) => statement(sql, v),
    all: async <T,>() => ({ results: db.prepare(sql).all(...(values as never[])) as T[], success: true }),
    first: async <T,>() => ((db.prepare(sql).get(...(values as never[])) as T | undefined) ?? null),
  });
  return { prepare: (sql: string) => statement(sql), batch: async <T,>(list: D1StatementLike[]) => Promise.all(list.map((q) => q.all<T>())) };
}

function d1Provider(db: D1DatabaseLike): Pick<ContentProvider, 'getProducts' | 'getCategories' | 'getPage'> & { getHome: (l: Locale) => Promise<{ seo: { title?: string; description?: string } }> } {
  const reader = createD1Reader(db, { gate: { secret: '', production: false, preview: true }, preview: true });
  return {
    getProducts: (l) => reader.products(l),
    getCategories: (l) => reader.categories(l),
    getPage: (l, k) => reader.page(l, k),
    getHome: async (l) => (await reader.home(l).catch(() => ({ seo: {} }))) as { seo: { title?: string; description?: string } },
  };
}

/* ------------------------------------------------------------------ checks */

type Issue = { item: string; missing: string[]; weak: string[] };
const TITLE_MAX = 60;
const DESC_MIN = 50;
const DESC_MAX = 160;

function textChecks(label: string, title: string | undefined, seoTitle: string | undefined, description: string | undefined, seoDescription: string | undefined, out: Issue) {
  if (!title?.trim()) out.missing.push(`${label}title`);
  if (!seoTitle?.trim()) out.weak.push(`${label}seo.title (falls back to the item title)`);
  else if (seoTitle.length > TITLE_MAX) out.weak.push(`${label}seo.title longer than ${TITLE_MAX} chars`);
  if (!seoDescription?.trim()) {
    if (!description?.trim()) out.missing.push(`${label}meta description (no seo.description and no text to fall back to)`);
    else out.weak.push(`${label}seo.description (falls back to the page text, cut at ${DESC_MAX} chars)`);
  } else if (seoDescription.length < DESC_MIN || seoDescription.length > DESC_MAX) out.weak.push(`${label}seo.description ${seoDescription.length < DESC_MIN ? 'shorter than' : 'longer than'} ${seoDescription.length < DESC_MIN ? DESC_MIN : DESC_MAX} chars`);
}

function imageChecks(label: string, images: ImageAsset[], itemTitle: string, out: Issue) {
  const real = images.filter((i) => i.url);
  if (!real.length) {
    out.missing.push(`${label}image`);
    return;
  }
  const noAlt = real.filter((i) => !i.alt?.trim()).length;
  const fallbackAlt = real.filter((i) => i.alt?.trim() && i.alt.trim() === itemTitle.trim()).length;
  if (noAlt) out.missing.push(`${label}alt text on ${noAlt} of ${real.length} images`);
  if (fallbackAlt) out.weak.push(`${label}alt text equals the item title on ${fallbackAlt} of ${real.length} images (no own description)`);
}

const clean = (i: Issue) => i.missing.length || i.weak.length;

/* ------------------------------------------------------------------ run */

async function main() {
  const provider =
    SOURCE === 'repo'
      ? { getProducts: localProvider.getProducts.bind(localProvider), getCategories: localProvider.getCategories.bind(localProvider), getPage: localProvider.getPage.bind(localProvider), getHome: (l: Locale) => localProvider.getHomePage(l) }
      : SOURCE === 'd1-remote' || SOURCE === 'd1-local'
        ? d1Provider(wranglerDb(SOURCE === 'd1-remote'))
        : SOURCE === 'sqlite'
          ? d1Provider(sqliteDb(SQLITE))
        : (() => {
            throw new Error(`unknown --source ${SOURCE} (repo | d1-local | d1-remote), or use --sqlite <file>`);
          })();

  const lines: string[] = [];
  const summary: string[] = [];
  const issuesByLocale: Record<string, { products: Issue[]; categories: Issue[]; pages: Issue[]; home: Issue }> = {};
  const counts: Record<string, { products: number; unapproved: number; categories: number; pages: number }> = {};

  for (const locale of LOCALES) {
    const [products, categories, home] = await Promise.all([provider.getProducts(locale) as Promise<Product[]>, provider.getCategories(locale) as Promise<Category[]>, provider.getHome(locale)]);
    const pages: Page[] = [];
    for (const key of PAGE_KEYS) {
      const p = await provider.getPage(locale, key);
      if (p) pages.push(p);
    }
    counts[locale] = { products: products.length, unapproved: products.filter((p) => p.previewUnapproved).length, categories: categories.length, pages: pages.length };

    const productIssues: Issue[] = [];
    for (const p of products) {
      const it: Issue = { item: p.slug, missing: [], weak: [] };
      textChecks('', p.title, p.seo.title, p.shortDescription || p.description[0], p.seo.description, it);
      if (!p.shortDescription?.trim()) it.weak.push(p.description[0] ? 'shortDescription (description used instead)' : 'shortDescription');
      imageChecks('', p.images, p.title, it);
      if (!(p.price > 0)) it.missing.push('price (Product offers need a price)');
      if (clean(it)) productIssues.push(it);
    }
    const categoryIssues: Issue[] = [];
    for (const c of categories) {
      const it: Issue = { item: c.slug, missing: [], weak: [] };
      textChecks('', c.title, c.seo.title, c.description, c.seo.description, it);
      imageChecks('', [c.image], c.title, it);
      if (clean(it)) categoryIssues.push(it);
    }
    const pageIssues: Issue[] = [];
    for (const pg of pages) {
      const it: Issue = { item: pg.key ?? pg.title, missing: [], weak: [] };
      textChecks('', pg.title, pg.seo.title, pg.intro, pg.seo.description, it);
      if (clean(it)) pageIssues.push(it);
    }
    const homeIssue: Issue = { item: 'home', missing: [], weak: [] };
    if (!home.seo.title) homeIssue.weak.push('seo.title (falls back to "Aroma Iceland – tagline")');
    if (!home.seo.description) homeIssue.weak.push('seo.description (falls back to the site description)');
    issuesByLocale[locale] = { products: productIssues, categories: categoryIssues, pages: pageIssues, home: homeIssue };
  }

  const stamp = new Date().toISOString().slice(0, 10);
  lines.push('# SEO completeness', '');
  lines.push(`Generated ${stamp} by \`scripts/seo-completeness.ts\` (source: \`${SOURCE}\`). Counts and slugs only: no secrets, no customer data, no text bodies.`, '');
  lines.push('"Missing" = the page would ship without that field. "Weak" = a code fallback fills it (see the list below), but an owner-written value is better.', '');
  lines.push('Code fallbacks in place: meta title = item title (+ site name suffix); meta description = seo.description, else the short description, else the first paragraph, cut at 160 characters (no invented text);', 'OG/Twitter image = seo image, else the first product/category/page image, else the per-locale default card; canonical + hreflang (is, en, x-default) on every page; Product JSON-LD with an Offer only for non-demo products; BreadcrumbList on product, category and content pages; Organization (+ telephone) on the home page.', '');
  if (SOURCE !== 'repo') lines.push('D1 / sqlite modes read the reader in preview mode (no signing secret): hidden, archived and legally restricted records are excluded, the approval signature is not re-verified here.', '');

  for (const locale of LOCALES) {
    const c = counts[locale]!;
    const iss = issuesByLocale[locale]!;
    summary.push(`| ${locale.toUpperCase()} | ${c.products} (${iss.products.filter((i) => i.missing.length).length} with missing fields, ${iss.products.length} with any gap) | ${c.categories} (${iss.categories.filter((i) => i.missing.length).length} / ${iss.categories.length}) | ${c.pages} (${iss.pages.filter((i) => i.missing.length).length} / ${iss.pages.length}) |`);
  }
  lines.push('## Summary', '', '| Locale | Products examined (missing / any gap) | Categories | Content pages |', '| --- | --- | --- | --- |', ...summary, '');
  for (const locale of LOCALES) {
    const c = counts[locale]!;
    if (c.unapproved) lines.push(`${locale.toUpperCase()}: ${c.unapproved} of ${c.products} products are not approved yet (reported as such by the reader).`, '');
  }

  for (const locale of LOCALES) {
    const iss = issuesByLocale[locale]!;
    lines.push(`## ${locale === 'is' ? 'Icelandic (is)' : 'English (en)'}`, '');
    if (iss.home.weak.length || iss.home.missing.length) lines.push(`- **home**: ${[...iss.home.missing.map((m) => `MISSING ${m}`), ...iss.home.weak].join('; ')}`, '');
    for (const [title, list] of [['Products', iss.products], ['Categories', iss.categories], ['Content pages', iss.pages]] as const) {
      lines.push(`### ${title}`, '');
      if (!list.length) lines.push('No gaps.', '');
      else {
        // Group identical gap sets so a 600-product catalog stays readable.
        const groups = new Map<string, string[]>();
        for (const i of list) {
          const key = [...i.missing.map((m) => `MISSING ${m}`), ...i.weak].join('; ');
          groups.set(key, [...(groups.get(key) ?? []), i.item]);
        }
        for (const [key, items] of [...groups.entries()].sort((a, b) => b[1].length - a[1].length)) {
          lines.push(`- ${items.length} item(s): ${key}`);
          lines.push(`  - ${items.slice(0, 40).join(', ')}${items.length > 40 ? `, … (+${items.length - 40} more)` : ''}`);
        }
        lines.push('');
      }
    }
  }

  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, lines.join('\n') + '\n');
  console.log(`wrote ${OUT}`);
  for (const l of summary) console.log(l);
}

main().catch((e) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
