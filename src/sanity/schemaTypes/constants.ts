/**
 * Option lists shared by the Sanity schema and the Sanity content provider.
 *
 * Every list is typed against the content model in `src/lib/content/types.ts`
 * with `satisfies` + an exhaustiveness check, so adding a value to a union in
 * types.ts without updating the CMS (or vice versa) fails `tsc`.
 *
 * Relative imports only: this folder is also loaded by the Sanity CLI, which
 * does not know about the `@/` path alias.
 */
import type {
  Availability,
  BentoTileSize,
  HeroArt,
  HeroLayerSlot,
  HomeSectionType,
  InfoCardIcon,
  InternalHref,
  LayerDepth,
  LayerSize,
  MotionPreset,
  MotionSpeed,
  PageKey,
  PageSectionType,
  SectionLayout,
  TileMotion,
} from '../../lib/content/types';
import {
  LIGHTING_PRESETS as LIGHTING_VALUES,
  OVERLAY_STRENGTHS as OVERLAY_VALUES,
  TEXT_PLACEMENTS as TEXT_PLACEMENT_VALUES,
  TILE_ASPECTS as TILE_ASPECT_VALUES,
} from '../../lib/content/presets';

/** API version used by Studio-side validation queries. */
export const STUDIO_API_VERSION = '2025-10-01';

type Exhaustive<Union, Listed> = [Exclude<Union, Listed>] extends [never] ? true : false;

export const HOME_SECTION_TYPES = [
  { value: 'bento', title: 'Myndreitir (Bento)' },
  { value: 'featuredCategories', title: 'Valdir flokkar' },
  { value: 'featuredProducts', title: 'Valdar vörur' },
  { value: 'newArrivals', title: 'Nýjar vörur' },
  { value: 'offers', title: 'Tilboð' },
  { value: 'announcements', title: 'Tilkynningar' },
  { value: 'customerService', title: 'Þjónusta' },
  { value: 'delivery', title: 'Afhending' },
  { value: 'about', title: 'Um okkur' },
  { value: 'faq', title: 'Algengar spurningar' },
  { value: 'contact', title: 'Hafa samband' },
  { value: 'imageBand', title: 'Breið mynd (borði)' },
] as const satisfies readonly { value: HomeSectionType; title: string }[];
const homeSectionsExhaustive: Exhaustive<HomeSectionType, (typeof HOME_SECTION_TYPES)[number]['value']> = true;

/**
 * Content-page sections (Síður → Myndir og hlutar). Each value is stored as
 * its own Sanity object type (`schemaType`) so Studio shows only the fields
 * that section uses.
 */
export const PAGE_SECTION_TYPES = [
  { value: 'imageFeature', schemaType: 'pageImageFeature', title: 'Mynd og texti' },
  { value: 'infoCards', schemaType: 'pageInfoCards', title: 'Upplýsingaspjöld' },
  { value: 'imageBand', schemaType: 'pageImageBand', title: 'Breið mynd (borði)' },
  { value: 'animatedMedia', schemaType: 'pageAnimatedMedia', title: 'Hreyfimynd' },
  { value: 'gallery', schemaType: 'pageGallery', title: 'Myndasafn' },
] as const satisfies readonly { value: PageSectionType; schemaType: string; title: string }[];
const pageSectionsExhaustive: Exhaustive<PageSectionType, (typeof PAGE_SECTION_TYPES)[number]['value']> = true;

export const INFO_CARD_ICONS = [
  { value: 'clock', title: 'Klukka' },
  { value: 'moon', title: 'Tungl (kvöld)' },
  { value: 'store', title: 'Verslun' },
  { value: 'locker', title: 'Póstbox' },
  { value: 'truck', title: 'Sendibíll' },
  { value: 'shield', title: 'Skjöldur' },
  { value: 'package', title: 'Pakki' },
  { value: 'mail', title: 'Póstur' },
  { value: 'chat', title: 'Spjall' },
  { value: 'map', title: 'Kort' },
] as const satisfies readonly { value: InfoCardIcon; title: string }[];
const infoCardIconsExhaustive: Exhaustive<InfoCardIcon, (typeof INFO_CARD_ICONS)[number]['value']> = true;

