/**
 * Content model shared by every content provider (local demo content and Sanity).
 *
 * Providers always return content RESOLVED for one locale (plain strings), so UI
 * components never deal with localized objects. Localized source data uses the
 * `Localized<T>` shape below.
 */
import type { Locale } from '@/i18n/routing';

export type { Locale };

export type Localized<T = string> = { is: T; en: T };

export interface ImageAsset {
  /** Absolute URL (e.g. Sanity CDN). Absent for generated demonstration artwork. */
  url?: string;
  alt: string;
  width?: number;
  height?: number;
  /** Sanity hotspot (0–1) used for object-position when cropping. */
  hotspot?: { x: number; y: number };
  /** Low-quality placeholder (data URL), optional. */
  lqip?: string;
  /** Parameters for generated demonstration artwork when no real image exists. */
  art?: { seed: number; hue: number; motif: ArtMotif };
}

export type ArtMotif = 'vessel' | 'candle' | 'textile' | 'stone' | 'box' | 'bloom' | 'aurora';

export interface Cta {
  label: string;
  href: InternalHref;
  variant?: 'primary' | 'secondary';
}

/** Internal links are stored as route keys so they localize automatically. */
export type InternalHref =
  | { pathname: '/' | '/products' | '/offers' | '/search' | '/about' | '/contact' | '/faq' | '/delivery' | '/payment' | '/terms' | '/privacy' | '/cookies' | '/bag' | '/checkout' }
  | { pathname: '/products/[slug]'; params: { slug: string } }
  | { pathname: '/categories/[slug]'; params: { slug: string } };

export interface Seo {
  title?: string;
  description?: string;
  noIndex?: boolean;
  ogImage?: ImageAsset;
}

export interface ContactInfo {
  /** False until the owner has confirmed every value. Unverified values are never rendered. */
  verified: boolean;
  companyName?: string;
  registrationId?: string;
  email?: string;
  /** M10.11 business addresses (Cloudflare Email Routing aliases). */
  salesEmail?: string;
  ordersEmail?: string;
  supportEmail?: string;
  /** Sender of automated messages; shown as a do-not-reply address. */
  noreplyEmail?: string;
  phone?: string;
  /** Optional E.164 number for tel: links and structured data, e.g. "+3547772010". */
  phoneE164?: string;
  /** Optional WhatsApp number, digits only, e.g. "3547772010". */
  whatsappNumber?: string;
  /** Default true once a WhatsApp number is known. */
  whatsappEnabled?: boolean;
  addressLines?: string[];
  openingHours?: { label: string; value: string }[];
  social?: { network: 'instagram' | 'facebook' | 'tiktok'; url: string }[];
}

export interface SiteSettings {
  siteName: string;
  tagline: string;
  description: string;
  /** True while the site renders demonstration content. Controls the global demo notice. */
  isDemoContent: boolean;
  contact: ContactInfo;
  seo: Seo;
}

export interface NavItem {
  label: string;
  href: InternalHref;
  children?: NavItem[];
  /** The children are the live category tree (filled in from the categories, not stored on the item). */
  categoryMenu?: boolean;
}

export interface FooterColumn {
  title: string;
  links: NavItem[];
}

export interface Navigation {
  main: NavItem[];
  footer: FooterColumn[];
  footerNote: string;
}

/* ------------------------------------------------------------------
   V2 – cinematic hero, bento tiles and visual presets.
   Every visual option is a CLOSED list of presets (validated in Sanity and
   here): the CMS can never inject CSS, scripts or arbitrary class names.
   ------------------------------------------------------------------ */

/** Generated, neutral artwork used when no approved photograph is chosen. */
export type HeroArt = 'flacon' | 'orb' | 'silk' | 'petals' | 'smoke' | 'halo' | 'prism';

/** Predefined positions for floating hero layers (desktop; mobile uses its own composition). */
export type HeroLayerSlot = 'top-left' | 'top-right' | 'center-right' | 'bottom-left' | 'bottom-right' | 'far-right';

