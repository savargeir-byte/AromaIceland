/**
 * MIGRATED SITE CONTENT – from the owner's public Wix site (aromaiceland.com),
 * collected 2026-12-07 with the owner's authorization. Source: `src` comments
 * and `content-import/inventory/source-register.json`.
 *
 * Rules followed here:
 *  - English text is the ORIGINAL wording, typos included (flagged for the owner,
 *    not corrected).
 *  - The Wix site has NO Icelandic translation (its /is pages show the English
 *    text). Every Icelandic string below that translates source copy is a
 *    DRAFT translation awaiting owner review (translation-map status `draft`).
 *  - Copy that promotes regulated or legally uncertain products (poppers,
 *    prescription medicines) is NOT used on active pages; pages that contain
 *    it stay `draft` (noindex, draft notice) until owner and legal approval.
 *  - Conflicting source facts (phone number, payment methods) are NOT shown;
 *    they are owner review items in BLOCKERS.md.
 */
import type {
  BentoTileSize,
  Cta,
  HeroArt,
  HeroLayerSlot,
  HeroMotion,
  HeroVisual,
  ProductPosition,
  ProductScale,
  AnimationIntensity,
  HomeSectionType,
  InfoCardIcon,
  PageSectionType,
  LayerDepth,
  LayerSize,
  LightingPreset,
  Localized,
  OverlayStrength,
  PageKey,
  PortableBlock,
  SectionLayout,
  TextPlacement,
  TileAspect,
  TileMotion,
} from '@/lib/content/types';

type LCta = { label: Localized; href: Cta['href']; variant?: Cta['variant'] };

const SOURCE = 'https://www.aromaiceland.com';
const COLLECTED = '2026-12-07';

export const siteSettings = {
  siteName: 'Aroma Iceland',
  // src: footer "Check Us Out" block, first sentence (the header tagline mentions poppers and is not used).
  tagline: { is: 'Velkomin til Aroma Iceland.', en: 'Welcome to Aroma Iceland.' },
  // src: footer "Check Us Out" block (full text).
  description: {
    is: 'Velkomin til Aroma Iceland. Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru. Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
    en: 'Welcome to Aroma Iceland. Our great selection of products will cover all of your needs, whatever and wherever they may be. Enjoy our exceptional shopping experience and contact our customer service with questions or comments.',
  },
  contact: {
    // Published by the owner on the current site (contact page + mailto link); the two agree.
    // Customer phone confirmed by the owner (M10.7, 2026-12-10): 777 2010 (the old tel: link
    // +354 624 5752 is retired). Mirrors the D1 contactInfo keys phone / phoneE164 / whatsappNumber.
    // Business addresses (M10.11, 2026-12-10): Cloudflare Email Routing aliases on aromaiceland.is that forward to
    // the owner's private mailbox, which is never published. Mirrors the D1 contactInfo keys (CMS migration 0008).
    verified: true as const,
    email: 'info@aromaiceland.is',
    salesEmail: 'sales@aromaiceland.is',
    ordersEmail: 'orders@aromaiceland.is',
    supportEmail: 'support@aromaiceland.is',
    noreplyEmail: 'noreply@aromaiceland.is',
    phone: '777 2010',
    phoneE164: '+3547772010',
    whatsappNumber: '3547772010',
    social: [
      { network: 'instagram' as const, url: 'https://www.instagram.com/aroma.iceland/' },
      { network: 'facebook' as const, url: 'https://www.facebook.com/aromaiceland' },
    ],
  },
  source: { url: SOURCE, collected: COLLECTED },
};

export const siteNavigation = {
  // src: Wix header menu (Home, Shop, All Poppers, Sextoys, Lubes, Sex Boosters, Offers, About Us, Contact Us).
  // Poppers and Sex Boosters are regulated/uncertain and are not linked. "Offers" links to the
  // automatic offers page (/is/tilbod), which lists exactly the products whose sale is active now.
  // The Categories submenu is built from the active catalog by the provider.
  main: [
    { label: { is: 'Vörur', en: 'Shop' }, href: { pathname: '/products' } },
    { label: { is: 'Flokkar', en: 'Categories' }, href: { pathname: '/products' } },
    { label: { is: 'Tilboð', en: 'Offers' }, href: { pathname: '/offers' } },
    { label: { is: 'Um okkur', en: 'About us' }, href: { pathname: '/about' } },
    { label: { is: 'Afhending', en: 'Delivery' }, href: { pathname: '/delivery' } },
    { label: { is: 'Hafa samband', en: 'Contact us' }, href: { pathname: '/contact' } },
  ],
  footer: [
    {
      title: { is: 'Verslun', en: 'Shop' },
      links: [
        { label: { is: 'Allar vörur', en: 'All products' }, href: { pathname: '/products' } },
        { label: { is: 'Leit', en: 'Search' }, href: { pathname: '/search' } },
        { label: { is: 'Innkaupapoki', en: 'Shopping bag' }, href: { pathname: '/bag' } },
      ],
    },
    {
      // src: footer "General Information" column (About Us, Delivery and Payment, Contact Us).
      title: { is: 'Almennar upplýsingar', en: 'General Information' },
      links: [
        { label: { is: 'Um okkur', en: 'About Us' }, href: { pathname: '/about' } },
        { label: { is: 'Afhending', en: 'Delivery' }, href: { pathname: '/delivery' } },
        { label: { is: 'Greiðslur', en: 'Payment' }, href: { pathname: '/payment' } },
        { label: { is: 'Hafa samband', en: 'Contact Us' }, href: { pathname: '/contact' } },
      ],
    },
    {
      title: { is: 'Upplýsingar', en: 'Information' },
      links: [
        { label: { is: 'Algengar spurningar', en: 'FAQ' }, href: { pathname: '/faq' } },
        { label: { is: 'Skilmálar', en: 'Terms' }, href: { pathname: '/terms' } },
        { label: { is: 'Persónuvernd', en: 'Privacy' }, href: { pathname: '/privacy' } },
        { label: { is: 'Vafrakökur', en: 'Cookies' }, href: { pathname: '/cookies' } },
      ],
    },
  ],
  footerNote: {
    is: 'Vefsíða í þróun. Engar pantanir eru mótteknar og engum greiðslum er safnað.',
    en: 'Website in development. No orders are accepted and no payments are collected.',
  },
} satisfies {
  main: { label: Localized; href: Cta['href'] }[];
  footer: { title: Localized; links: { label: Localized; href: Cta['href'] }[] }[];
  footerNote: Localized;
};

/**
 * Local image reference (root-relative, optimised by next/image like the catalog).
 * Editorial imagery in public/media/editorial/ is ORIGINAL generated artwork
 * (no catalog photographs, no people, nothing explicit); alt text and hotspots
 * come from public/media/editorial/manifest.json.
 */