/* ------------------------------------------------------------------
   V2 visual presets – CLOSED lists. The CMS stores only these values;
   the provider maps anything else to the default (first entry).
   ------------------------------------------------------------------ */

export const HERO_ART_OPTIONS = [
  { value: 'flacon', title: 'Ilmglas' },
  { value: 'orb', title: 'Glerkúla' },
  { value: 'silk', title: 'Silkiborði' },
  { value: 'petals', title: 'Krónublöð' },
  { value: 'smoke', title: 'Reykur' },
  { value: 'halo', title: 'Ljósbaugur' },
  { value: 'prism', title: 'Prisma' },
] as const satisfies readonly { value: HeroArt; title: string }[];
const heroArtExhaustive: Exhaustive<HeroArt, (typeof HERO_ART_OPTIONS)[number]['value']> = true;

export const HERO_LAYER_SLOTS = [
  { value: 'center-right', title: 'Miðja hægra megin' },
  { value: 'far-right', title: 'Lengst til hægri' },
  { value: 'top-right', title: 'Efst til hægri' },
  { value: 'bottom-right', title: 'Neðst til hægri' },
  { value: 'top-left', title: 'Efst til vinstri' },
  { value: 'bottom-left', title: 'Neðst til vinstri' },
] as const satisfies readonly { value: HeroLayerSlot; title: string }[];
const heroSlotExhaustive: Exhaustive<HeroLayerSlot, (typeof HERO_LAYER_SLOTS)[number]['value']> = true;

export const LAYER_DEPTHS = [
  { value: 'mid', title: 'Miðja' },
  { value: 'back', title: 'Aftast (hreyfist hægast)' },
  { value: 'front', title: 'Fremst (hreyfist mest)' },
] as const satisfies readonly { value: LayerDepth; title: string }[];
const layerDepthExhaustive: Exhaustive<LayerDepth, (typeof LAYER_DEPTHS)[number]['value']> = true;

export const LAYER_SIZES = [
  { value: 'md', title: 'Miðlungs' },
  { value: 'sm', title: 'Lítið' },
  { value: 'lg', title: 'Stórt' },
] as const satisfies readonly { value: LayerSize; title: string }[];
const layerSizeExhaustive: Exhaustive<LayerSize, (typeof LAYER_SIZES)[number]['value']> = true;

/** Closed option list built from a value list in src/lib/content/presets.ts; `Record` keeps it exhaustive. */
function optionList<T extends string>(values: readonly T[], titles: Record<T, string>): readonly { value: T; title: string }[] {
  return values.map((value) => ({ value, title: titles[value] }));
}

/**
 * Midnight Steel lighting moods (V3). The order is the order in the Studio; the
 * FIRST entry is the default. Legacy V2 values (amethyst, nebula, dusk) are
 * mapped by normalizeLighting() in presets.ts.
 */
export const LIGHTING_PRESETS = optionList(LIGHTING_VALUES, {
  steel: 'Stál – kalt, stálblátt ljós',
  midnight: 'Miðnætti – djúpblátt og dempað',
  graphite: 'Grafít – hlutlaust, dökkgrátt',
  cobalt: 'Kóbalt – skærblár ljómi',
});

/** How dark the overlay over a tile image is (keeps the text readable). */
export const OVERLAY_OPTIONS = optionList(OVERLAY_VALUES, {
  soft: 'Létt',
  medium: 'Miðlungs',
  strong: 'Sterk',
});

/** Where the tile text sits on the image. */
export const TEXT_PLACEMENT_OPTIONS = optionList(TEXT_PLACEMENT_VALUES, {
  'bottom-left': 'Neðst til vinstri',
  'bottom-center': 'Neðst fyrir miðju',
  'top-left': 'Efst til vinstri',
  center: 'Í miðju',
});

/** Shape of the tile. "Sjálfvirkt" follows the tile size in the grid. */
export const TILE_ASPECT_OPTIONS = optionList(TILE_ASPECT_VALUES, {
  auto: 'Sjálfvirkt (eftir stærð reits)',
  landscape: 'Liggjandi',
  portrait: 'Standandi',
  square: 'Ferningur',
});