export type LayerDepth = 'back' | 'mid' | 'front';
export type LayerSize = 'sm' | 'md' | 'lg';

/** Purple lighting presets for the hero and sections. */
/**
 * Midnight Steel lighting moods (V3). Legacy V2 values (amethyst, nebula, dusk)
 * are mapped by normalizeLighting() in src/lib/content/presets.ts.
 */
export type LightingPreset = 'steel' | 'midnight' | 'graphite' | 'cobalt';

export type MotionPreset = 'float' | 'drift' | 'calm';
export type MotionSpeed = 'slow' | 'normal' | 'lively';

export interface HeroLayer {
  key: string;
  /** Approved photograph (Sanity image). When absent, `art` is rendered. */
  image?: ImageAsset;
  art?: HeroArt;
  slot: HeroLayerSlot;
  depth: LayerDepth;
  size: LayerSize;
  /** Hide this layer on phones (the mobile composition shows at most two layers). */
  hideOnMobile?: boolean;
}

/** One hero composition. Several scenes crossfade; the first is the static fallback. */
export interface HeroScene {
  key: string;
  eyebrow?: string;
  headline: string;
  description: string;
  primaryCta?: Cta;
  secondaryCta?: Cta;
  /** Full-bleed background photograph (desktop) and optional portrait crop for phones. */
  image?: ImageAsset;
  mobileImage?: ImageAsset;
  layers: HeroLayer[];
  lighting: LightingPreset;
}

export interface HeroMotion {
  /** Master switch. Off ⇒ static first scene, no floating, no crossfade. */
  enabled: boolean;
  preset: MotionPreset;
  speed: MotionSpeed;
  /** Seconds each scene stays before crossfading (only when there are 2+ scenes). */
  sceneDuration: number;
  /** Scenes advance on their own. Off ⇒ ambient motion keeps running; visitors switch scenes with the dots. */
  autoRotate: boolean;
  /** Length of the crossfade between scenes, in seconds. */
  transitionSeconds: number;
}

export interface HeroVideo {
  /** MP4/WebM URL (Sanity file CDN). Never autoplays for reduced-motion users. */
  src: string;
  poster?: ImageAsset;
}

export interface Hero {
  /** Ordered; at least one. Scene 0 carries the page's <h1>. */
  scenes: HeroScene[];
  motion: HeroMotion;
  video?: HeroVideo;
  /** Owner-chosen look (WOW polish). Missing ⇒ the default look (normalizeHeroVisual). */
  visual?: HeroVisual;
}

/*
 * Home visuals (hero + home sections). Closed lists with Icelandic Studio
 * labels live in src/lib/content/presets.ts; anything unknown falls back to
 * the first value, which is the look the site had before these fields existed.
 */
/** Section composition: signature (default per type), editorial, immersive or minimal. */
export type VisualPreset = 'signature' | 'editorial' | 'immersive' | 'minimal';
/** Hero composition: the layered deck (default), a full-screen photograph, or a still minimal hero. */
export type HeroVisualPreset = 'deck' | 'immersive' | 'minimal';
/** How much ambient motion runs. `prefers-reduced-motion` always overrides it to still. */
export type AnimationIntensity = 'off' | 'subtle' | 'standard' | 'expressive';
/** Light/texture drawn behind a section; `auto` follows the section type, `photo` uses the section image. */
export type BackgroundTreatment = 'auto' | 'steel' | 'aurora' | 'shafts' | 'grain' | 'photo' | 'none';
/** Light drawn over the hero photograph; `auto` = aurora, mist and light shafts. */
export type HeroBackground = 'auto' | 'aurora' | 'shafts' | 'steel' | 'none';

export interface SectionVisual {
  preset: VisualPreset;
  intensity: AnimationIntensity;
  background: BackgroundTreatment;
}

export interface HeroVisual {
  preset: HeroVisualPreset;
  intensity: AnimationIntensity;
  background: HeroBackground;
}

export type BentoTileSize = 'feature' | 'wide' | 'tall' | 'square';
export type TileMotion = 'drift' | 'zoom' | 'still';

