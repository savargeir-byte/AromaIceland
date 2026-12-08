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
  InternalHref,
  LayerDepth,
  LayerSize,
  LightingPreset,
  MotionPreset,
  MotionSpeed,
  PageKey,
  SectionLayout,
  TileMotion,
} from '../../lib/content/types';

/** API version used by Studio-side validation queries. */
export const STUDIO_API_VERSION = '2025-10-01';

type Exhaustive<Union, Listed> = [Exclude<Union, Listed>] extends [never] ? true : false;

export const HOME_SECTION_TYPES = [
  { value: 'bento', title: 'Myndreitir (Bento)' },
  { value: 'featuredCategories', title: 'Valdir flokkar' },
  { value: 'featuredProducts', title: 'Valdar vörur' },
  { value: 'newArrivals', title: 'Nýjar vörur' },
  { value: 'announcements', title: 'Tilkynningar' },
  { value: 'customerService', title: 'Þjónusta' },
  { value: 'delivery', title: 'Afhending' },
  { value: 'about', title: 'Um okkur' },
  { value: 'faq', title: 'Algengar spurningar' },
  { value: 'contact', title: 'Hafa samband' },
] as const satisfies readonly { value: HomeSectionType; title: string }[];
const homeSectionsExhaustive: Exhaustive<HomeSectionType, (typeof HOME_SECTION_TYPES)[number]['value']> = true;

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

export const LIGHTING_PRESETS = [
  { value: 'amethyst', title: 'Ametyst – djúpfjólublátt' },
  { value: 'nebula', title: 'Stjörnuþoka – bleikfjólublátt' },
  { value: 'dusk', title: 'Ljósaskipti – hlýtt fjólublátt' },
  { value: 'midnight', title: 'Miðnætti – dökkt og dempað' },
] as const satisfies readonly { value: LightingPreset; title: string }[];
const lightingExhaustive: Exhaustive<LightingPreset, (typeof LIGHTING_PRESETS)[number]['value']> = true;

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
  announcements: ['spotlight', 'editorial'],
  customerService: ['editorial', 'centered'],
  delivery: ['spotlight', 'split'],
  about: ['split', 'editorial'],
  faq: ['split', 'editorial'],
  contact: ['centered', 'split'],
};

/** Section types that list products / categories / FAQs and therefore use "Max items". */
export const LIST_SECTION_TYPES: readonly HomeSectionType[] = ['featuredCategories', 'featuredProducts', 'newArrivals', 'faq'];
/** Section types that show free body text. */
export const BODY_SECTION_TYPES: readonly HomeSectionType[] = ['about', 'delivery', 'customerService'];
/** Section types that show a section image or generated artwork. */
export const IMAGE_SECTION_TYPES: readonly HomeSectionType[] = ['about', 'delivery', 'contact', 'customerService'];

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
  { value: 'out_of_stock', title: 'Uppselt' },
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
  lightingExhaustive,
  motionPresetExhaustive,
  motionSpeedExhaustive,
  tileSizeExhaustive,
  tileMotionExhaustive,
  sectionLayoutExhaustive,
] as const;

/** Singleton documents: fixed document id === schema type name. */
export const SINGLETONS = [
  { type: 'siteSettings', title: 'Stillingar' },
  { type: 'navigation', title: 'Valmynd' },
  { type: 'homePage', title: 'Forsíða' },
  { type: 'footer', title: 'Síðufótur' },
  { type: 'deliveryInfo', title: 'Afhending' },
  { type: 'contactInfo', title: 'Tengiliðaupplýsingar' },
] as const;
export type SingletonType = (typeof SINGLETONS)[number]['type'];
export const SINGLETON_TYPES: ReadonlySet<string> = new Set(SINGLETONS.map((s) => s.type));