export type LImage = { src: string; alt: Localized; width: number; height: number; hotspot?: { x: number; y: number } };

type LLayer = {
  key: string;
  art?: HeroArt;
  image?: LImage;
  slot: HeroLayerSlot;
  depth: LayerDepth;
  size: LayerSize;
  hideOnMobile?: boolean;
};

export type LocalHeroScene = {
  key: string;
  eyebrow?: Localized;
  headline: Localized;
  description: Localized;
  primaryCta?: LCta;
  secondaryCta?: LCta;
  image?: LImage;
  mobileImage?: LImage;
  layers: LLayer[];
  lighting: LightingPreset;
};

const ed = (name: string, width: number, height: number, alt: Localized, hotspot?: { x: number; y: number }): LImage => ({
  src: `/media/editorial/${name}.webp`,
  alt,
  width,
  height,
  ...(hotspot ? { hotspot } : {}),
});

/** Original editorial imagery (V3 Midnight Steel), rendered by scripts/imagery. Provenance: public/media/editorial/manifest.json. */
export const editorial = {
  heroSteel1: ed('hero-steel-1', 2400, 1350, { is: 'Stálblá kyrralífsmynd í dimmu ljósi', en: 'Steel-blue still life in low light' }),
  heroSteel1Mobile: ed('hero-steel-1-mobile', 1080, 1440, { is: 'Stálblá kyrralífsmynd í dimmu ljósi', en: 'Steel-blue still life in low light' }),
  heroSteel2: ed('hero-steel-2', 2400, 1350, { is: 'Dökkblá umgjörð með köldu ljósi', en: 'Dark blue setting with cold light' }),
  heroSteel2Mobile: ed('hero-steel-2-mobile', 1080, 1440, { is: 'Dökkblá umgjörð með köldu ljósi', en: 'Dark blue setting with cold light' }),
  tileToys: ed('tile-toys', 1600, 1000, { is: 'Abstrakt form úr burstuðu stáli', en: 'Abstract brushed-steel forms' }),
  tileToysMobile: ed('tile-toys-mobile', 900, 1125, { is: 'Abstrakt form úr burstuðu stáli', en: 'Abstract brushed-steel forms' }),
  tileLubes: ed('tile-lubes', 1000, 1400, { is: 'Glerflaska í bláu ljósi', en: 'Glass bottle in blue light' }),
  tileLubesMobile: ed('tile-lubes-mobile', 900, 1125, { is: 'Glerflaska í bláu ljósi', en: 'Glass bottle in blue light' }),
  tileAll: ed('tile-all', 1200, 1200, { is: 'Kyrralíf í stálbláum tónum', en: 'Still life in steel-blue tones' }),
  tileDelivery: ed('tile-delivery', 1800, 900, { is: 'Látlaus dökkur pakki', en: 'Discreet dark parcel' }),
  tileDeliveryMobile: ed('tile-delivery-mobile', 900, 1125, { is: 'Látlaus dökkur pakki', en: 'Discreet dark parcel' }),
  tileFaq: ed('tile-faq', 1200, 1200, { is: 'Mjúkt blátt ljós á dökkum fleti', en: 'Soft blue light on a dark surface' }),
  tileAbout: ed('tile-about', 1600, 1000, { is: 'Kyrrlátt rými í miðnæturbláu', en: 'Quiet space in midnight blue' }),
  tileAboutMobile: ed('tile-about-mobile', 900, 1125, { is: 'Kyrrlátt rými í miðnæturbláu', en: 'Quiet space in midnight blue' }),
  fgSteelOrb: ed('fg-steel-orb', 800, 800, { is: 'Kúla úr burstuðu stáli', en: 'Brushed-steel sphere' }),
  fgGlassFlacon: ed('fg-glass-flacon', 600, 900, { is: 'Glerflaska', en: 'Glass flacon' }),
} satisfies Record<string, LImage>;

/** Bento artwork: `width`/`height` are the original's; the served file is its 2× Lanczos derivative (scripts/imagery/bento.ts). */
const bt = (name: string, width: number, height: number, alt: Localized, hotspot: { x: number; y: number }): LImage => ({
  src: `/media/bento/${name}-2x.webp`,
  alt,
  width: width * 2,
  height: height * 2,
  hotspot,
});

/**
 * Owner-approved bento tile images (2026-12-09, from PIC/): illustrative category and
 * information scenes, not photographs of individual catalog products. Files are the
 * owner's originals, copied byte for byte; the hotspot keeps faces and products in frame.
 */
export const bentoImages = {
  sexToys: bt('01-sex-toys', 756, 362, { is: 'Myndskreyting: brosandi maður í leðuról við úrval kynlífstækja á hraunhellu fyrir framan fjöll', en: 'Illustration: a smiling man in a leather harness beside a selection of sex toys on lava rock below mountains' }, { x: 0.5, y: 0.4 }),
  lubes: bt('02-lubes', 756, 362, { is: 'Myndskreyting: sleipiefnaflöskur á hraunsteini við heita laug þar sem maður slakar á', en: 'Illustration: lubricant bottles on lava rock by a hot spring where a man relaxes' }, { x: 0.55, y: 0.35 }),
  offers: bt('03-offers', 495, 224, { is: 'Myndskreyting: gjafaöskjur með fjólubláum borða og svartur gjafapoki í sólsetri', en: 'Illustration: gift boxes with purple ribbons and a black gift bag at sunset' }, { x: 0.5, y: 0.55 }),
  allProducts: bt('04-all-products', 488, 224, { is: 'Myndskreyting: maður í víkingaklæðum fyrir aftan fjölbreytt úrval vara og sleipiefna', en: 'Illustration: a man in viking dress behind a wide range of products and lubricants' }, { x: 0.5, y: 0.45 }),
  faq: bt('05-faq', 494, 224, { is: 'Myndskreyting: brosandi maður með spjaldtölvu við arineld og fjallaútsýni', en: 'Illustration: a smiling man with a tablet by a fireplace with a mountain view' }, { x: 0.42, y: 0.4 }),
  delivery: bt('06-delivery', 756, 306, { is: 'Myndskreyting: brosandi sendill með pakka við sendibíl, fjöll og foss í baksýn', en: 'Illustration: a smiling courier holding a parcel by a van, mountains and a waterfall behind' }, { x: 0.55, y: 0.4 }),
  about: bt('07-about', 756, 306, { is: 'Myndskreyting: tveir brosandi menn á skrifstofu með fjallaútsýni', en: 'Illustration: two smiling men in an office with a mountain view' }, { x: 0.55, y: 0.35 }),
} satisfies Record<string, LImage>;

