/**
 * Build the import inbox and the committed inventory from the raw collection of
 * the old aromaiceland.com site.
 *
 *   npx tsx scripts/migration/aroma/build-inbox.ts
 *
 * Inputs (git-ignored, produced by the collection step – see
 * reports/CONTENT_MIGRATION_REPORT.md):
 *   content-import/raw/pages/{en,is}-<page>.html
 *   content-import/raw/products-inventory.json
 *   content-import/raw/media/{site,products}/manifest.json + files
 *
 * Outputs:
 *   content-import/inbox/…                   (git-ignored) validator input, all products `pending`
 *   content-import/inventory/…               (committed) source register, review register,
 *                                            image register, pending redirects
 *   content-import/redirects.json            (committed) ACTIVE redirects – only to pages that render
 *
 * Offline: reads local files only, never contacts the old site or Sanity.
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { siteFaqs, sitePages } from '../../../src/data/site/content';
import type { PortableBlock } from '../../../src/lib/content/types';
import { candidateCategories, candidateProducts, excludedProducts, sourceInconsistencies } from './catalog-review';

const ROOT = process.cwd();
const RAW = path.join(ROOT, 'content-import/raw');
const INBOX = path.join(ROOT, 'content-import/inbox');
const INVENTORY = path.join(ROOT, 'content-import/inventory');
const ORIGIN = 'https://www.aromaiceland.com';
const COLLECTED = '2026-12-07';

const readJson = <T>(file: string): T => JSON.parse(fs.readFileSync(file, 'utf8')) as T;
const writeJson = (file: string, data: unknown) => {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
};
const csvCell = (v: string | number | boolean | undefined) => `"${String(v ?? '').replace(/"/g, '""')}"`;
const writeCsv = (file: string, header: string[], rows: (string | number | boolean | undefined)[][]) =>
  fs.writeFileSync(file, [header, ...rows].map((r) => r.map(csvCell).join(',')).join('\n') + '\n');
const nfc = (s: string) => s.normalize('NFC');
const encodePath = (p: string) => encodeURI(nfc(p));

// ---------------------------------------------------------------------------
// Raw inputs
// ---------------------------------------------------------------------------

interface AssetRecord {
  mediaId: string;
  sourceUrl: string;
  status: 'ok' | 'duplicate' | 'failed';
  file?: string;
  sha256?: string;
  format?: string;
  width?: number;
  height?: number;
  duplicateOf?: string;
}
interface ProductLd {
  name?: string;
  description?: string;
  offers?: { price?: string; availability?: string };
}
interface InventoryItem {
  slug: string;
  url: string;
  sitemapImages?: string[];
  enStatus: number;
  isStatus: number;
  en: { title?: string; canonical?: string; ld?: ProductLd };
  is: { title?: string; canonical?: string; ld?: ProductLd };
}

const inventory = readJson<InventoryItem[]>(path.join(RAW, 'products-inventory.json'));
const productMedia = readJson<AssetRecord[]>(path.join(RAW, 'media/products/manifest.json'));
const siteMedia = readJson<AssetRecord[]>(path.join(RAW, 'media/site/manifest.json'));
const mediaById = new Map([...productMedia, ...siteMedia].map((r) => [r.mediaId, r]));
const mediaIdOf = (url: string) => url.match(/\/media\/([^/]+)/)?.[1] ?? '';

/** Every old product must be classified exactly once. */
function checkCoverage() {
  const classified = new Map<string, string>();
  for (const e of excludedProducts) classified.set(nfc(e.slug), e.tier);
  for (const c of candidateProducts) {
    if (classified.has(nfc(c.oldSlug))) throw new Error(`Product classified twice: ${c.oldSlug}`);
    classified.set(nfc(c.oldSlug), 'A');
  }
  const seen = new Set(inventory.map((i) => nfc(i.slug)));
  const missing = [...seen].filter((s) => !classified.has(s));
  const unknown = [...classified.keys()].filter((s) => !seen.has(s));
  if (missing.length || unknown.length)
    throw new Error(`Classification mismatch. Unclassified: ${missing.join(', ')}; not in inventory: ${unknown.join(', ')}`);
  return classified;
}