export const MOTION_PRESETS = [
  { value: 'float', title: 'Svífa – myndir svífa mjúklega' },
  { value: 'drift', title: 'Reka – hæg hliðarhreyfing' },
  { value: 'calm', title: 'Rólegt – nánast kyrrt' },
] as const satisfies readonly { value: MotionPreset; title: string }[];
const motionPresetExhaustive: Exhaustive<MotionPreset, (typeof MOTION_PRESETS)[number]['value']> = true;

export const MOTION_SPEEDS = [
  { value: 'normal', title: 'Venjulegur' },
  { value: 'slow', title: 'Hægur' },
  { value: 'lively', title: 'Líflegur' },
] as const satisfies readonly { value: MotionSpeed; title: string }[];
const motionSpeedExhaustive: Exhaustive<MotionSpeed, (typeof MOTION_SPEEDS)[number]['value']> = true;

export const BENTO_TILE_SIZES = [
  { value: 'square', title: 'Ferningur (1 × 1)' },
  { value: 'wide', title: 'Breiður (2 × 1)' },
  { value: 'tall', title: 'Hár (1 × 2)' },
  { value: 'feature', title: 'Aðalreitur (2 × 2)' },
] as const satisfies readonly { value: BentoTileSize; title: string }[];
const tileSizeExhaustive: Exhaustive<BentoTileSize, (typeof BENTO_TILE_SIZES)[number]['value']> = true;

export const TILE_MOTIONS = [
  { value: 'zoom', title: 'Aðdráttur við músarbendil' },
  { value: 'drift', title: 'Hæg hreyfing' },
  { value: 'still', title: 'Kyrrt' },
] as const satisfies readonly { value: TileMotion; title: string }[];
const tileMotionExhaustive: Exhaustive<TileMotion, (typeof TILE_MOTIONS)[number]['value']> = true;

export const SECTION_LAYOUT_OPTIONS = [
  { value: 'editorial', title: 'Ritstjórnarlegt' },
  { value: 'bento', title: 'Myndreitir (Bento)' },
  { value: 'spotlight', title: 'Kastljós' },
  { value: 'rail', title: 'Lárétt röð' },
  { value: 'split', title: 'Mynd og texti hlið við hlið' },
  { value: 'centered', title: 'Miðjað' },
] as const satisfies readonly { value: SectionLayout; title: string }[];
const sectionLayoutExhaustive: Exhaustive<SectionLayout, (typeof SECTION_LAYOUT_OPTIONS)[number]['value']> = true;

/** Layouts each section type supports. The FIRST entry is the default. */
export const SECTION_LAYOUTS: Record<HomeSectionType, readonly SectionLayout[]> = {
  bento: ['bento'],
  featuredCategories: ['bento', 'rail', 'editorial'],
  featuredProducts: ['rail', 'editorial', 'spotlight'],
  newArrivals: ['rail', 'editorial', 'spotlight'],
  offers: ['rail', 'editorial', 'spotlight'],
  announcements: ['spotlight', 'editorial'],
  customerService: ['editorial', 'centered'],
  delivery: ['spotlight', 'split'],
  about: ['split', 'editorial'],
  faq: ['split', 'editorial'],
  contact: ['centered', 'split'],
  imageBand: ['centered'],
};

/** Section types that list products / categories / FAQs and therefore use "Max items". */
export const LIST_SECTION_TYPES: readonly HomeSectionType[] = ['featuredCategories', 'featuredProducts', 'newArrivals', 'offers', 'faq'];
/** Section types that list products: the owner can pick the products shown. */
export const PRODUCT_SECTION_TYPES: readonly HomeSectionType[] = ['featuredProducts', 'newArrivals', 'offers'];
/** Section types that show free body text. */
export const BODY_SECTION_TYPES: readonly HomeSectionType[] = ['about', 'delivery', 'customerService'];
/** Section types that show a section image or generated artwork. */
export const IMAGE_SECTION_TYPES: readonly HomeSectionType[] = ['about', 'delivery', 'contact', 'customerService', 'imageBand'];

/** Default for a section's layout when the stored value is missing or not supported by its type. */
export function resolveSectionLayout(type: HomeSectionType, value: unknown): SectionLayout {
  const allowed = SECTION_LAYOUTS[type];
  return allowed.includes(value as SectionLayout) ? (value as SectionLayout) : allowed[0]!;
}