const SUNSET = { is: 'Vinir slaka á í heitri laug við hraun og foss í sólsetri', en: 'Friends relaxing in a hot spring by lava rock and a waterfall at sunset' };
const DAYLIGHT = { is: 'Vinir í blárri heitri laug undir snævi þöktum fjöllum og fossi', en: 'Friends in a blue hot spring below snowy mountains and a waterfall' };
const AURORA = { is: 'Vinir í heitri laug undir norðurljósum með ljóskerjum á hrauninu', en: 'Friends in a hot spring under the northern lights, lanterns on the lava' };

/**
 * Owner-approved premium photographs (2026-12-09, commit 2e176fc). Desktop files
 * are the owner's originals; the 3:4 phone crops come from scripts/imagery/hero.ts
 * (public/media/editorial/hero-manifest.json). Natural colour, nothing baked in.
 */
export const premium = {
  sunset: ed('hero-04-sunset', 1648, 927, SUNSET, { x: 0.62, y: 0.45 }),
  sunsetMobile: ed('hero-04-sunset-mobile', 695, 927, SUNSET, { x: 0.5, y: 0.3 }),
  daylight: ed('hero-05-daylight', 1648, 927, DAYLIGHT, { x: 0.7, y: 0.45 }),
  daylightMobile: ed('hero-05-daylight-mobile', 695, 927, DAYLIGHT, { x: 0.5, y: 0.3 }),
  aurora: ed('hero-06-aurora', 1648, 927, AURORA, { x: 0.62, y: 0.45 }),
  auroraMobile: ed('hero-06-aurora-mobile', 695, 927, AURORA, { x: 0.5, y: 0.3 }),
  lodge: ed('lifestyle-lodge', 1648, 927, { is: 'Tveir vinir með kaffi við arineld í fjallaskála með útsýni til fjalla og foss', en: 'Two friends with coffee by the fire in a mountain lodge overlooking a waterfall' }, { x: 0.6, y: 0.4 }),
} satisfies Record<string, LImage>;

const og = (name: string, width: number, height: number, alt: Localized, hotspot?: { x: number; y: number }): LImage => ({
  src: `/media/original/${name}.webp`,
  alt,
  width,
  height,
  ...(hotspot ? { hotspot } : {}),
});

/**
 * The owner's ORIGINAL website imagery (adult men in Icelandic landscapes),
 * restored with the owner's authorization (2026-12-08) by
 * scripts/imagery/originals.ts. Non-explicit images only; images that promote
 * excluded products were not restored. Provenance and exclusions:
 * public/media/original/manifest.json.
 */
export const original = {
  hotSpringDay: og('hot-spring-day', 1199, 1312, { is: 'Hópur karlmanna slakar á í heitri laug við fjöll og foss í dagsbirtu', en: 'A group of men relaxing in a hot spring with mountains and a waterfall in daylight' }, { x: 0.5, y: 0.55 }),
  hotSpringNight: og('hot-spring-night', 1199, 1312, { is: 'Karlmenn í heitri laug undir norðurljósum og fullu tungli', en: 'Men in a hot spring under the northern lights and a full moon' }, { x: 0.5, y: 0.5 }),
  hotSpringSunset: og('hot-spring-sunset', 1122, 1402, { is: 'Brosandi maður við heita laug í sólsetri', en: 'A smiling man at a hot spring at sunset' }, { x: 0.5, y: 0.35 }),
  deliveryTeam: og('delivery-team', 1312, 1199, { is: 'Tveir sendlar í einkennisfötum með pakka við sendibíl', en: 'Two delivery men in uniform holding parcels by a van' }, { x: 0.5, y: 0.12 }),
  officeRetreat: og('office-retreat', 1199, 1312, { is: 'Skrifstofa með fjallaútsýni þar sem vefur Aroma Iceland er á skjánum', en: 'An office with a mountain view and the Aroma Iceland website on screen' }, { x: 0.5, y: 0 }),
  vikingPleasure: og('viking-pleasure', 1024, 1280, { is: 'Maður í víkingaklæðum með kassa merktan unaðsvörum í snævi þöktu landslagi', en: 'A man in viking dress holding a box labelled pleasure products in a snowy landscape' }, { x: 0.5, y: 0.22 }),
  vikingHarness: og('viking-harness', 1024, 1535, { is: 'Maður í víkingaklæðum með leðurbelti á snjóbreiðu', en: 'A man in viking dress with a leather harness on a snowfield' }, { x: 0.5, y: 0.08 }),
  lubricantsSign: og('lubricants-sign', 1050, 1312, { is: 'Brosandi maður heldur á skilti sem á stendur sleipiefni, lúpínur og fjöll', en: 'A smiling man holding a lubricants sign among lupines and mountains' }, { x: 0.55, y: 0.4 }),
  highlandAutumn: og('highland-autumn', 1254, 1254, { is: 'Brosandi maður hvílir sig í haustlitum lyngi við snævi þakin fjöll', en: 'A smiling man resting in autumn heather below snowy mountains' }, { x: 0.5, y: 0.35 }),
  deliveryHandoffPoster: og('delivery-handoff-poster', 506, 337, { is: 'Sendill afhendir pakka frá Aroma Iceland við dyr', en: 'A delivery man hands over an Aroma Iceland parcel at a door' }),
  friendsCallPoster: og('friends-call-poster', 507, 336, { is: 'Tveir vinir hlæja saman í símtali', en: 'Two friends laughing together on a phone call' }),
} satisfies Record<string, LImage>;

/** Original animations (MP4 + still poster). Reduced-motion users see only the poster. */
export const originalMedia = {
  deliveryHandoff: { src: '/media/original/delivery-handoff.mp4', poster: original.deliveryHandoffPoster, width: 506, height: 337 },
  friendsCall: { src: '/media/original/friends-call.mp4', poster: original.friendsCallPoster, width: 507, height: 336 },
};

/**
 * Cinematic hero: the owner-approved premium photographs (see `premium`), each with its own
 * phone crop. Copy is verified source copy only.
 */