// ---------------------------------------------------------------------------
// Source register (pages + products)
// ---------------------------------------------------------------------------

const PAGES: {
  file: string;
  path: string;
  type: string;
  newKey?: string;
  newPath?: { is: string; en: string };
  status: string;
  note?: string;
}[] = [
  {
    file: 'home',
    path: '/',
    type: 'home',
    newPath: { is: '/is', en: '/en' },
    status: 'migrated',
    note: 'Welcome/about text, delivery summary and customer-service notes migrated; poppers promotion and product grids not migrated.',
  },
  {
    file: 'about-us',
    path: '/about-us',
    type: 'page',
    newKey: 'about',
    newPath: { is: '/is/um-okkur', en: '/en/about' },
    status: 'migrated-draft',
    note: 'Original text mentions poppers – kept as a draft page (noindex) pending owner/legal review.',
  },
  {
    file: 'contact-us',
    path: '/contact-us',
    type: 'page',
    newKey: 'contact',
    newPath: { is: '/is/hafa-samband', en: '/en/contact' },
    status: 'migrated',
    note: 'Phone number conflicts (+354 777-2010 shown vs +354 624-5752 linked) – no phone published. Contact form not migrated (no data collection).',
  },
  {
    file: 'delivery',
    path: '/delivery',
    type: 'page',
    newKey: 'delivery',
    newPath: { is: '/is/afhending', en: '/en/delivery' },
    status: 'migrated-draft',
    note: 'Delivery prices and terms migrated verbatim; draft until the owner confirms they are current. Returns text moved to the Terms draft.',
  },
  {
    file: 'shop',
    path: '/shop',
    type: 'catalog',
    newPath: { is: '/is/vorur', en: '/en/products' },
    status: 'redirected',
    note: 'Product grid – catalog rebuilt from approved products only.',
  },
  {
    file: 'services-8',
    path: '/services-8',
    type: 'category',
    status: 'not-migrated',
    note: '"All Poppers" – legally uncertain products (review register). No destination.',
  },
  {
    file: 'services-8-1',
    path: '/services-8-1',
    type: 'category',
    status: 'pending-approval',
    note: '"Sextoys" – migrated as pending category "kynlifstaeki"; redirect prepared in redirects.pending.json.',
  },
  {
    file: 'services-8-2',
    path: '/services-8-2',
    type: 'category',
    status: 'not-migrated',
    note: '"Sex Boosters" – prescription medicines (excluded). No destination.',
  },
  {
    file: 'services-8-3',
    path: '/services-8-3',
    type: 'category',
    status: 'pending-approval',
    note: '"Lubes" – migrated as pending category "sleipiefni"; redirect prepared in redirects.pending.json.',
  },
  {
    file: 'poppers-pack',
    path: '/poppers-pack',
    type: 'category',
    status: 'pending-approval',
    note: '"Offers" – restored as category "tilbod" with the 7 approved products that have a verified offer price (content-import/inventory/offers.json); the 8 prescription medicines and 3 poppers on the old page stay excluded. Redirect in redirects.pending.json.',
  },
  {
    file: 'inquiry-services-page',
    path: '/inquiry-services-page',
    type: 'page',
    status: 'not-migrated',
    note: 'Empty Wix service page without content. No destination.',
  },
];

const decodeEntities = (s: string) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#x27;|&#39;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>');
const pick = (html: string, re: RegExp) => {
  const m = html.match(re);
  return m?.[1] ? decodeEntities(m[1].trim()) : undefined;
};

