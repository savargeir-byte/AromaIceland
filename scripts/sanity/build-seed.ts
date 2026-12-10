/**
 * Sanity seed: turns the migrated local content (src/data/**) into Sanity
 * documents shaped exactly like the Studio schema.
 *
 *  - `buildSeedDocuments()` is PURE (no network, no filesystem). It is used by
 *    the real importer (scripts/sanity/import.ts, owned by the lead) and by the
 *    unit tests (tests/unit/sanity-seed.test.ts).
 *  - Run directly, this file is a DRY RUN that writes NDJSON for review:
 *
 *      npx tsx scripts/sanity/build-seed.ts
 *      → content-import/normalized/sanity-seed.ndjson (gitignored)
 *
 *    That file is for REVIEW only. Import with `scripts/sanity/import.ts`, which
 *    checks that the dataset is private and refuses unsafe documents. Do not use
 *    `sanity dataset import` directly: it performs none of those checks.
 *
 * Safety rules baked in (and unit-tested):
 *  - Every product is `approvalStatus: 'pending'` with NO approval record; it is
 *    not shown on the website until an administrator clicks "Samþykkja" (the
 *    server verifies the administrator and signs the approval).
 *  - Legal pages (terms, privacy, cookies) are always `status: 'draft'`.
 *  - Contact information is `verified: false`; the owner confirms it in Studio.
 *  - Development-only texts (the "new website under construction" announcement,
 *    the "website in development" footer note, FAQ answers about the
 *    development build) and demonstration records are NOT seeded.
 *  - Exception, `mirrorWebsite: true` (scripts/sanity/sync-site-content.ts only):
 *    the site documents then mirror what the pre-launch website shows today
 *    (those development notices, the repo's contact verification and default
 *    SEO), so serving site content from Sanity changes nothing visible. The owner
 *    edits or removes them in Studio at launch. Products are unaffected.
 *
 * Image fields reference assets by a placeholder `_ref` of the form
 * `image-local:/media/catalog/x.webp` (catalog) or
 * `image-local:/media/editorial/x.webp` (hero, tiles, floating layers); the
 * importer uploads `assets` and swaps in the real asset ids. Every image
 * carries its alt text (Icelandic + English) and, when known, its hotspot.
 *
 * Catalog fields (V3 data model): categories are seeded `visible: true`; products
 * get `primaryCategory` (their first known category), `onSale` (true exactly when
 * the migrated record has a verified offer price) and `hidden: false`. No sale
 * window (saleStart/saleEnd) is invented. All of it is still pending approval.
 *
 * Homepage V3 (Midnight Steel): lighting values are normalised to the new
 * presets (legacy amethyst/nebula/dusk are mapped, never stored), and every
 * tile gets overlay, text placement, aspect and `visible` (default true).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { approvedCategories, approvedProducts, type ApprovedImage } from '@/data/catalog/approved';
import {
  categoryHeroes,
  siteAnnouncements,
  siteFaqs,
  siteHero,
  siteHomeSections,
  siteNavigation,
  sitePages,
  siteSettings,
} from '@/data/site/content';
import { normalizeAspect, normalizeLighting, normalizeOverlay, normalizeTextPlacement } from '@/lib/content/presets';
import type { LPageSection } from '@/data/site/content';
import type { Cta, Localized, PageKey, PortableBlock } from '@/lib/content/types';

export type SanityDoc = { _id: string; _type: string; [key: string]: unknown };
/** A root-relative image under public/ with alt text (ApprovedImage, editorial LImage). */
type LocalImage = Pick<ApprovedImage, 'src' | 'alt'> & { hotspot?: { x: number; y: number } };
export interface SeedAsset {
  /** Placeholder reference used in documents, e.g. `image-local:/media/catalog/x.webp`. */
  ref: string;
  /** Path under `public/`, e.g. `/media/catalog/x.webp`. */
  localPath: string;
  alt: { is: string; en: string };
}
/** A video under public/ (converted original GIFs), uploaded as a Sanity file asset. */
export interface SeedFile {
  /** Placeholder reference used in documents, e.g. `file-local:/media/original/x.mp4`. */
  ref: string;
  localPath: string;
}
export interface Seed {
  documents: SanityDoc[];
  assets: SeedAsset[];
  files: SeedFile[];
}

export const LOCAL_ASSET_PREFIX = 'image-local:';
export const LOCAL_FILE_PREFIX = 'file-local:';

/** Development-only texts that are not real content (see header). */
const DEV_ONLY_ANNOUNCEMENTS = new Set(['ann-1']);
const DEV_ONLY_FAQS = new Set(['faq-1', 'faq-2']);