export const siteHero: { scenes: LocalHeroScene[]; motion: HeroMotion; visual: Partial<HeroVisual> } = {
  scenes: [
    {
      key: 'welcome',
      eyebrow: { is: 'Aroma Iceland', en: 'Aroma Iceland' },
      // src: footer "Check Us Out" block.
      headline: { is: 'Velkomin til Aroma Iceland', en: 'Welcome to Aroma Iceland' },
      description: {
        is: 'Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru.',
        en: 'Our great selection of products will cover all of your needs, whatever and wherever they may be.',
      },
      primaryCta: { label: { is: 'Skoða vörur', en: 'Shop' }, href: { pathname: '/products' }, variant: 'primary' },
      secondaryCta: { label: { is: 'Afhending', en: 'Delivery Information' }, href: { pathname: '/delivery' }, variant: 'secondary' },
      image: premium.sunset,
      mobileImage: premium.sunsetMobile,
      lighting: 'steel',
      layers: [],
    },
    {
      key: 'delivery',
      eyebrow: { is: 'Afhending', en: 'Delivery' },
      // src: delivery page, first bullet + "All orders will be delivered discreetly."
      headline: { is: 'Afhending samdægurs á höfuðborgarsvæðinu', en: 'Same day delivery within the capital area' },
      description: {
        is: 'Allar pantanir eru afhentar á látlausan hátt. Frítt ef sótt er.',
        en: 'All orders will be delivered discreetly. Free for pick-up.',
      },
      primaryCta: { label: { is: 'Um afhendingu', en: 'About delivery' }, href: { pathname: '/delivery' }, variant: 'primary' },
      secondaryCta: { label: { is: 'Skoða vörur', en: 'Shop' }, href: { pathname: '/products' }, variant: 'secondary' },
      image: premium.daylight,
      mobileImage: premium.daylightMobile,
      lighting: 'cobalt',
      layers: [],
    },
    {
      key: 'contact',
      eyebrow: { is: 'Samband', en: 'Contact' },
      // src: contact page heading "Send us a Note" and footer "Check Us Out" block.
      headline: { is: 'Sendu okkur línu', en: 'Send us a Note' },
      description: {
        is: 'Hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
        en: 'Contact our customer service with questions or comments.',
      },
      primaryCta: { label: { is: 'Hafa samband', en: 'Contact Us' }, href: { pathname: '/contact' }, variant: 'primary' },
      secondaryCta: { label: { is: 'Skoða vörur', en: 'Shop' }, href: { pathname: '/products' }, variant: 'secondary' },
      image: premium.aurora,
      mobileImage: premium.auroraMobile,
      lighting: 'midnight',
      layers: [],
    },
  ],
  motion: { enabled: true, preset: 'float', speed: 'normal', sceneDuration: 9, autoRotate: true, transitionSeconds: 2.2 },
  // Full-bleed natural photographs; the headline sits on the photographs' calm left side.
  visual: { preset: 'immersive', intensity: 'standard' },
};

/** A tile's product layer: an approved catalog product, by slug (its first photograph is used). */
export type LTileProduct = { slug: string; position?: ProductPosition; mobilePosition?: ProductPosition | 'hidden'; scale?: ProductScale };