function pageMeta(locale: 'en' | 'is', file: string) {
  const f = path.join(RAW, 'pages', `${locale}-${file}.html`);
  if (!fs.existsSync(f)) return { httpStatus: 0 };
  const html = fs.readFileSync(f, 'utf8');
  const hreflang = [
    ...html.matchAll(/<link[^>]+rel="alternate"[^>]+hreflang="([^"]+)"[^>]*href="([^"]+)"|<link[^>]+href="([^"]+)"[^>]+hreflang="([^"]+)"/g),
  ].map((m) => ({
    hreflang: m[1] ?? m[4],
    href: m[2] ?? m[3],
  }));
  return {
    httpStatus: 200, // only pages that answered 200 were saved
    lang: pick(html, /<html[^>]+lang="([^"]+)"/),
    title: pick(html, /<title>([^<]*)<\/title>/),
    metaDescription: pick(html, /<meta[^>]+name="description"[^>]+content="([^"]*)"/),
    canonical: pick(html, /<link[^>]+rel="canonical"[^>]+href="([^"]+)"/),
    ogImage: pick(html, /<meta[^>]+property="og:image"[^>]+content="([^"]+)"/),
    robots: pick(html, /<meta[^>]+name="robots"[^>]+content="([^"]*)"/),
    hreflang,
  };
}

// ---------------------------------------------------------------------------
// Build
// ---------------------------------------------------------------------------

/** Poppers promotion; "free delivery above 12.000 kr" contradicts the delivery page's flat fee. */
const SEO_DESCRIPTION_HELD_BACK = /poppers|free delivery when ordering above/i;

const AVAILABILITY: Record<string, string> = {
  'https://schema.org/InStock': 'in_stock',
  'https://schema.org/OutOfStock': 'out_of_stock',
  'https://schema.org/PreOrder': 'preorder',
  'https://schema.org/LimitedAvailability': 'low_stock',
};