export const PAGE_KEYS = [
  { value: 'about', title: 'Um okkur' },
  { value: 'contact', title: 'Hafa samband' },
  { value: 'faq', title: 'Algengar spurningar' },
  { value: 'delivery', title: 'Afhending' },
  { value: 'payment', title: 'Greiðslur' },
  { value: 'terms', title: 'Skilmálar' },
  { value: 'privacy', title: 'Persónuvernd' },
  { value: 'cookies', title: 'Vafrakökur' },
] as const satisfies readonly { value: PageKey; title: string }[];
const pageKeysExhaustive: Exhaustive<PageKey, (typeof PAGE_KEYS)[number]['value']> = true;

/** Page keys that are legal / policy texts and must be approved by the owner. */
export const LEGAL_PAGE_KEYS: readonly PageKey[] = ['terms', 'privacy', 'cookies'];

export const AVAILABILITY_OPTIONS = [
  { value: 'in_stock', title: 'Til á lager' },
  { value: 'low_stock', title: 'Fá eintök eftir' },
  { value: 'out_of_stock', title: 'Uppseld' },
  { value: 'preorder', title: 'Forpöntun' },
] as const satisfies readonly { value: Availability; title: string }[];
const availabilityExhaustive: Exhaustive<Availability, (typeof AVAILABILITY_OPTIONS)[number]['value']> = true;

export const APPROVAL_STATUSES = [
  { value: 'pending', title: 'Bíður samþykkis' },
  { value: 'approved', title: 'Samþykkt' },
  { value: 'rejected', title: 'Hafnað' },
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number]['value'];

/** Pathnames of InternalHref that take no params. */
export type StaticPathname = Exclude<InternalHref, { params: unknown }>['pathname'];

export const STATIC_ROUTES = [
  { value: '/', title: 'Forsíða' },
  { value: '/products', title: 'Allar vörur' },
  { value: '/offers', title: 'Tilboð (allar vörur á virku tilboði)' },
  { value: '/search', title: 'Leit' },
  { value: '/about', title: 'Um okkur' },
  { value: '/contact', title: 'Hafa samband' },
  { value: '/faq', title: 'Algengar spurningar' },
  { value: '/delivery', title: 'Afhending' },
  { value: '/payment', title: 'Greiðslur' },
  { value: '/terms', title: 'Skilmálar' },
  { value: '/privacy', title: 'Persónuvernd' },
  { value: '/cookies', title: 'Vafrakökur' },
  { value: '/bag', title: 'Innkaupapoki' },
  { value: '/checkout', title: 'Pöntun' },
] as const satisfies readonly { value: StaticPathname; title: string }[];
const staticRoutesExhaustive: Exhaustive<StaticPathname, (typeof STATIC_ROUTES)[number]['value']> = true;

export const STATIC_ROUTE_VALUES: readonly StaticPathname[] = STATIC_ROUTES.map((r) => r.value);

export const SOCIAL_NETWORKS = [
  { value: 'instagram', title: 'Instagram' },
  { value: 'facebook', title: 'Facebook' },
  { value: 'tiktok', title: 'TikTok' },
] as const;

/** Compile-time exhaustiveness checks (kept referenced so linters do not flag them). */
export const __exhaustive = [
  homeSectionsExhaustive,
  pageKeysExhaustive,
  availabilityExhaustive,
  staticRoutesExhaustive,
  heroArtExhaustive,
  heroSlotExhaustive,
  layerDepthExhaustive,
  layerSizeExhaustive,
  motionPresetExhaustive,
  motionSpeedExhaustive,
  tileSizeExhaustive,
  tileMotionExhaustive,
  sectionLayoutExhaustive,
  pageSectionsExhaustive,
  infoCardIconsExhaustive,
] as const;

/** Singleton documents: fixed document id === schema type name. */
export const SINGLETONS = [
  { type: 'siteSettings', title: 'Stillingar' },
  { type: 'navigation', title: 'Valmynd' },
  { type: 'homePage', title: 'Forsíða' },
  { type: 'footer', title: 'Síðufótur' },
  { type: 'contactInfo', title: 'Tengiliðaupplýsingar' },
] as const;
export type SingletonType = (typeof SINGLETONS)[number]['type'];
export const SINGLETON_TYPES: ReadonlySet<string> = new Set(SINGLETONS.map((s) => s.type));