type LTile = {
  key: string;
  eyebrow?: Localized;
  title: Localized;
  description?: Localized;
  art: HeroArt;
  image?: LImage;
  mobileImage?: LImage;
  foreground?: LImage;
  product?: LTileProduct;
  intensity?: AnimationIntensity;
  href?: Cta['href'];
  size: BentoTileSize;
  motion: TileMotion;
  lighting: LightingPreset;
  overlay: OverlayStrength;
  textPlacement: TextPlacement;
  aspect: TileAspect;
};
export const siteHomeSections: {
  key: string;
  type: HomeSectionType;
  visible: boolean;
  eyebrow?: Localized;
  title: Localized;
  intro?: Localized;
  body?: Localized<string[]>;
  cta?: LCta;
  limit?: number;
  productSlugs?: string[];
  layout?: SectionLayout;
  lighting?: LightingPreset;
  image?: LImage;
  mobileImage?: LImage;
  art?: HeroArt;
  tiles?: LTile[];
}[] = [
  {
    key: 'discover',
    type: 'bento',
    visible: true,
    eyebrow: { is: 'Uppgötvaðu', en: 'Discover' },
    // Tile copy reuses verified category descriptions and delivery/about source copy.
    title: { is: 'Vinsælir flokkar', en: 'Popular Categories' },
    layout: 'bento',
    lighting: 'steel',
    tiles: [
      // Seven owner-approved landscape scenes: desktop rows 2 + 3 + 2, one full-width row
      // each on phones (landscape aspect), so faces and products are never cropped away.
      {
        key: 'toys',
        eyebrow: { is: 'Flokkur', en: 'Category' },
        title: { is: 'Kynlífstæki', en: 'Sex Toys' },
        description: { is: 'Kynlífstæki fyrir fullorðna.', en: 'Sex toys for adults.' },
        art: 'orb',
        image: bentoImages.sexToys,
        href: { pathname: '/categories/[slug]', params: { slug: 'kynlifstaeki' } },
        size: 'wide',
        motion: 'drift',
        lighting: 'steel',
        overlay: 'soft',
        textPlacement: 'top-left',
        aspect: 'landscape',
      },
      {
        key: 'lubes',
        eyebrow: { is: 'Flokkur', en: 'Category' },
        title: { is: 'Sleipiefni', en: 'Lubes' },
        description: { is: 'Sleipiefni fyrir fullorðna.', en: 'Lubricants for adults.' },
        art: 'flacon',
        image: bentoImages.lubes,
        href: { pathname: '/categories/[slug]', params: { slug: 'sleipiefni' } },
        size: 'wide',
        motion: 'zoom',
        lighting: 'cobalt',
        overlay: 'soft',
        textPlacement: 'top-left',
        aspect: 'landscape',
      },
      {
        key: 'offers',
        eyebrow: { is: 'Verslun', en: 'Shop' },
        title: { is: 'Tilboð', en: 'Offers' },
        art: 'prism',
        image: bentoImages.offers,
        // Every product on an active sale (pricing.ts), not only the ones in the "Tilboð" category.
        // The tile title matches that featured category, so no automatic category tile is added.
        href: { pathname: '/offers' },
        size: 'square',
        motion: 'zoom',
        lighting: 'midnight',
        overlay: 'soft',
        textPlacement: 'top-left',
        aspect: 'landscape',
      },
      {
        key: 'all',
        eyebrow: { is: 'Verslun', en: 'Shop' },
        title: { is: 'Allar vörur', en: 'All products' },
        art: 'orb',
        image: bentoImages.allProducts,
        href: { pathname: '/products' },
        size: 'square',
        motion: 'drift',
        lighting: 'graphite',
        overlay: 'soft',
        textPlacement: 'top-left',
        aspect: 'landscape',
      },
      {
        key: 'faq',
        eyebrow: { is: 'Spurt og svarað', en: 'Questions' },
        title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
        art: 'prism',
        image: bentoImages.faq,
        href: { pathname: '/faq' },
        size: 'square',
        motion: 'zoom',
        lighting: 'steel',
        overlay: 'medium',
        textPlacement: 'bottom-left',
        aspect: 'landscape',
      },
      {
        key: 'delivery',
        eyebrow: { is: 'Afhending', en: 'Delivery' },
        title: { is: 'Afhent á látlausan hátt', en: 'Delivered discreetly' },
        description: {
          is: 'Afhending samdægurs á höfuðborgarsvæðinu. Frítt ef sótt er.',
          en: 'Same day delivery within the Reykjavík capital area. Free for pick-up.',
        },
        art: 'smoke',
        image: bentoImages.delivery,
        href: { pathname: '/delivery' },
        size: 'wide',
        motion: 'drift',
        lighting: 'midnight',
        overlay: 'medium',
        textPlacement: 'bottom-left',
        aspect: 'landscape',
      },
      {
        key: 'about',
        eyebrow: { is: 'Um okkur', en: 'About' },
        title: { is: 'Um Aroma Iceland', en: 'About Aroma Iceland' },
        // src: footer "Check Us Out" block.
        description: {
          is: 'Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
          en: 'Enjoy our exceptional shopping experience and contact our customer service with questions or comments.',
        },
        art: 'halo',
        image: bentoImages.about,
        href: { pathname: '/about' },
        size: 'wide',
        motion: 'zoom',
        lighting: 'graphite',
        overlay: 'medium',
        textPlacement: 'top-left',
        aspect: 'landscape',
      },
    ],
  },
  {
    key: 'offers',
    type: 'offers',
    visible: true,
    // src: header menu "Offers" (/poppers-pack). Only approved products with a verified offer
    // price are listed (content-import/inventory/offers.json); the old page's medicines and
    // poppers stay excluded.
    eyebrow: { is: 'Lækkað verð', en: 'Reduced prices' },
    title: { is: 'Tilboð', en: 'Offers' },
    cta: { label: { is: 'Öll tilboð', en: 'All offers' }, href: { pathname: '/offers' } },
    limit: 8,
    layout: 'rail',
    lighting: 'steel',
  },
  {
    key: 'featured',
    type: 'featuredProducts',
    visible: true,
    // Products marked "featured" (the old site's homepage selection), unless the owner
    // picks products for this section in Studio.
    eyebrow: { is: 'Vinsælt', en: 'Popular' },
    title: { is: 'Mest seldu vörurnar', en: 'Best Sellers' },
    cta: { label: { is: 'Allar vörur', en: 'All products' }, href: { pathname: '/products' } },
    limit: 8,
    layout: 'rail',
    lighting: 'cobalt',
  },
  {
    key: 'new',
    type: 'newArrivals',
    visible: true,
    // Products marked "new", newest first, unless the owner picks products in Studio.
    eyebrow: { is: 'Nýtt', en: 'New' },
    title: { is: 'Nýjar vörur', en: 'New Arrivals' },
    cta: { label: { is: 'Allar vörur', en: 'All products' }, href: { pathname: '/products' } },
    limit: 8,
    layout: 'rail',
    lighting: 'steel',
  },
  {
    key: 'delivery',
    type: 'delivery',
    visible: true,
    eyebrow: { is: 'Afhending', en: 'Delivery' },
    title: { is: 'Afhending', en: 'Delivery Information' },
    // src: delivery page, first bullet.
    intro: {
      is: 'Afhending samdægurs á höfuðborgarsvæðinu (kl. 10:00–21:00). Engin lágmarkspöntun. Fast sendingargjald 2.500 kr. Frítt ef sótt er.',
      en: 'Same day delivery within the Reykjavík capital area (between 10:00 and 21:00). No minimum order. Flat rate delivery charge of 2.500 kr. Free for pick-up.',
    },
    cta: { label: { is: 'Um afhendingu', en: 'About delivery' }, href: { pathname: '/delivery' } },
    layout: 'spotlight',
    lighting: 'midnight',
    image: original.deliveryTeam,
    art: 'smoke',
  },
  {
    key: 'service',
    type: 'customerService',
    visible: true,
    eyebrow: { is: 'Þjónusta', en: 'Service' },
    title: { is: 'Þjónusta við viðskiptavini', en: 'Customer service' },
    // src: delivery page – "All orders will be delivered discreetly." / "We do not sell to minors!!!"
    intro: {
      is: 'Allar pantanir eru afhentar á látlausan hátt. Við seljum ekki ólögráða einstaklingum.',
      en: 'All orders will be delivered discreetly. We do not sell to minors.',
    },
  },
  {
    key: 'categories',
    type: 'featuredCategories',
    // Hidden by default: the bento section above already presents the categories.
    visible: false,
    eyebrow: { is: 'Flokkar', en: 'Categories' },
    // src: homepage heading "Popular Categories".
    title: { is: 'Vinsælir flokkar', en: 'Popular Categories' },
    limit: 4,
  },
  {
    key: 'announcement',
    type: 'announcements',
    // V3: hidden on the homepage. The only announcement is the dev-only "new website
    // under construction" notice; the footer note and the bag/checkout notices still
    // state that ordering is not available yet.
    visible: false,
    title: { is: 'Tilkynningar', en: 'Announcements' },
  },
  {
    key: 'about',
    type: 'about',
    // Product-first homepage (owner, 2026-12-10): hidden; can be switched on again in Studio.
    visible: false,
    eyebrow: { is: 'Um okkur', en: 'About' },
    title: { is: 'Um Aroma Iceland', en: 'About Aroma Iceland' },
    // src: footer "Check Us Out" block.
    body: {
      is: [
        'Velkomin til Aroma Iceland. Mikið vöruúrval okkar uppfyllir allar þínar þarfir, hverjar og hvar sem þær eru.',
        'Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.',
      ],
      en: [
        'Welcome to Aroma Iceland. Our great selection of products will cover all of your needs, whatever and wherever they may be.',
        'Enjoy our exceptional shopping experience and contact our customer service with questions or comments.',
      ],
    },
    cta: { label: { is: 'Lesa meira', en: 'Read more' }, href: { pathname: '/about' } },
    layout: 'split',
    lighting: 'graphite',
    image: original.highlandAutumn,
    art: 'flacon',
  },
  {
    key: 'faq',
    type: 'faq',
    // Product-first homepage (owner, 2026-12-10): hidden; can be switched on again in Studio.
    visible: false,
    eyebrow: { is: 'Spurt og svarað', en: 'Questions' },
    title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
    cta: { label: { is: 'Allar spurningar', en: 'All questions' }, href: { pathname: '/faq' } },
    limit: 4,
  },
  {
    key: 'contact',
    type: 'contact',
    // Product-first homepage (owner, 2026-12-10): hidden; can be switched on again in Studio.
    visible: false,
    eyebrow: { is: 'Samband', en: 'Contact' },
    // src: contact page heading "Send us a Note" and text.
    title: { is: 'Sendu okkur línu', en: 'Send us a Note' },
    intro: {
      is: 'Takk fyrir áhugann á Aroma Iceland. Hafðu samband til að fá frekari upplýsingar. Við hlökkum til að heyra frá þér.',
      en: 'Thanks for your interest in Aroma Iceland. For more information, get in touch with us. We look forward to hearing from you.',
    },
    cta: { label: { is: 'Hafa samband', en: 'Contact Us' }, href: { pathname: '/contact' } },
    layout: 'centered',
    lighting: 'steel',
    art: 'halo',
  },
];