function main() {
  const classified = checkCoverage();
  const bySlug = new Map(inventory.map((i) => [nfc(i.slug), i]));
  fs.rmSync(INBOX, { recursive: true, force: true });
  fs.mkdirSync(path.join(INBOX, 'images'), { recursive: true });
  fs.writeFileSync(path.join(INBOX, '.gitkeep'), '');

  const imageRows: (string | boolean)[][] = [];
  const imageRegister: Record<string, unknown>[] = [];
  const translationRows: string[][] = [];

  /** Copy a verified original into inbox/images/<rel> and register it. */
  const addImage = (mediaId: string, rel: string, alt: { is: string; en: string }, usage: string, review: string) => {
    let rec = mediaById.get(mediaId);
    if (rec?.status === 'duplicate' && rec.duplicateOf) rec = mediaById.get(rec.duplicateOf);
    if (!rec || rec.status !== 'ok' || !rec.file) {
      imageRegister.push({ mediaId, usage, status: 'missing', review });
      return undefined;
    }
    const dir = productMedia.includes(rec) ? 'media/products' : 'media/site';
    const buf = fs.readFileSync(path.join(RAW, dir, rec.file));
    const sha256 = createHash('sha256').update(buf).digest('hex');
    if (sha256 !== rec.sha256) throw new Error(`Hash mismatch for ${rec.file}`);
    const ext = path.extname(rec.file).toLowerCase();
    const target = `${rel}${ext}`;
    fs.mkdirSync(path.dirname(path.join(INBOX, 'images', target)), {
      recursive: true,
    });
    fs.writeFileSync(path.join(INBOX, 'images', target), buf);
    imageRows.push([target, sha256, alt.is, alt.en, usage, rec.sourceUrl, true]);
    imageRegister.push({
      mediaId,
      file: target,
      sourceUrl: rec.sourceUrl,
      sha256,
      width: rec.width,
      height: rec.height,
      format: rec.format,
      usage,
      review,
    });
    return target;
  };

  // --- Products (tier A, pending) -----------------------------------------
  const products = candidateProducts.map((c) => {
    const src = bySlug.get(nfc(c.oldSlug))!;
    const ld = src.en.ld ?? {};
    const images = (src.sitemapImages ?? [])
      .map((u, i) =>
        addImage(
          mediaIdOf(u),
          `products/${c.slug}-${i + 1}`,
          {
            is: `${c.title.is} – vörumynd ${i + 1}`,
            en: `${c.title.en} – product image ${i + 1}`,
          },
          `product:${c.slug}`,
          'pending owner + legal approval (with the product)',
        ),
      )
      .filter((f): f is string => Boolean(f));
    const draftSide = c.sourceLanguage === 'en' ? 'is' : 'en';
    for (const field of ['title', 'short'] as const) {
      translationRows.push([`product.${c.slug}.${field}`, c[field].is, c[field].en, 'draft']);
    }
    void draftSide;
    return {
      slug: c.slug,
      title: c.title,
      shortDescription: c.short,
      description: c.description,
      priceIsk: Number(ld.offers?.price),
      availability: AVAILABILITY[ld.offers?.availability ?? ''] ?? 'out_of_stock',
      categories: c.categories,
      images,
      legalReviewStatus: 'pending' as const,
      oldWixUrl: {
        en: encodePath(`/product-page/${c.oldSlug}`),
        is: encodePath(`/is/product-page/${c.oldSlug}`),
      },
    };
  });
  writeJson(path.join(INBOX, 'products.json'), {
    _comment: `Generated by scripts/migration/aroma/build-inbox.ts from the public aromaiceland.com store (${COLLECTED}). Every product is legalReviewStatus "pending" and is NOT on the website until approved. Icelandic text is a draft translation of the English source unless the source itself was Icelandic.`,
    items: products,
  });

  // --- Categories --------------------------------------------------------
  writeJson(path.join(INBOX, 'categories.json'), {
    _comment: 'Lawful categories from the old site ("Sextoys", "Lubes"). Descriptions are neutral drafts – the old pages had none.',
    items: candidateCategories.map((c) => ({
      slug: c.slug,
      title: c.title,
      description: c.description,
      featured: true,
      order: c.order,
      oldWixUrl: { en: c.oldPath, is: `/is${c.oldPath}` },
    })),
  });
  for (const c of candidateCategories) translationRows.push([`category.${c.slug}.title`, c.title.is, c.title.en, 'draft']);

  // --- Pages & FAQ (from the migrated site content) ------------------------
  const blocks = (body: (typeof sitePages)[keyof typeof sitePages]['body'], locale: 'is' | 'en'): PortableBlock[] => body.map((b) => b[locale]);
  const oldPageUrl: Partial<Record<string, string>> = {
    about: '/about-us',
    contact: '/contact-us',
    delivery: '/delivery',
  };
  writeJson(path.join(INBOX, 'pages.json'), {
    _comment:
      'Migrated pages (same content as src/data/site/content.ts). Legal pages stay draft. Contact and FAQ have no body: they are built from site settings and faq.json.',
    items: Object.entries(sitePages)
      .filter(([, p]) => p.body.length > 0)
      .map(([key, p]) => ({
        key,
        title: p.title,
        intro: p.intro,
        body: { is: blocks(p.body, 'is'), en: blocks(p.body, 'en') },
        isLegal: p.isLegal,
        status: p.status,
        ...(p.seoTitle ? { seo: { title: p.seoTitle } } : {}),
        ...(oldPageUrl[key] ? { oldWixUrl: { en: oldPageUrl[key], is: `/is${oldPageUrl[key]}` } } : {}),
      })),
  });
  for (const [key, p] of Object.entries(sitePages)) translationRows.push([`page.${key}.title`, p.title.is, p.title.en, 'draft']);
  writeJson(path.join(INBOX, 'faq.json'), {
    items: siteFaqs.map((f) => ({
      id: f.id,
      group: f.group,
      question: f.question,
      answer: f.answer,
      order: f.order,
    })),
  });

  // --- General site images -------------------------------------------------
  const SITE_IMAGES: {
    id: string;
    rel: string;
    alt: { is: string; en: string };
    usage: string;
    review: string;
  }[] = [
    {
      id: 'c06b73_aefcfd8e0272445e9c393846b8ffa203~mv2.jpg',
      rel: 'site/aroma-iceland-logo',
      alt: { is: 'Merki Aroma Iceland', en: 'Aroma Iceland logo' },
      usage: 'logo',
      review: 'approved branding (public og:image of the old site)',
    },
    {
      id: 'c06b73_a24b3a3b094a45bc9fa45b8af66199f2~mv2.png',
      rel: 'site/delivery',
      alt: { is: 'Afhending pöntunar', en: 'Order delivery' },
      usage: 'page:delivery',
      review: 'general image – owner to confirm use',
    },
    {
      id: 'c06b73_c7e179e2324d4cc18d566c80481c8505~mv2.png',
      rel: 'site/customer-service',
      alt: { is: 'Þjónustuver', en: 'Customer service' },
      usage: 'page:contact',
      review: 'general image – owner to confirm use',
    },
  ];
  for (const s of SITE_IMAGES) addImage(s.id, s.rel, s.alt, s.usage, s.review);
  writeCsv(path.join(INBOX, 'image-map.csv'), ['file', 'sha256', 'alt_is', 'alt_en', 'usage', 'source_url', 'rights_confirmed'], imageRows);
  writeCsv(path.join(INBOX, 'translation-map.csv'), ['key', 'is', 'en', 'status'], translationRows);

  // --- Slug map (pages without a record) & SEO from the source --------------
  writeCsv(
    path.join(INBOX, 'slug-map.csv'),
    ['old_url', 'locale', 'entity_type', 'entity_slug', 'new_path'],
    [
      ['/shop', 'en', 'page', 'products', ''],
      ['/is/shop', 'is', 'page', 'products', ''],
    ],
  );
  const seoRows: string[][] = [];
  for (const pg of PAGES.filter((p) => p.newKey)) {
    const en = pageMeta('en', pg.file);
    // Source titles are "<Page> | Aroma Iceland"; the source has no Icelandic SEO text.
    // Descriptions that promote excluded products or contradict the page are kept in
    // the source register only (OWNER_REVIEW), not proposed for import.
    const description = en.metaDescription && !SEO_DESCRIPTION_HELD_BACK.test(en.metaDescription) ? en.metaDescription : '';
    if (en.title) seoRows.push(['page', pg.newKey!, '', en.title, '', description, '', '']);
  }
  writeCsv(
    path.join(INBOX, 'seo-map.csv'),
    ['entity_type', 'entity_slug', 'seo_title_is', 'seo_title_en', 'seo_description_is', 'seo_description_en', 'og_image', 'no_index'],
    seoRows,
  );

  // --- Committed inventory ------------------------------------------------
  const pageRegister = PAGES.flatMap((pg) =>
    (['en', 'is'] as const).map((locale) => {
      const oldPath = locale === 'en' ? pg.path : pg.path === '/' ? '/is' : `/is${pg.path}`;
      return {
        url: ORIGIN + oldPath,
        type: pg.type,
        locale,
        ...pageMeta(locale, pg.file),
        translationOf: locale === 'is' ? ORIGIN + pg.path : undefined,
        translated: false, // the /is pages show the English text
        migrationStatus: pg.status,
        newPath: pg.newPath?.[locale],
        note: pg.note,
      };
    }),
  );
  const productRegister = inventory.map((item) => {
    const tier = classified.get(nfc(item.slug))!;
    const candidate = candidateProducts.find((c) => nfc(c.oldSlug) === nfc(item.slug));
    const excluded = excludedProducts.find((e) => nfc(e.slug) === nfc(item.slug));
    return {
      url: item.url,
      isUrl: `${ORIGIN}${encodePath(`/is/product-page/${item.slug}`)}`,
      type: 'product',
      httpStatus: { en: item.enStatus, is: item.isStatus },
      name: item.en.ld?.name?.trim() ?? item.en.title,
      tier,
      migrationStatus: tier === 'A' ? 'pending-approval' : 'not-migrated',
      reason: excluded?.reason,
      newSlug: candidate?.slug,
      pendingPath: candidate
        ? {
            is: `/is/vorur/${candidate.slug}`,
            en: `/en/products/${candidate.slug}`,
          }
        : undefined,
      imageCount: item.sitemapImages?.length ?? 0,
      inconsistency: sourceInconsistencies.find((s) => nfc(s.slug) === nfc(item.slug))?.note,
    };
  });
  writeJson(path.join(INVENTORY, 'source-register.json'), {
    _comment: `Read-only inventory of ${ORIGIN} (sitemaps, page HTML, product JSON-LD), collected ${COLLECTED}. Generated by scripts/migration/aroma/build-inbox.ts. Product text and images of tiers R/U are intentionally NOT recorded.`,
    collected: COLLECTED,
    robots: 'Allow: / · Disallow: *?lightbox=',
    hreflang: 'Old site: x-default + en-us → /, is-is → /is (the /is pages are untranslated English)',
    pages: pageRegister,
    products: productRegister,
  });
  writeJson(path.join(INVENTORY, 'catalog-review.json'), {
    _comment:
      'Owner + legal review register. Tier R = prescription medicines (never migrated), U = legally uncertain (not migrated), A = lawful, migrated as pending.',
    counts: {
      total: inventory.length,
      A: candidateProducts.length,
      R: excludedProducts.filter((e) => e.tier === 'R').length,
      U: excludedProducts.filter((e) => e.tier === 'U').length,
    },
    pending: candidateProducts.map((c) => ({
      oldSlug: c.oldSlug,
      slug: c.slug,
      categories: c.categories,
      categorySource: c.categorySource,
      translation: `${c.sourceLanguage === 'en' ? 'is' : 'en'} is a draft`,
    })),
    excluded: excludedProducts,
    inconsistencies: sourceInconsistencies,
  });
  writeJson(path.join(INVENTORY, 'image-register.json'), imageRegister);

  // --- Redirects ------------------------------------------------------------
  // ACTIVE: only destinations that render today (general pages + catalog index).
  const active = PAGES.filter((p) => p.newPath && p.path !== '/').flatMap((p) => [
    { source: p.path, destination: p.newPath!.en, permanent: true },
    { source: `/is${p.path}`, destination: p.newPath!.is, permanent: true },
  ]);
  writeJson(path.join(ROOT, 'content-import/redirects.json'), active);
  // Also fed to the validator, which checks them for loops, chains, conflicts and shadowed routes.
  writeJson(path.join(INBOX, 'redirects.json'), active);
  // PENDING: activate (move into redirects.json) only together with the approved records.
  writeJson(path.join(INVENTORY, 'redirects.pending.json'), {
    _comment:
      'Redirects for pending products/categories. Move an entry to content-import/redirects.json only when its product or category is approved and live; until then these old URLs 404 (never redirect them to the homepage).',
    redirects: [
      ...candidateCategories.flatMap((c) => [
        {
          source: c.oldPath,
          destination: `/en/categories/${c.slug}`,
          permanent: true,
        },
        {
          source: `/is${c.oldPath}`,
          destination: `/is/flokkar/${c.slug}`,
          permanent: true,
        },
      ]),
      ...candidateProducts.flatMap((c) => [
        {
          source: encodePath(`/product-page/${c.oldSlug}`),
          destination: `/en/products/${c.slug}`,
          permanent: true,
        },
        {
          source: encodePath(`/is/product-page/${c.oldSlug}`),
          destination: `/is/vorur/${c.slug}`,
          permanent: true,
        },
      ]),
    ],
    noDestination: [
      ...PAGES.filter((p) => p.status === 'not-migrated').flatMap((p) => [p.path, `/is${p.path}`]),
      ...excludedProducts.flatMap((e) => [encodePath(`/product-page/${e.slug}`), encodePath(`/is/product-page/${e.slug}`)]),
    ],
  });

  console.log(
    `products ${products.length} pending (${inventory.length} on the old site) · images ${imageRows.length} · redirects ${active.length} active / ${
      candidateProducts.length * 2 + candidateCategories.length * 2
    } pending · inbox → ${path.relative(ROOT, INBOX)}`,
  );
}

main();