/** Product review note: the owner approved them on the old site; an admin must confirm here. */
export const PRODUCT_REVIEW_NOTE =
  'Eigandinn samþykkti þessa vöru í eldri útgáfu vefsins 7. desember 2026. Stjórnandi þarf að staðfesta hana hér með „Samþykkja“ áður en hún birtist á vefnum.';

type Href = Cta['href'];
type LCta = { label: Localized; href: Href; variant?: Cta['variant'] };

/** Sanity array keys: stable, unique within the array, [a-zA-Z0-9-_] only. */
export function keyed<T extends object>(items: readonly T[], keyOf: (item: T, i: number) => string): (T & { _key: string })[] {
  const seen = new Set<string>();
  return items.map((item, i) => {
    let key = keyOf(item, i).replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40) || `k${i}`;
    while (seen.has(key)) key = `${key}-${i}`;
    seen.add(key);
    return { ...item, _key: key };
  });
}

const ls = (v: Localized | undefined) => (v ? { _type: 'localeString', is: v.is, en: v.en ?? '' } : undefined);
const lt = (v: Localized | undefined) => (v ? { _type: 'localeText', is: v.is, en: v.en ?? '' } : undefined);
const ltParagraphs = (v: Localized<string[]> | undefined) =>
  v ? { _type: 'localeText', is: v.is.join('\n\n'), en: (v.en ?? []).join('\n\n') } : undefined;

/** Drop undefined values so documents stay minimal. */
function clean<T extends Record<string, unknown>>(obj: T): T {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined)) as T;
}

/** Optional image fields of local hero scenes, layers and tiles (typed loosely so older local data still builds). */
const withImage = (item: object) => item as { image?: LocalImage; mobileImage?: LocalImage; foreground?: LocalImage };

export const productId = (slug: string) => `product-${slug}`;
export const categoryId = (slug: string) => `category-${slug}`;
export const pageId = (key: PageKey) => `page-${key}`;
export const faqId = (id: string) => `faq-${id.replace(/^faq-/, '')}`;

export interface SeedOptions {
  /** Mirror the current website (development notices, contact verification, default SEO); see the header. */
  mirrorWebsite?: boolean;
}