const p = (is: string, en: string): Localized<PortableBlock> => ({ is: { type: 'paragraph', text: is }, en: { type: 'paragraph', text: en } });
const h = (is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'heading', level: 2, text: is },
  en: { type: 'heading', level: 2, text: en },
});
const list = (is: string[], en: string[]): Localized<PortableBlock> => ({ is: { type: 'list', items: is }, en: { type: 'list', items: en } });
const notice = (tone: 'info' | 'warning', is: string, en: string): Localized<PortableBlock> => ({
  is: { type: 'notice', tone, text: is },
  en: { type: 'notice', tone, text: en },
});
const OWNER_TEXT = p('[Texti frá eiganda – bíður samþykkis]', '[Owner-supplied text – awaiting approval]');

type LInfoCard = { key: string; icon: InfoCardIcon; title: Localized; text: Localized; highlight?: Localized; image?: LImage };
export type LPageSection = {
  key: string;
  type: PageSectionType;
  visible: boolean;
  eyebrow?: Localized;
  title?: Localized;
  body?: Localized<string[]>;
  image?: LImage;
  mobileImage?: LImage;
  mediaSide?: 'left' | 'right';
  cta?: LCta;
  cards?: LInfoCard[];
  note?: Localized;
  decoration?: 'none' | 'route';
  media?: { src: string; poster: LImage; width: number; height: number };
  images?: LImage[];
};

/** Delivery options. Every fee and time is copied from the old delivery page; nothing is added. */
const deliveryCards: LInfoCard[] = [
  {
    key: 'same-day',
    icon: 'clock',
    title: { is: 'Samdægurs', en: 'Same day' },
    text: {
      is: 'Afhending samdægurs á höfuðborgarsvæðinu milli kl. 10:00 og 21:00. Engin lágmarkspöntun.',
      en: 'Same day delivery within Reykjavík Capital between 10:00 – 21:00. NO minimum order.',
    },
    highlight: { is: '2.500 kr.', en: '2.500 kr' },
  },
  {
    key: 'evening',
    icon: 'moon',
    title: { is: 'Eftir kl. 21:00', en: 'After 21:00' },
    text: { is: 'Fast sendingargjald fyrir ALLAR pantanir eftir kl. 21:00 (háð framboði).', en: 'Fixed delivery charge for ALL orders after 21:00 (subject to availability).' },
    highlight: { is: '4.000 kr.', en: '4.000 kr' },
  },
  {
    key: 'pickup',
    icon: 'store',
    title: { is: 'Sótt', en: 'Pick-up' },
    text: { is: 'FRÍTT ef sótt er.', en: 'FREE for pick-up.' },
    highlight: { is: 'Frítt', en: 'Free' },
  },
  {
    key: 'postbox',
    icon: 'locker',
    title: { is: 'Póstbox', en: 'Postbox' },
    text: {
      is: 'Afhending í póstbox á höfuðborgarsvæðinu. Umsýslugjald bætist við pöntunina.',
      en: 'Postbox delivery within Reykjavík Capital. A handling fee is charged on top of your order.',
    },
    highlight: { is: '+1.590 kr.', en: '+1590 kr' },
  },
  {
    key: 'nationwide',
    icon: 'truck',
    title: { is: 'Utan höfuðborgarsvæðisins', en: 'Outside Reykjavík' },
    text: { is: 'Við sendum með Póstinum. Sendingar- og umsýslugjald á við.', en: 'We send thru Pósturinn. Delivery fee and handling fee applies.' },
  },
  {
    key: 'discreet',
    icon: 'shield',
    title: { is: 'Látlaus afhending', en: 'Discreet delivery' },
    text: { is: 'Allar pantanir eru afhentar á látlausan hátt. Við seljum ekki ólögráða einstaklingum.', en: 'All orders will be delivered discreetly. We do not sell to minors.' },
  },
];

export const sitePages: Record<
  PageKey,
  {
    title: Localized;
    intro: Localized;
    body: Localized<PortableBlock>[];
    status: 'draft' | 'approved';
    isLegal: boolean;
    updatedAt: string;
    seoTitle?: Localized;
    hero?: { image: LImage; mobileImage?: LImage };
    sections?: LPageSection[];
  }