/** How dark the legibility overlay over a tile image is. */
export type OverlayStrength = 'soft' | 'medium' | 'strong';
/** Where the tile's HTML text sits over the image. */
export type TextPlacement = 'bottom-left' | 'bottom-center' | 'top-left' | 'center';
/** Aspect override; 'auto' follows the tile size in the grid. */
export type TileAspect = 'auto' | 'landscape' | 'portrait' | 'square';

/** Where a tile's product layer stands; phones can also hide it. */
export type ProductPosition = 'right' | 'left' | 'center';
export type ProductScale = 'sm' | 'md' | 'lg';
/** `plate`: a studio photograph with its own backdrop, shown as a lit print. `cutout`: a transparent PNG/WebP standing free. */
export type ProductFrame = 'plate' | 'cutout';

/**
 * A genuine catalog photograph on its own layer above the tile background, on a
 * dark basalt platform with a water reflection. Never merged into the background.
 */
export interface BentoProduct {
  image: ImageAsset;
  frame: ProductFrame;
  position: ProductPosition;
  mobilePosition: ProductPosition | 'hidden';
  scale: ProductScale;
}

/**
 * A bento tile. Text is always real HTML over the image, never baked into it.
 * Hidden tiles are filtered out by the providers, so components never see them.
 */
export interface BentoTile {
  key: string;
  eyebrow?: string;
  title: string;
  description?: string;
  /** Background photograph/artwork (desktop; also phones unless mobileImage is set). */
  image?: ImageAsset;
  /** Optional portrait crop for phones. */
  mobileImage?: ImageAsset;
  /** Optional foreground element (transparent PNG/WebP) floating above the background. */
  foreground?: ImageAsset;
  /** Optional product layer (catalog photograph of an approved product). */
  product?: BentoProduct;
  /** How much the tile moves; missing ⇒ standard. Reduced motion always wins. */
  intensity?: AnimationIntensity;
  /** Generated vector motif, used only when there is no image. */
  art?: HeroArt;
  href?: InternalHref;
  size: BentoTileSize;
  motion: TileMotion;
  lighting: LightingPreset;
  overlay: OverlayStrength;
  textPlacement: TextPlacement;
  aspect: TileAspect;
}

export type HomeSectionType =
  | 'featuredCategories'
  | 'featuredProducts'
  | 'newArrivals'
  /** Products with a verified offer price (salePrice below price). */
  | 'offers'
  | 'announcements'
  | 'customerService'
  | 'delivery'
  | 'about'
  | 'faq'
  | 'contact'
  | 'bento'
  | 'imageBand';

/**
 * Layout presets. Each section type supports a subset (see SECTION_LAYOUTS in
 * src/sanity/schemaTypes/constants.ts); an unsupported value falls back to the
 * type's default.
 */
export type SectionLayout = 'editorial' | 'bento' | 'spotlight' | 'rail' | 'split' | 'centered';

export interface HomeSection {
  key: string;
  type: HomeSectionType;
  visible: boolean;
  eyebrow?: string;
  title: string;
  intro?: string;
  /** Free text body for about / delivery / customer service sections. */
  body?: string[];
  cta?: Cta;
  /** Max items for product / category / faq lists. */
  limit?: number;
  /**
   * Product sections: products the owner picked in Studio, in order (by slug). Only
   * products that are published on the website (approved, visible) are shown; empty
   * means the section's automatic rule (featured / new / on sale).
   */
  productSlugs?: string[];
  layout?: SectionLayout;
  lighting?: LightingPreset;
  /** Section imagery (about / delivery / contact / imageBand). Generated art when absent. */
  image?: ImageAsset;
  /** Optional portrait crop for phones. */
  mobileImage?: ImageAsset;
  art?: HeroArt;
  /** Tiles for `bento` sections. */
  tiles?: BentoTile[];
  /** Owner-chosen look (WOW polish). Missing ⇒ the default look (normalizeSectionVisual). */
  visual?: SectionVisual;
}

export interface HomePage {
  hero: Hero;
  /** Ordered; hidden sections are filtered out by the renderer. */
  sections: HomeSection[];
  seo: Seo;
}