export function buildSeedDocuments(options: SeedOptions = {}): Seed {
  const mirror = options.mirrorWebsite === true;
  const knownCategories = new Set(approvedCategories.map((c) => c.slug));
  const knownProducts = new Set(approvedProducts.map((p) => p.slug));
  const assets = new Map<string, SeedAsset>();
  const files = new Map<string, SeedFile>();

  const ref = (id: string) => ({ _type: 'reference', _ref: id });

  /** Local image (catalog or editorial) → accessibleImage with a placeholder asset ref, alt text and hotspot. */
  const image = (img: LocalImage | undefined) => {
    if (!img?.src) return undefined;
    const localPath = img.src.startsWith('/') ? img.src : `/${img.src}`;
    const assetRef = `${LOCAL_ASSET_PREFIX}${localPath}`;
    if (!assets.has(localPath)) assets.set(localPath, { ref: assetRef, localPath, alt: { is: img.alt.is, en: img.alt.en ?? img.alt.is } });
    const hotspot = img.hotspot
      ? { _type: 'sanity.imageHotspot', x: img.hotspot.x, y: img.hotspot.y, width: 0.6, height: 0.6 }
      : undefined;
    return clean({ _type: 'accessibleImage', asset: ref(assetRef), alt: ls(img.alt), hotspot });
  };

  /** Local video → file field with a placeholder asset ref. */
  const video = (src: string) => {
    const localPath = src.startsWith('/') ? src : `/${src}`;
    const fileRef = `${LOCAL_FILE_PREFIX}${localPath}`;
    if (!files.has(localPath)) files.set(localPath, { ref: fileRef, localPath });
    return { _type: 'file', asset: ref(fileRef) };
  };

  const link = (href: Href) => {
    if (href.pathname === '/products/[slug]') {
      return knownProducts.has(href.params.slug) ? { _type: 'link', kind: 'product', product: ref(productId(href.params.slug)) } : undefined;
    }
    if (href.pathname === '/categories/[slug]') {
      return knownCategories.has(href.params.slug) ? { _type: 'link', kind: 'category', category: ref(categoryId(href.params.slug)) } : undefined;
    }
    return { _type: 'link', kind: 'route', route: href.pathname };
  };

  const cta = (c: LCta | undefined) => (c ? clean({ _type: 'cta', label: ls(c.label), link: link(c.href), variant: c.variant }) : undefined);
  const navChild = (n: { label: Localized; href: Href }) => clean({ _type: 'navChildItem', label: ls(n.label), link: link(n.href) });

  /** Page visual sections (Studio: Síður → Myndir og hlutar). Schema type per section from PAGE_SECTION_TYPES. */
  const SECTION_SCHEMA: Record<LPageSection['type'], string> = {
    imageFeature: 'pageImageFeature',
    infoCards: 'pageInfoCards',
    imageBand: 'pageImageBand',
    animatedMedia: 'pageAnimatedMedia',
    gallery: 'pageGallery',
  };
  const pageSection = ({ _key, ...s }: LPageSection & { _key: string }) =>
    clean({
      _type: SECTION_SCHEMA[s.type],
      _key,
      visible: s.visible,
      eyebrow: ls(s.eyebrow),
      title: ls(s.title),
      body: ltParagraphs(s.body),
      image: s.type === 'animatedMedia' ? undefined : image(s.image),
      mobileImage: image(s.mobileImage),
      mediaSide: s.mediaSide,
      cta: cta(s.cta),
      cards: s.cards
        ? keyed(s.cards, (c) => c.key).map((c) =>
            clean({ _type: 'pageInfoCard', _key: c._key, icon: c.icon, title: ls(c.title), text: lt(c.text), highlight: ls(c.highlight), image: image(c.image) }),
          )
        : undefined,
      note: lt(s.note),
      decoration: s.decoration,
      video: s.media ? video(s.media.src) : undefined,
      poster: s.media ? image(s.media.poster) : undefined,
      images: s.images ? keyed(s.images, (_img, i) => `img${i}`).map(({ _key: k, ...img }) => ({ ...image(img)!, _key: k })) : undefined,
    });

  const blocks = (body: Localized<PortableBlock>[], locale: 'is' | 'en') => {
    const out: Record<string, unknown>[] = [];
    body.forEach((b, i) => {
      const block = b[locale] ?? b.is;
      const k = `b${i}`;
      const span = (text: string, key: string) => ({ _type: 'span', _key: `${key}s`, text, marks: [] });
      if (block.type === 'notice') out.push({ _type: 'notice', _key: k, tone: block.tone, text: block.text });
      else if (block.type === 'heading') out.push({ _type: 'block', _key: k, style: `h${block.level}`, markDefs: [], children: [span(block.text, k)] });
      else if (block.type === 'paragraph') out.push({ _type: 'block', _key: k, style: 'normal', markDefs: [], children: [span(block.text, k)] });
      else
        block.items.forEach((item, j) =>
          out.push({ _type: 'block', _key: `${k}-${j}`, style: 'normal', listItem: 'bullet', level: 1, markDefs: [], children: [span(item, `${k}-${j}`)] }),
        );
    });
    return out;
  };

  const documents: SanityDoc[] = [];

  /* Singletons (id = type name) ------------------------------------------ */
  documents.push(
    clean({
      _id: 'siteSettings',
      _type: 'siteSettings',
      siteName: { _type: 'localeString', is: siteSettings.siteName, en: siteSettings.siteName },
      tagline: ls(siteSettings.tagline),
      description: lt(siteSettings.description),
      seo: mirror
        ? { _type: 'seo', title: { _type: 'localeString', is: siteSettings.siteName, en: siteSettings.siteName }, description: lt(siteSettings.description) }
        : undefined,
    }),
  );

  documents.push({
    _id: 'navigation',
    _type: 'navigation',
    main: keyed(siteNavigation.main, (n) => n.label.en ?? n.label.is).map(({ _key, ...n }) => ({ ...navChild(n), _type: 'navItem', _key })),
  });

  // The footer note in the local data is a development notice – not seeded (unless mirroring the website).
  documents.push({
    _id: 'footer',
    _type: 'footer',
    ...(mirror ? { note: lt(siteNavigation.footerNote) } : {}),
    columns: keyed(siteNavigation.footer, (c) => c.title.en ?? c.title.is).map((c) => ({
      _type: 'footerColumn',
      _key: c._key,
      title: ls(c.title),
      links: keyed<{ label: Localized; href: Href }>(c.links, (l) => l.label.en ?? l.label.is).map(({ _key, ...l }) => ({
        ...navChild(l),
        _key,
      })),
    })),
  });

  documents.push(
    clean({
      _id: 'contactInfo',
      _type: 'contactInfo',
      // Never trust migrated contact details blindly: the owner confirms them in Studio.
      verified: mirror ? siteSettings.contact.verified : false,
      email: siteSettings.contact.email,
      social: keyed(siteSettings.contact.social, (s) => s.network).map((s) => ({ _type: 'socialLink', _key: s._key, network: s.network, url: s.url })),
    }),
  );

  documents.push({
    _id: 'homePage',
    _type: 'homePage',
    hero: {
      _type: 'hero',
      // Owner look (Útlit og hreyfing); unset fields keep the Studio defaults.
      ...clean({ visualPreset: siteHero.visual.preset, animationIntensity: siteHero.visual.intensity, backgroundTreatment: siteHero.visual.background }),
      scenes: keyed(siteHero.scenes, (s) => s.key).map((s) =>
        clean({
          _type: 'heroScene',
          _key: s._key,
          eyebrow: ls(s.eyebrow),
          headline: ls(s.headline),
          description: lt(s.description),
          primaryCta: cta(s.primaryCta),
          secondaryCta: cta(s.secondaryCta),
          image: image(withImage(s).image),
          mobileImage: image(withImage(s).mobileImage),
          lighting: normalizeLighting(s.lighting),
          layers: keyed(s.layers, (l) => l.key).map((l) =>
            clean({
              _type: 'heroLayer',
              _key: l._key,
              image: image(withImage(l).image),
              art: l.art,
              slot: l.slot,
              depth: l.depth,
              size: l.size,
              hideOnMobile: l.hideOnMobile,
            }),
          ),
        }),
      ),
      motion: { _type: 'heroMotion', ...siteHero.motion },
    },
    sections: keyed(siteHomeSections, (s) => s.key).map((s) =>
      clean({
        _type: 'homeSection',
        _key: s._key,
        type: s.type,
        visible: s.visible,
        eyebrow: ls(s.eyebrow),
        title: ls(s.title),
        intro: lt(s.intro),
        body: ltParagraphs(s.body),
        cta: cta(s.cta),
        limit: s.limit,
        products: s.productSlugs?.filter((slug) => knownProducts.has(slug)).map((slug) => ({ ...ref(productId(slug)), _key: slug })),
        layout: s.layout,
        lighting: s.lighting ? normalizeLighting(s.lighting) : undefined,
        image: image(s.image),
        mobileImage: image(s.mobileImage),
        art: s.art,
        tiles: s.tiles
          ? keyed(s.tiles, (t) => t.key).map((t) =>
              clean({
                _type: 'bentoTile',
                _key: t._key,
                // Hidden tiles stay in Sanity (owner can show them again); the website filters them out.
                visible: (t as { visible?: boolean }).visible !== false,
                eyebrow: ls(t.eyebrow),
                title: ls(t.title),
                description: lt(t.description),
                image: image(withImage(t).image),
                mobileImage: image(withImage(t).mobileImage),
                foreground: image(withImage(t).foreground),
                art: t.art,
                link: t.href ? link(t.href) : undefined,
                size: t.size,
                aspect: normalizeAspect((t as { aspect?: unknown }).aspect),
                textPlacement: normalizeTextPlacement((t as { textPlacement?: unknown }).textPlacement),
                overlay: normalizeOverlay((t as { overlay?: unknown }).overlay),
                motion: t.motion,
                lighting: normalizeLighting(t.lighting),
              }),
            )
          : undefined,
      }),
    ),
  });

  /* Catalog (real migrated catalog only – never the demo catalog) ---------- */
  for (const c of approvedCategories) {
    documents.push(
      clean({
        _id: categoryId(c.slug),
        _type: 'category',
        title: ls(c.title),
        slug: { _type: 'slug', current: c.slug },
        description: lt(c.description),
        image: image(c.image),
        heroImage: image(categoryHeroes[c.slug]),
        visible: true,
        featured: c.featured,
        order: c.order,
      }),
    );
  }

  for (const p of approvedProducts) {
    const categorySlugs = p.categories.filter((slug) => knownCategories.has(slug));
    documents.push(
      clean({
        _id: productId(p.slug),
        _type: 'product',
        title: ls(p.title),
        slug: { _type: 'slug', current: p.slug },
        shortDescription: lt(p.short),
        description: ltParagraphs(p.description),
        images: keyed(p.images, (_img, i) => `img${i}`).map(({ _key, ...img }) => ({ ...image(img)!, _key })),
        categories: keyed(
          categorySlugs.map((slug) => ref(categoryId(slug))),
          (r) => r._ref,
        ),
        primaryCategory: categorySlugs[0] ? ref(categoryId(categorySlugs[0])) : undefined,
        price: p.price,
        salePrice: p.salePrice,
        onSale: p.salePrice !== undefined,
        availability: p.availability,
        hidden: false,
        featured: p.featured,
        isNew: p.isNew,
        publishedAt: new Date(p.publishedAt).toISOString(),
        // Never approved by the seed: an administrator approves in Studio (server-signed).
        approvalStatus: 'pending',
        reviewNote: PRODUCT_REVIEW_NOTE,
      }),
    );
  }

  /* Pages, FAQ, announcements --------------------------------------------- */
  for (const [key, page] of Object.entries(sitePages) as [PageKey, (typeof sitePages)[PageKey]][]) {
    documents.push(
      clean({
        _id: pageId(key),
        _type: 'page',
        key,
        title: ls(page.title),
        intro: lt(page.intro),
        body: { _type: 'localeBlockContent', is: blocks(page.body, 'is'), en: blocks(page.body, 'en') },
        isLegal: page.isLegal,
        // Legal pages are never approved by a script.
        status: page.isLegal ? 'draft' : page.status,
        seo: page.seoTitle ? { _type: 'seo', title: ls(page.seoTitle) } : undefined,
        // Legal pages carry no imagery (the Studio hides these fields for them).
        hero: page.hero && !page.isLegal ? { _type: 'pageHero', visible: true, image: image(page.hero.image), mobileImage: image(page.hero.mobileImage) } : undefined,
        sections: page.sections?.length && !page.isLegal ? keyed(page.sections, (x) => x.key).map(pageSection) : undefined,
      }),
    );
  }

  for (const f of siteFaqs.filter((f) => mirror || !DEV_ONLY_FAQS.has(f.id))) {
    documents.push({ _id: faqId(f.id), _type: 'faqItem', question: ls(f.question), answer: lt(f.answer), group: ls(f.group), order: f.order });
  }

  for (const a of siteAnnouncements.filter((a) => mirror || !DEV_ONLY_ANNOUNCEMENTS.has(a.id))) {
    documents.push(clean({ _id: `announcement-${a.id}`, _type: 'announcement', title: ls(a.title), body: lt(a.body), cta: cta(a.cta) }));
  }

  return { documents, assets: [...assets.values()], files: [...files.values()] };
}

