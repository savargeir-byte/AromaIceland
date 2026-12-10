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

import type { Tool } from 'sanity';
import { createApproval, verifyApproval } from '@/lib/approval/approval';
import {
  APPROVED_PRODUCT_FILTER,
  DEFAULT_HERO_MOTION,
  HOME_PAGE_QUERY,
  mapBentoTile,
  mapHero,
  mapHeroLayer,
  mapHeroMotion,
  mapHeroScene,
  mapHomeSection,
  pickPreset,
  PRODUCTS_QUERY,
  PRODUCT_QUERY,
} from '@/lib/content/sanity-provider';
import { SafeDuplicateAction } from '@/sanity/actions/safe-duplicate-action';
import {
  approvalState,
  assetRefToUrl,
  buildCatalogItems,
  computeDashboard,
  filterCatalog,
  findTranslationGaps,
  groupDocuments,
  needsReview,
  paginate,
  publicationState,
  seoReport,
  translationGap,
  type SanityDoc,
} from '@/sanity/lib/content-health';
import { sanitizeDuplicate } from '@/sanity/lib/duplicate';
import { duplicateGroups, filterAssets, type AssetRow } from '@/sanity/lib/media';
import { sitePath } from '@/sanity/presentation';
import { LIGHTING_PRESETS, resolveSectionLayout, SECTION_LAYOUTS } from '@/sanity/schemaTypes/constants';
import { resolveDocumentActions } from '@/sanity/structure';
import { ADMIN_ONLY_TOOLS, composeTools, TOOL_ORDER } from '@/sanity/tools';

const SECRET = 'x'.repeat(48);
const img = (id = 'image-abc-1000x800-jpg') => ({
  asset: { _id: id, url: `https://cdn.sanity.io/images/p/d/${id}.jpg`, metadata: { dimensions: { width: 1000, height: 800 } } },
  alt: 'Lýsing',
});

/* -------------------------------------------------------------------------- */
/* Translations                                                                */
/* -------------------------------------------------------------------------- */