export type Availability = 'in_stock' | 'low_stock' | 'out_of_stock' | 'preorder';

export interface Category {
  id: string;
  slug: string;
  title: string;
  description: string;
  image: ImageAsset;
  /** Editorial photograph for the category page header (V3). */
  heroImage?: ImageAsset;
  heroMobileImage?: ImageAsset;
  featured: boolean;
  order: number;
  /** Slug of the parent category; undefined for a top-level category. */
  parentSlug?: string;
  /**
   * False hides the category from menus and filters (the page itself still resolves).
   * Categories switched off entirely in the CMS (`visible: false`) never reach the site at all.
   */
  showInMenu?: boolean;
  seo: Seo;
}

export interface Product {
  id: string;
  slug: string;
  title: string;
  shortDescription: string;
  description: string[];
  /** Whole ISK. */
  price: number;
  /**
   * Whole ISK. After the catalog rules (withCategoryTree → publicProduct) run,
   * it is present ONLY while the sale is active (see src/lib/content/pricing.ts).
   */
  salePrice?: number;
  /** Raw sale switch and window from the CMS (undefined = on). Resolved into `salePrice` by the catalog rules. */
  onSale?: boolean;
  /** ISO datetimes; the sale is active from `saleStart` (inclusive) until `saleEnd` (exclusive). */
  saleStart?: string;
  saleEnd?: string;
  availability: Availability;
  /** Visible categories only (hidden or archived categories are removed by the catalog rules). */
  categorySlugs: string[];
  /** Main category (breadcrumbs); always one of `categorySlugs` when set. Falls back to the first category. */
  primaryCategorySlug?: string;
  images: ImageAsset[];
  details?: { label: string; value: string }[];
  featured: boolean;
  isNew: boolean;
  /** ISO date. */
  publishedAt: string;
  /** Demonstration record – never real stock. */
  isDemo: boolean;
  /** Draft preview only: not approved by the owner yet, so never on the public site. */
  previewUnapproved?: boolean;
  /** Product identifiers from the CMS (never invented; validated again before structured data). */
  sku?: string;
  gtin?: string;
  mpn?: string;
  brand?: string;
  /**
   * Google merchant listing eligibility set by the owner in the CMS: 'eligible', 'adult' (eligible,
   * marked hasAdultConsideration), 'excluded', or 'review' (default: not reviewed, no markup).
   */
  merchantListing?: MerchantListing;
  seo: Seo;
}

export type MerchantListing = 'review' | 'eligible' | 'adult' | 'excluded';

/** Public merchant policy for structured data (CMS settings `merchantPolicy`); only complete parts. */
export interface MerchantPolicy {
  returns?: {
    country: 'IS';
    category: 'finite' | 'not_permitted' | 'unlimited';
    days?: number;
    method?: 'mail' | 'store' | 'kiosk';
    fees?: 'free' | 'customer';
  };
  shipping?: { country: 'IS'; rateIsk: number; handlingDays: [number, number]; transitDays: [number, number] };
}

export type PortableBlock =
  | { type: 'heading'; level: 2 | 3; text: string }
  | { type: 'paragraph'; text: string }
  | { type: 'list'; items: string[] }
  | { type: 'notice'; tone: 'info' | 'warning'; text: string };

export type PageKey =
  | 'about'
  | 'contact'
  | 'faq'
  | 'delivery'
  | 'payment'
  | 'terms'
  | 'privacy'
  | 'cookies';

/* ------------------------------------------------------------------
   V3 – page imagery. Every general page can carry a hero photograph and an
   ordered list of visual sections. Hidden sections are filtered out by the
   providers. All options are closed presets.
   ------------------------------------------------------------------ */

export interface PageHero {
  image: ImageAsset;
  /** Optional portrait crop for phones. */
  mobileImage?: ImageAsset;
}

/** Icon presets for info cards (rendered from lucide, never uploaded). */
export type InfoCardIcon = 'clock' | 'moon' | 'store' | 'locker' | 'truck' | 'shield' | 'package' | 'mail' | 'chat' | 'map';