/**
 * For the NDJSON review file only: replace placeholder asset references with
 * Sanity CLI `_sanityAsset` file URLs so `sanity dataset import` can upload them.
 */
export function toCliImportDocuments(documents: SanityDoc[], publicDir: string): SanityDoc[] {
  const swap = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(swap);
    if (!value || typeof value !== 'object') return value;
    const obj = value as Record<string, unknown>;
    const assetRef = (obj.asset as { _ref?: unknown } | undefined)?._ref;
    const prefix = [LOCAL_ASSET_PREFIX, LOCAL_FILE_PREFIX].find((x) => typeof assetRef === 'string' && assetRef.startsWith(x));
    if (prefix && typeof assetRef === 'string') {
      const rest = { ...obj };
      delete rest.asset;
      const file = path.join(publicDir, assetRef.slice(prefix.length));
      const kind = prefix === LOCAL_FILE_PREFIX ? 'file' : 'image';
      return { ...(swap(rest) as object), _sanityAsset: `${kind}@file://${file.replace(/\\/g, '/').replace(/^([A-Za-z]):/, '/$1:')}` };
    }
    return Object.fromEntries(Object.entries(obj).map(([k, v]) => [k, swap(v)]));
  };
  return documents.map((d) => swap(d) as SanityDoc);
}