describe('translation gaps', () => {
  it('translationGap detects which language is missing', () => {
    expect(translationGap({ is: 'Halló', en: 'Hello' })).toBeNull();
    expect(translationGap({ is: 'Halló', en: '' })).toBe('en');
    expect(translationGap({ is: '  ', en: 'Hello' })).toBe('is');
    // nothing filled in at all is "empty", not a translation gap
    expect(translationGap({ is: '', en: '' })).toBeNull();
    expect(translationGap('plain string')).toBeNull();
  });

  it('findTranslationGaps walks nested fields and ignores system / approval keys', () => {
    const gaps = findTranslationGaps({
      _id: 'p1',
      _type: 'product',
      title: { is: 'Ilmkerti', en: '' },
      seo: { description: { is: '', en: 'Candle' } },
      approval: { note: { is: 'x', en: '' } },
    });
    expect(gaps.map((g) => g.missing).sort()).toEqual(['en', 'is']);
    expect(gaps.every((g) => !g.path.includes('approval'))).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* Catalog / dashboard                                                         */
/* -------------------------------------------------------------------------- */

const T0 = '2026-11-01T10:00:00Z';
const later = (min: number) => new Date(Date.parse(T0) + min * 60_000).toISOString();
const approved = (id: string, extra: Partial<SanityDoc> = {}): SanityDoc => ({
  _id: id,
  _type: 'product',
  _updatedAt: T0,
  title: { is: `Vara ${id}`, en: `Product ${id}` },
  slug: { current: id },
  approvalStatus: 'approved',
  approval: { approvedAt: T0, signature: 'sig' },
  images: [{ _key: 'a', asset: { _ref: 'image-abc-800x600-jpg' } }],
  categories: [{ _ref: 'cat-1' }],
  price: 4990,
  ...extra,
});

describe('catalog helpers', () => {
  const rows: SanityDoc[] = [
    approved('live'),
    approved('edited-after', { _updatedAt: later(30) }),
    approved('has-draft'),
    { ...approved('has-draft'), _id: 'drafts.has-draft', _updatedAt: later(5) },
    approved('pending', { approvalStatus: 'pending', approval: undefined, images: [] }),
    approved('archived', { archived: true }),
    approved('rejected', { approvalStatus: 'rejected', title: { is: 'Hafnað', en: '' } }),
    { _id: 'drafts.new', _type: 'product', _updatedAt: later(1), title: { is: 'Ný', en: '' }, approvalStatus: 'pending' },
    { _id: 'versions.r1.live', _type: 'product', title: { is: 'Útgáfa' } },
  ];
  const entries = groupDocuments(rows);
  const items = buildCatalogItems(entries, new Map([['cat-1', 'Ilmkerti']]));
  const byId = (id: string) => items.find((i) => i.id === id)!;

  it('groups drafts with their published document and ignores release versions', () => {
    expect(entries.map((e) => e.id).sort()).toEqual(['archived', 'edited-after', 'has-draft', 'live', 'new', 'pending', 'rejected']);
    expect(publicationState(entries.find((e) => e.id === 'has-draft')!)).toBe('changed');
    expect(publicationState(entries.find((e) => e.id === 'new')!)).toBe('draft');
    expect(publicationState(entries.find((e) => e.id === 'live')!)).toBe('published');
  });

  it('needsReview is an honest estimate: pending, unpublished edits or saved after approval', () => {
    const get = (id: string) => entries.find((e) => e.id === id)!;
    expect(needsReview(get('live'))).toBe(false);
    expect(needsReview(get('edited-after'))).toBe(true);
    expect(needsReview(get('has-draft'))).toBe(true);
    expect(needsReview(get('pending'))).toBe(true);
    expect(needsReview(get('archived'))).toBe(false);
    expect(needsReview(get('rejected'))).toBe(false);
    expect(approvalState(get('archived').published)).toBe('archived');
  });

  it('filterCatalog filters by status, category, search (accent-insensitive) and gaps', () => {
    const ids = (f: Parameters<typeof filterCatalog>[1]) => filterCatalog(items, f).map((i) => i.id).sort();
    expect(ids({ status: 'live' })).toEqual(['edited-after', 'has-draft', 'live']);
    expect(ids({ status: 'archived' })).toEqual(['archived']);
    expect(ids({ status: 'rejected' })).toEqual(['rejected']);
    expect(ids({ status: 'draft' })).toEqual(['has-draft', 'new']);
    expect(ids({ missingImage: true })).toEqual(['new', 'pending']);
    expect(ids({ missingTranslation: true })).toEqual(['new', 'rejected']);
    expect(ids({ search: 'hafnad' })).toEqual(['rejected']);
    expect(ids({ search: 'ilmkerti', categoryId: 'cat-1' })).toHaveLength(6);
    expect(byId('live').categoryNames).toEqual(['Ilmkerti']);
  });

  it('paginate clamps the page', () => {
    const list = Array.from({ length: 50 }, (_, i) => i);
    expect(paginate(list, 3, 24)).toEqual({ items: [48, 49], page: 3, pages: 3 });
    expect(paginate(list, 99, 24).page).toBe(3);
    expect(paginate([], 1, 24)).toEqual({ items: [], page: 1, pages: 1 });
  });

  it('assetRefToUrl builds a CDN thumbnail from a reference only', () => {
    expect(assetRefToUrl('image-abc-800x600-jpg', 'proj', 'production', 200)).toBe(
      'https://cdn.sanity.io/images/proj/production/abc-800x600.jpg?w=200&h=200&fit=crop&auto=format',
    );
    expect(assetRefToUrl('nonsense', 'p', 'd')).toBeUndefined();
  });

  it('computeDashboard counts real numbers and sorts attention by severity', () => {
    const stats = computeDashboard(rows);
    expect(stats.productsTotal).toBe(7);
    expect(stats.productsLive).toBe(3);
    expect(stats.archived).toBe(1);
    expect(stats.needsReview).toBe(4); // edited-after, has-draft, pending, new
    expect(stats.missingImages).toBe(2);
    expect(stats.draftDocs).toBe(2);
    const tones = stats.attention.map((a) => a.tone);
    expect([...tones].sort((a, b) => ['critical', 'caution', 'primary'].indexOf(a) - ['critical', 'caution', 'primary'].indexOf(b))).toEqual(tones);
    expect(stats.recentlyEdited[0]!.id).toBe('edited-after');
  });

  it('computeDashboard handles an empty dataset', () => {
    const stats = computeDashboard([]);
    expect(stats.productsTotal).toBe(0);
    expect(stats.attention).toEqual([]);
  });
});

describe('seoReport', () => {
  it('flags missing descriptions, long titles and noindex', () => {
    const report = seoReport({
      id: 'about',
      type: 'page',
      published: { _id: 'about', _type: 'page', title: { is: 'Um okkur' }, seo: { title: { is: 'x'.repeat(70), en: '' }, noIndex: true } },
    })!;
    const messages = report.issues.map((i) => i.message).join(' | ');
    expect(report.issues.some((i) => i.tone === 'critical')).toBe(true);
    expect(messages).toMatch(/70 stafir/);
    expect(messages).toMatch(/noindex/);
    expect(seoReport({ id: 'n', type: 'navigation', published: { _id: 'n', _type: 'navigation' } })).toBeNull();
  });

  it('falls back to the page text and the document title', () => {
    const report = seoReport({
      id: 'c',
      type: 'category',
      published: { _id: 'c', _type: 'category', title: { is: 'Ilmkerti', en: 'Candles' }, intro: { is: 'Handgerð kerti', en: 'Candles' } },
    })!;
    expect(report.seoTitle).toBe('Ilmkerti');
    expect(report.usesFallbackTitle).toBe(true);
    expect(report.seoDescription).toBe('Handgerð kerti');
    expect(report.issues.every((i) => i.tone === 'caution')).toBe(true);
  });
});

/* -------------------------------------------------------------------------- */
/* Media                                                                        */
/* -------------------------------------------------------------------------- */

describe('media library helpers', () => {
  const asset = (id: string, extra: Partial<AssetRow>): AssetRow => ({ _id: id, url: `https://x/${id}`, usage: 0, ...extra });
  const assets = [
    asset('a', { originalFilename: 'kerti.jpg', altText: 'Kerti', usage: 2, size: 100, _createdAt: '2026-01-01', sha1hash: 'h1' }),
    asset('b', { originalFilename: 'sápa.jpg', altText: '', usage: 0, size: 300, _createdAt: '2026-03-01', sha1hash: 'h1' }),
    asset('c', { originalFilename: 'ilmur.png', usage: 1, size: 200, _createdAt: '2026-02-01', sha1hash: 'h2' }),
  ];

  it('filters by missing alt text, usage and search, and sorts', () => {
    expect(filterAssets(assets, { filter: 'missingAlt' }).map((a) => a._id)).toEqual(['b', 'c']);
    expect(filterAssets(assets, { filter: 'unused' }).map((a) => a._id)).toEqual(['b']);
    expect(filterAssets(assets, { filter: 'used', sort: 'oldest' }).map((a) => a._id)).toEqual(['a', 'c']);
    expect(filterAssets(assets, { search: 'sapa' }).map((a) => a._id)).toEqual(['b']);
    expect(filterAssets(assets, { sort: 'largest' }).map((a) => a._id)).toEqual(['b', 'c', 'a']);
    expect(filterAssets(assets, {}).map((a) => a._id)).toEqual(['b', 'c', 'a']);
  });

  it('groups duplicates by content hash', () => {
    expect(duplicateGroups(assets).map((g) => g.map((a) => a._id))).toEqual([['a', 'b']]);
  });
});

/* -------------------------------------------------------------------------- */
/* Safe duplicate + approval security                                           */
/* -------------------------------------------------------------------------- */

describe('safe duplicate', () => {
  const product = {
    _id: 'p1',
    _type: 'product',
    _rev: 'r',
    _createdAt: T0,
    _updatedAt: T0,
    title: { is: 'Ilmkerti', en: 'Candle' },
    slug: { _type: 'slug', current: 'ilmkerti' },
    price: 4990,
    approvalStatus: 'approved',
    reviewNote: 'ok',
    archived: true,
    approval: { contentHash: 'h', approvedBy: 'a', approvedAt: T0, signature: 's' },
  };

  it('strips approval, slug, archive and system fields and resets status to pending', () => {
    const copy = sanitizeDuplicate(product, 'drafts.new-id');
    expect(copy._id).toBe('drafts.new-id');
    expect(copy).not.toHaveProperty('approval');
    expect(copy).not.toHaveProperty('slug');
    expect(copy).not.toHaveProperty('archived');
    expect(copy).not.toHaveProperty('reviewNote');
    expect(copy).not.toHaveProperty('_rev');
    expect(copy.approvalStatus).toBe('pending');
    expect(copy.title).toEqual({ is: 'Ilmkerti (afrit)', en: 'Candle (copy)' });
    expect(copy.price).toBe(4990);
    expect(product.approval).toBeDefined(); // original untouched
  });

  it('resets legal page approval to draft', () => {
    const copy = sanitizeDuplicate({ _id: 'terms', _type: 'page', isLegal: true, status: 'approved', approvedBy: 'x', approvedAt: T0 }, 'drafts.t2');
    expect(copy.status).toBe('draft');
    expect(copy).not.toHaveProperty('approvedBy');
    expect(copy).not.toHaveProperty('approvedAt');
  });

  it('an approval copied verbatim onto another document fails server verification', () => {
    const doc = { title: { is: 'Ilmkerti' }, slug: { current: 'ilmkerti' }, price: 4990 };
    const approval = createApproval({ secret: SECRET, documentId: 'p1', documentType: 'product', doc, approvedBy: 'admin@example.com' });
    expect(verifyApproval({ secret: SECRET, documentId: 'p1', documentType: 'product', doc, approval })).toEqual({ valid: true });
    // Identical content, different document id (e.g. Sanity's built-in duplicate or an API copy):
    expect(verifyApproval({ secret: SECRET, documentId: 'p2', documentType: 'product', doc, approval })).toEqual({
      valid: false,
      reason: 'bad-signature',
    });
    expect(verifyApproval({ secret: SECRET, documentId: 'drafts.p2', documentType: 'product', doc, approval }).valid).toBe(false);
  });

  it('the Studio swaps the built-in duplicate for the safe one on products and pages only', () => {
    const actions = ['publish', 'duplicate', 'delete'].map((action) => Object.assign(() => null, { action }));
    for (const schemaType of ['product', 'page']) {
      const resolved = resolveDocumentActions(actions as never, { schemaType });
      expect(resolved[1]).toBe(SafeDuplicateAction);
      expect(resolved).not.toContain(actions[1]);
    }
    const other = resolveDocumentActions(actions as never, { schemaType: 'category' });
    expect(other[1]).toBe(actions[1]);
  });
});

/* -------------------------------------------------------------------------- */
/* Navigation / presentation                                                    */
/* -------------------------------------------------------------------------- */

describe('studio navigation', () => {
  const plugin = (name: string): Tool => ({ name, title: name, component: () => null });
  const prev = [plugin('efni'), plugin('forskodun'), plugin('vision'), plugin('releases')];

  it('orders tools with Yfirlit first and hides developer tools from editors', () => {
    const editor = composeTools(prev, { roles: [{ name: 'editor' }] }).map((t) => t.name);
    expect(editor).toEqual([...TOOL_ORDER]);
    expect(editor[0]).toBe('yfirlit');
    for (const name of ADMIN_ONLY_TOOLS) expect(editor).not.toContain(name);
    expect(composeTools(prev, null).map((t) => t.name)).not.toContain('vision');
  });

  it('administrators also get Vision, labelled as a developer tool', () => {
    const admin = composeTools(prev, { roles: [{ name: 'administrator' }] });
    expect(admin.map((t) => t.name)).toEqual([...TOOL_ORDER, 'vision', 'releases']);
    expect(admin.find((t) => t.name === 'vision')!.title).toBe('GROQ (forritarar)');
  });

  it('sitePath builds localized website paths for Presentation', () => {
    expect(sitePath('is', '/')).toBe('/is');
    expect(sitePath('en', '/')).toBe('/en');
    expect(sitePath('is', '/products/[slug]', 'ilmkerti')).toMatch(/^\/is\/.+\/ilmkerti$/);
    expect(sitePath('en', '/products/[slug]', 'ilmkerti')).toMatch(/^\/en\/.+\/ilmkerti$/);
  });
});

/* -------------------------------------------------------------------------- */
/* Provider: V2 hero, bento, presets, archive                                   */
/* -------------------------------------------------------------------------- */

describe('provider V2 homepage mapping', () => {
  it('archived products are never public and never resolved by links', () => {
    expect(APPROVED_PRODUCT_FILTER).toContain('archived != true');
    expect(PRODUCTS_QUERY).toContain('archived != true');
    expect(PRODUCT_QUERY).toContain('archived != true');
    expect(HOME_PAGE_QUERY).toContain('product->archived != true');
  });

  it('pickPreset only accepts values from the closed list', () => {
    expect(pickPreset(LIGHTING_PRESETS, 'cobalt')).toBe('cobalt');
    // Legacy V2 values are not in the closed list; normalizeLighting() maps them.
    expect(pickPreset(LIGHTING_PRESETS, 'nebula')).toBeUndefined();
    expect(pickPreset(LIGHTING_PRESETS, 'neon-green')).toBeUndefined();
    expect(pickPreset(LIGHTING_PRESETS, null)).toBeUndefined();
  });

  it('mapHeroMotion defaults and clamps', () => {
    expect(mapHeroMotion(null)).toEqual(DEFAULT_HERO_MOTION);
    expect(mapHeroMotion({ enabled: false, preset: 'calm', speed: 'slow', sceneDuration: 99, autoRotate: false, transitionSeconds: 9 })).toEqual({
      enabled: false,
      preset: 'calm',
      speed: 'slow',
      sceneDuration: 20,
      autoRotate: false,
      transitionSeconds: 4,
    });
    expect(mapHeroMotion({ preset: 'warp', speed: 'ludicrous', sceneDuration: 1, transitionSeconds: 0.1 })).toEqual({
      ...DEFAULT_HERO_MOTION,
      sceneDuration: 5,
      transitionSeconds: 0.6,
    });
    expect(mapHeroMotion({ transitionSeconds: 1.26 }).transitionSeconds).toBe(1.3);
  });

  it('mapHeroLayer needs an image or valid art and defaults unknown presets', () => {
    expect(mapHeroLayer({ _key: 'l0' })).toBeNull();
    expect(mapHeroLayer({ _key: 'l0', art: 'unicorn' })).toBeNull();
    expect(mapHeroLayer({ _key: 'l1', art: 'orb', slot: 'nowhere', depth: 'front', size: 'xl' })).toEqual({
      key: 'l1',
      art: 'orb',
      slot: 'center-right',
      depth: 'front',
      size: 'md',
    });
    const withImage = mapHeroLayer({ _key: 'l2', image: img(), hideOnMobile: true })!;
    expect(withImage.image?.alt).toBe('Lýsing');
    expect(withImage.hideOnMobile).toBe(true);
  });

  it('mapHeroScene drops scenes without a headline and defaults lighting', () => {
    expect(mapHeroScene({ _key: 's0', headline: '  ' })).toBeNull();
    const scene = mapHeroScene({
      _key: 's1',
      headline: 'Ilmur Íslands',
      description: 'Lýsing',
      lighting: 'disco',
      layers: [{ _key: 'a', art: 'flacon' }, { _key: 'b' }],
      image: img(),
    })!;
    expect(scene.lighting).toBe('steel');
    expect(scene.layers.map((l) => l.key)).toEqual(['a']);
    expect(scene.image).toBeDefined();
    expect(scene).not.toHaveProperty('primaryCta');
  });

  it('mapHero returns null without a usable scene and maps video only with a source', () => {
    expect(mapHero(null)).toBeNull();
    expect(mapHero({ scenes: [{ _key: 'x', headline: '' }] })).toBeNull();
    const hero = mapHero({ scenes: [{ _key: 's', headline: 'H', description: 'D' }], video: { src: '', poster: img() } })!;
    expect(hero.scenes).toHaveLength(1);
    expect(hero.motion).toEqual(DEFAULT_HERO_MOTION);
    expect(hero).not.toHaveProperty('video');
    const withVideo = mapHero({ scenes: [{ _key: 's', headline: 'H' }], video: { src: 'https://cdn.sanity.io/files/p/d/v.mp4' } })!;
    expect(withVideo.video).toEqual({ src: 'https://cdn.sanity.io/files/p/d/v.mp4' });
  });

  it('mapBentoTile requires a title, defaults presets and resolves links', () => {
    expect(mapBentoTile({ _key: 't0', title: '' })).toBeNull();
    expect(mapBentoTile({ _key: 't1', title: 'Kerti', size: 'giant', motion: 'spin', art: 'silk', link: { kind: 'category', categorySlug: 'kerti' } })).toMatchObject({
      key: 't1',
      title: 'Kerti',
      size: 'square',
      motion: 'zoom',
      lighting: 'steel',
      art: 'silk',
      href: { pathname: '/categories/[slug]', params: { slug: 'kerti' } },
    });
  });

  it('mapBentoTile keeps the product photograph as its own layer and normalizes its placement', () => {
    expect(mapBentoTile({ _key: 'n', title: 'Án vöru', product: null })).not.toHaveProperty('product');
    // The projection yields null for an unapproved, hidden or archived product: no layer at all.
    expect(mapBentoTile({ _key: 'u', title: 'Óvirk', product: { image: null } })).not.toHaveProperty('product');
    const tile = mapBentoTile({
      _key: 'p',
      title: 'Sleipiefni',
      image: img('image-bg-1600x900-jpg'),
      product: { image: img(), frame: 'cutout', position: 'left', scale: 'huge' },
      animationIntensity: 'expressive',
    })!;
    expect(tile.image?.url).toContain('image-bg');
    expect(tile.product).toMatchObject({ frame: 'cutout', position: 'left', mobilePosition: 'left', scale: 'md' });
    expect(tile.product!.image.url).toContain('image-abc');
    expect(tile.intensity).toBe('expressive');
    expect(mapBentoTile({ _key: 'h', title: 'H', product: { image: img(), frame: 'x', position: 'center', mobilePosition: 'hidden' } })!.product).toMatchObject({
      frame: 'plate',
      position: 'center',
      mobilePosition: 'hidden',
    });
    expect(mapBentoTile({ _key: 'i', title: 'I' })).not.toHaveProperty('intensity');
  });

  it('mapHomeSection resolves layouts and keeps only usable bento sections', () => {
    expect(mapHomeSection({ _key: 'b0', type: 'bento', title: 'Tómt', tiles: [{ _key: 'x', title: '' }] })).toBeNull();
    const bento = mapHomeSection({ _key: 'b1', type: 'bento', title: 'Heimur', tiles: [{ _key: 't', title: 'Kerti', size: 'feature' }] })!;
    expect(bento.layout).toBe('bento');
    expect(bento.tiles!.map((t) => t.size)).toEqual(['feature']);
    const products = mapHomeSection({ _key: 'p', type: 'featuredProducts', title: 'Vörur', layout: 'split', lighting: 'dusk', art: 'nope' })!;
    expect(products.layout).toBe(SECTION_LAYOUTS.featuredProducts[0]);
    // Legacy V2 lighting is mapped to its Midnight Steel counterpart.
    expect(products.lighting).toBe('graphite');
    expect(products).not.toHaveProperty('art');
    expect(resolveSectionLayout('featuredCategories', 'rail')).toBe('rail');
  });
});