> = {
  about: {
    // src: /about-us. The original paragraph promotes poppers (legally uncertain), so the page
    // stays a DRAFT (noindex) until owner + legal review.
    title: { is: 'Um Aroma Iceland', en: 'About Aroma Iceland' },
    intro: siteSettings.tagline,
    body: [
      p(
        'Aroma Iceland býður viðskiptavinum sínum besta vöruúrvalið á óviðjafnanlegu verði. Við tryggjum stöðugt úrval af frábæru poppers ásamt einstökum formúlum og nýjum vörum sem henta hvaða fjárhag sem er. Kíktu á úrvalið og byrjaðu að versla í dag!',
        'Aroma Iceland is offering our customers the best selection of products at unbeatable prices. We ensure a continuous variety of fantastic poppers along with unique formulas and new arrival items that fit any budget. Check it out and start shopping today!',
      ),
    ],
    status: 'draft',
    isLegal: false,
    updatedAt: COLLECTED,
    seoTitle: { is: 'Um okkur', en: 'About Us' },
    hero: { image: premium.lodge },
    sections: [
      {
        key: 'welcome',
        type: 'imageFeature',
        visible: true,
        eyebrow: { is: 'Aroma Iceland', en: 'Aroma Iceland' },
        // src: footer "Check Us Out" block.
        title: { is: 'Velkomin til Aroma Iceland', en: 'Welcome to Aroma Iceland' },
        body: { is: [siteSettings.description.is], en: [siteSettings.description.en] },
        image: original.officeRetreat,
        mediaSide: 'right',
        cta: { label: { is: 'Skoða vörur', en: 'Shop' }, href: { pathname: '/products' } },
      },
      {
        key: 'iceland',
        type: 'gallery',
        visible: true,
        eyebrow: { is: 'Ísland', en: 'Iceland' },
        // src: homepage heading "Popular Categories" (gallery of the original category images).
        title: { is: 'Vinsælir flokkar', en: 'Popular Categories' },
        images: [original.vikingPleasure, original.lubricantsSign, original.highlandAutumn],
      },
    ],
  },
  contact: {
    // src: /contact-us ("Send us a Note").
    title: { is: 'Hafa samband', en: 'Contact Us' },
    intro: {
      is: 'Takk fyrir áhugann á Aroma Iceland. Hafðu samband til að fá frekari upplýsingar. Við hlökkum til að heyra frá þér.',
      en: 'Thanks for your interest in Aroma Iceland. For more information, get in touch with us. We look forward to hearing from you.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: COLLECTED,
    hero: { image: original.officeRetreat },
    sections: [
      {
        key: 'call',
        type: 'animatedMedia',
        visible: true,
        eyebrow: { is: 'Þjónusta', en: 'Customer service' },
        // src: footer "Check Us Out" block.
        title: { is: 'Við erum hér fyrir þig', en: 'Questions or comments?' },
        body: {
          is: ['Njóttu framúrskarandi verslunarupplifunar og hafðu samband við þjónustuverið okkar með spurningar eða athugasemdir.'],
          en: ['Enjoy our exceptional shopping experience and contact our customer service with questions or comments.'],
        },
        media: originalMedia.friendsCall,
        mediaSide: 'left',
      },
      {
        key: 'aurora',
        type: 'imageBand',
        visible: true,
        title: { is: 'Við hlökkum til að heyra frá þér', en: 'We look forward to hearing from you' },
        image: original.hotSpringNight,
      },
    ],
  },
  faq: {
    // The old site has no FAQ page. These answers describe the development website only.
    title: { is: 'Algengar spurningar', en: 'Frequently asked questions' },
    intro: {
      is: 'Svör við algengum spurningum um nýju vefsíðuna.',
      en: 'Answers to common questions about the new website.',
    },
    body: [],
    status: 'approved',
    isLegal: false,
    updatedAt: COLLECTED,
    hero: { image: original.highlandAutumn },
  },
  delivery: {
    // src: /delivery "Delivery Information". Source wording kept verbatim, including the
    // typo "withiin" and "thru" (flagged for the owner, not corrected – OWNER_REVIEW).
    // The returns paragraph from the same Wix page is on the Terms draft.
    title: { is: 'Afhending', en: 'Delivery Information' },
    intro: { is: 'Afhending á höfuðborgarsvæðinu og um allt land.', en: 'Delivery within the Reykjavík capital area and across Iceland.' },
    body: [
      h('Afhending á höfuðborgarsvæðinu', 'For deliveries withiin Reykjavík Capital'),
      list(
        [
          'Afhending samdægurs (milli kl. 10:00 og 21:00). Engin lágmarkspöntun. Fast sendingargjald 2.500 kr.',
          'Fyrir ALLAR pantanir eftir kl. 21:00 er fast sendingargjald 4.000 kr. (háð framboði).',
          'FRÍTT ef sótt er.',
          'Fyrir afhendingu í póstbox á höfuðborgarsvæðinu bætist 1.590 kr. umsýslugjald við pöntunina.',
        ],
        [
          'Same day delivery (between 10:00 – 21:00). NO minimum order. Flat rate delivery charge of 2.500 kr.',
          'For ALL orders after 21:00, there is a fixed delivery charge of 4.000 kr (subject to availability).',
          'FREE for pick-up.',
          'For postbox delivery within Reykjavík Capital, an additional 1590 kr. (handling fee) will be charged on top of your order.',
        ],
      ),
      h('Afhending utan höfuðborgarsvæðisins', 'For deliveries outside Reykjavík'),
      p('Við sendum með Póstinum. Sendingar- og umsýslugjald á við.', 'We send thru Pósturinn. Delivery fee and handling fee applies.'),
      h('Við afhendingu', 'On delivery'),
      p(
        'Vinsamlegast skoðaðu vöruna við afhendingu og láttu okkur vita ef eitthvað lekur, er skemmt eða brotið.',
        'Please check the item upon delivery and notify us if there is something leaking, damaged or broken on the item.',
      ),
      notice('info', 'Allar pantanir eru afhentar á látlausan hátt. Við seljum ekki ólögráða einstaklingum.', 'All orders will be delivered discreetly. We do not sell to minors.'),
    ],
    status: 'draft',
    isLegal: false,
    updatedAt: COLLECTED,
    seoTitle: { is: 'Afhending', en: 'Delivery' },
    hero: { image: original.deliveryTeam },
    sections: [
      {
        key: 'options',
        type: 'infoCards',
        visible: true,
        eyebrow: { is: 'Afhendingarleiðir', en: 'Delivery options' },
        title: { is: 'Svona færðu pöntunina', en: 'How your order reaches you' },
        cards: deliveryCards,
        note: {
          is: 'Gjöldin eru eins og þau birtast á núverandi vef Aroma Iceland og bíða staðfestingar eiganda.',
          en: 'Fees as shown on the current Aroma Iceland website, awaiting owner confirmation.',
        },
        decoration: 'route',
      },
      {
        key: 'handoff',
        type: 'animatedMedia',
        visible: true,
        eyebrow: { is: 'Við afhendingu', en: 'On delivery' },
        title: { is: 'Skoðaðu vöruna við afhendingu', en: 'Check your item on delivery' },
        body: {
          is: ['Vinsamlegast skoðaðu vöruna við afhendingu og láttu okkur vita ef eitthvað lekur, er skemmt eða brotið.'],
          en: ['Please check the item upon delivery and notify us if there is something leaking, damaged or broken on the item.'],
        },
        media: originalMedia.deliveryHandoff,
        mediaSide: 'right',
      },
      {
        key: 'discreet',
        type: 'imageBand',
        visible: true,
        title: { is: 'Allar pantanir eru afhentar á látlausan hátt', en: 'All orders will be delivered discreetly' },
        image: original.vikingPleasure,
      },
    ],
  },
  payment: {
    // src: /delivery "Mode of Payment". CONFLICT: the homepage footer lists "Cash on Delivery, AUR,
    // Bank Transfer, Paypal". Stays DRAFT until the owner confirms (BLOCKERS C5).
    title: { is: 'Greiðslur', en: 'Payment' },
    intro: {
      is: 'Engar greiðslur eru teknar á þessari vefsíðu að svo stöddu.',
      en: 'No payments are taken on this website at this time.',
    },
    body: [
      notice(
        'info',
        'Greiðslugátt hefur ekki verið tengd og engar pantanir eru mótteknar á vefnum.',
        'No payment gateway is connected and no orders are accepted on the website.',
      ),
      h('Greiðslumátar', 'Mode of Payment'),
      p('Við tökum eingöngu við reiðufé, AUR og REVOLUT.', 'We only accept CASH, AUR and REVOLUT.'),
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
    hero: { image: premium.lodge },
  },
  terms: {
    // src: /delivery, section headed "Terms and Conditions". Must be reviewed against Icelandic
    // consumer law (distance-selling withdrawal rights) before approval.
    title: { is: 'Skilmálar', en: 'Terms and conditions' },
    intro: {
      is: 'Skilmálar verslunarinnar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'Terms and conditions. This page is a draft and is not in effect.',
    },
    body: [
      notice(
        'warning',
        'Uppkast: texti af núverandi vef sem bíður lögfræðilegrar yfirferðar.',
        'Draft: text from the current website awaiting legal review.',
      ),
      h('Skil og skipti', 'Returns and exchanges'),
      p('ENGIN SKIL, ENGIN SKIPTI.', 'NO RETURN, NO EXCHANGE.'),
      p(
        'Þegar vara hefur verið opnuð eða notuð telst hún seld og fæst hvorki skilað, skipt né endurgreidd. Vinsamlegast skoðaðu vöruna við afhendingu og láttu okkur vita ef eitthvað lekur, er skemmt eða brotið.',
        'Once item is opened or used, it is considered sold and cannot be returned, exchanged or refunded. Please check the item upon delivery and notify me if there is something leaking, damaged or broken on the item.',
      ),
      h('Aldurstakmark', 'Age restriction'),
      p('Við seljum ekki ólögráða einstaklingum.', 'We do not sell to minors!!!'),
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
  privacy: {
    // The old site has no privacy policy page (its cookie banner links to a "Privacy Policy" that is
    // not in the sitemap). Structural draft only.
    title: { is: 'Persónuverndarstefna', en: 'Privacy policy' },
    intro: {
      is: 'Hvernig farið er með persónuupplýsingar. Þessi síða er uppkast og er ekki í gildi.',
      en: 'How personal data is handled. This page is a draft and is not in effect.',
    },
    body: [
      h('Ábyrgðaraðili', 'Data controller'),
      OWNER_TEXT,
      h('Hvaða upplýsingum er safnað', 'What data is collected'),
      p(
        'Í núverandi þróunarútgáfu er engum persónuupplýsingum safnað og engin eyðublöð senda gögn.',
        'In the current development version no personal data is collected and no forms submit data.',
      ),
      h('Réttindi þín', 'Your rights'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
  cookies: {
    title: { is: 'Vafrakökur', en: 'Cookies' },
    intro: {
      is: 'Upplýsingar um vafrakökur og staðbundna geymslu. Þessi síða er uppkast.',
      en: 'Information about cookies and local storage. This page is a draft.',
    },
    body: [
      h('Það sem vefurinn notar í dag', 'What the website uses today'),
      list(
        [
          'NEXT_LOCALE – nauðsynleg vafrakaka sem man valið tungumál.',
          'aroma-bag – staðbundin geymsla í vafra fyrir sýnishorn innkaupapoka. Gögnin fara aldrei af tækinu.',
        ],
        [
          'NEXT_LOCALE – a necessary cookie that remembers the selected language.',
          'aroma-bag – browser local storage for the demonstration shopping bag. The data never leaves the device.',
        ],
      ),
      p('Engar greiningar- eða markaðsvafrakökur eru virkar.', 'No analytics or marketing cookies are active.'),
      h('Breytingar', 'Changes'),
      OWNER_TEXT,
    ],
    status: 'draft',
    isLegal: true,
    updatedAt: COLLECTED,
  },
};

/** The old site has no FAQ. These describe the development website and are true as written. */
export const siteFaqs: { id: string; question: Localized; answer: Localized; group: Localized; order: number }[] = [
  {
    id: 'faq-1',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Er hægt að panta á vefnum?', en: 'Can I place an order on the website?' },
    answer: {
      is: 'Ekki enn. Vefsíðan er í þróun og innkaupapokinn er eingöngu sýnishorn. Engar pantanir eru mótteknar.',
      en: 'Not yet. The website is in development and the shopping bag is a demonstration only. No orders are accepted.',
    },
    order: 1,
  },
  {
    id: 'faq-2',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Eru vörurnar á síðunni raunverulegar?', en: 'Are the products on the site real?' },
    answer: {
      is: 'Já. Vörurnar, myndirnar og verðin koma af eldri vefsíðu Aroma Iceland. Ekki er enn hægt að panta á vefnum.',
      en: 'Yes. The products, photos and prices come from the previous Aroma Iceland website. Ordering on the website is not available yet.',
    },
    order: 2,
  },
  {
    id: 'faq-3',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Er persónuupplýsingum safnað?', en: 'Is any personal data collected?' },
    answer: {
      is: 'Nei. Innkaupapokinn er geymdur í vafranum þínum og fer aldrei á netþjón.',
      en: 'No. The shopping bag is stored in your browser and is never sent to a server.',
    },
    order: 3,
  },
  {
    id: 'faq-4',
    group: { is: 'Vefsíðan', en: 'The website' },
    question: { is: 'Á hvaða tungumálum er vefurinn?', en: 'Which languages is the website available in?' },
    answer: {
      is: 'Á íslensku og ensku. Hægt er að skipta um tungumál efst á síðunni.',
      en: 'Icelandic and English. You can switch language at the top of the page.',
    },
    order: 4,
  },
  {
    id: 'faq-5',
    group: { is: 'Afhending', en: 'Delivery' },
    question: { is: 'Hvernig fer afhending fram?', en: 'How does delivery work?' },
    // src: delivery page.
    answer: {
      is: 'Afhending samdægurs á höfuðborgarsvæðinu milli kl. 10:00 og 21:00, sending með Póstinum utan þess, og frítt ef sótt er. Nánar á afhendingarsíðunni.',
      en: 'Same day delivery within the Reykjavík capital area between 10:00 and 21:00, shipping with Pósturinn outside it, and free pick-up. See the delivery page for details.',
    },
    order: 5,
  },
];

export const siteAnnouncements: { id: string; title: Localized; body: Localized; cta?: LCta }[] = [
  {
    id: 'ann-1',
    title: { is: 'Ný vefsíða í smíðum', en: 'New website under construction' },
    body: {
      is: 'Þú ert að skoða nýja vefsíðu Aroma Iceland í þróun. Ekki er enn hægt að panta á vefnum.',
      en: 'You are viewing the new Aroma Iceland website in development. Ordering on the website is not available yet.',
    },
    cta: { label: { is: 'Spurt og svarað', en: 'Read the FAQ' }, href: { pathname: '/faq' } },
  },
];

/** Editorial header photographs for the category pages (original old-site category imagery). */
export const categoryHeroes: Record<string, LImage> = {
  // src: /services-8-1 "Sextoys" banner.
  kynlifstaeki: original.vikingHarness,
  // src: homepage "Lubricants" gallery image (the /services-8-3 banner is not used, see manifest).
  sleipiefni: original.lubricantsSign,
  // src: header menu "Offers". The old Offers page had no banner; the original "pleasure products" box photograph.
  tilbod: original.vikingPleasure,
  // The Wix "For Her" collection had no page or banner; a neutral original lifestyle photograph.
  'fyrir-hana': original.hotSpringSunset,
};