export interface InfoCard {
  key: string;
  icon: InfoCardIcon;
  title: string;
  text: string;
  /** Fee or time as written by the owner, e.g. "2.500 kr." Never computed. */
  highlight?: string;
  image?: ImageAsset;
}

/** Short looping animation (MP4) with a still poster. Reduced-motion users only see the poster. */
export interface AnimatedMedia {
  src: string;
  poster: ImageAsset;
  width?: number;
  height?: number;
}

export type PageSectionType = 'imageFeature' | 'infoCards' | 'imageBand' | 'animatedMedia' | 'gallery';

export interface PageSection {
  key: string;
  type: PageSectionType;
  eyebrow?: string;
  title?: string;
  /** Paragraphs. */
  body?: string[];
  image?: ImageAsset;
  mobileImage?: ImageAsset;
  /** imageFeature / animatedMedia: which side the media sits on (desktop). */
  mediaSide?: 'left' | 'right';
  cta?: Cta;
  /** infoCards: the cards, in order. */
  cards?: InfoCard[];
  /** infoCards: a note under the cards (e.g. "fees awaiting owner confirmation"). */
  note?: string;
  /** infoCards: decorative animated route illustration. */
  decoration?: 'none' | 'route';
  /** animatedMedia: the animation. */
  media?: AnimatedMedia;
  /** gallery: images in order. */
  images?: ImageAsset[];
}

export interface Page {
  key: PageKey;
  title: string;
  intro: string;
  body: PortableBlock[];
  hero?: PageHero;
  /** Visual sections rendered after the header, before the body. Hidden ones are filtered out. */
  sections: PageSection[];
  /** Legal and policy pages stay 'draft' until the owner approves them. */
  status: 'draft' | 'approved';
  isLegal: boolean;
  updatedAt: string;
  seo: Seo;
}

export interface FaqItem {
  id: string;
  question: string;
  answer: string;
  group: string;
  order: number;
}

export interface Announcement {
  id: string;
  title: string;
  body: string;
  cta?: Cta;
  /** ISO dates; announcement is active between them when set. */
  startsAt?: string;
  endsAt?: string;
}

export interface SearchDocument {
  kind: 'product' | 'category' | 'page';
  id: string;
  title: string;
  text: string;
  href: InternalHref;
  image?: ImageAsset;
  price?: number;
  salePrice?: number;
}

/** Contract implemented by every content source. */
export interface ContentProvider {
  readonly name: 'local' | 'sanity' | 'd1';
  getSiteSettings(locale: Locale): Promise<SiteSettings>;
  getNavigation(locale: Locale): Promise<Navigation>;
  getHomePage(locale: Locale): Promise<HomePage>;
  getCategories(locale: Locale): Promise<Category[]>;
  getCategory(locale: Locale, slug: string): Promise<Category | null>;
  getProducts(locale: Locale): Promise<Product[]>;
  getProduct(locale: Locale, slug: string): Promise<Product | null>;
  /**
   * Optional: slug and category slugs of every public product, in `getProducts` order, without their
   * content. Lets a product page find its related products without depending on every product's
   * content (targeted revalidation, D1 provider).
   */
  getProductIndex?(locale: Locale): Promise<ProductIndexEntry[]>;
  getPage(locale: Locale, key: PageKey): Promise<Page | null>;
  getFaqs(locale: Locale): Promise<FaqItem[]>;
  getAnnouncements(locale: Locale): Promise<Announcement[]>;
  /** Optional: the CMS merchant policy (returns, shipping) for product structured data; null when not configured. */
  getMerchantPolicy?(): Promise<MerchantPolicy | null>;
}

export interface ProductIndexEntry {
  slug: string;
  categorySlugs: string[];
}

/** What the site reads: a provider behind the catalog rules (withCategoryTree). */
export interface SiteContent extends ContentProvider {
  /** Up to `limit` other public products sharing a category with `product`, in catalog order. */
  getRelatedProducts(locale: Locale, product: Product, limit: number): Promise<Product[]>;
}