function main() {
  if (process.argv.slice(2).some((a) => /^--(write|import|commit|token)/.test(a))) {
    console.error('build-seed.ts is a dry run and never writes to Sanity. The importer is scripts/sanity/import.ts.');
    process.exit(2);
  }
  const root = process.cwd();
  const outFile = path.join(root, 'content-import', 'normalized', 'sanity-seed.ndjson');
  const { documents, assets, files } = buildSeedDocuments();
  const cliDocs = toCliImportDocuments(documents, path.join(root, 'public'));
  mkdirSync(path.dirname(outFile), { recursive: true });
  writeFileSync(outFile, cliDocs.map((d) => JSON.stringify(d)).join('\n') + '\n', 'utf8');
  const counts = documents.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d._type]: (acc[d._type] ?? 0) + 1 }), {});
  console.log(`Wrote ${documents.length} documents to ${path.relative(root, outFile)} (dry run – nothing sent to Sanity).`);
  for (const [type, n] of Object.entries(counts).sort()) console.log(`  ${type.padEnd(14)} ${n}`);
  console.log(`  images         ${assets.length}`);
  console.log(`  videos         ${files.length}`);
}

// Run only when executed directly (tsx, CommonJS), never when imported by tests or the importer.
if (typeof __filename !== 'undefined' && process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) main();
