import { approvedCategories, approvedProducts, type ApprovedCategory, type ApprovedImage, type ApprovedProduct } from '@/data/catalog/approved';
import { demoCategories, demoProducts, type DemoProduct } from '@/data/demo/catalog';
import { normalizeHeroVisual } from './presets';
import {
  categoryHeroes,
  siteAnnouncements,
  siteFaqs,
  siteHero,
  siteHomeSections,
  siteNavigation,
  sitePages,
  siteSettings,
  type LImage,
  type LPageSection,
  type LTileProduct,
} from '@/data/site/content';
import type {
  BentoProduct,
  Category,
  ContentProvider,
  Cta,
  ImageAsset,
  Locale,
  Localized,
  NavItem,
  Page,
  PageKey,
  PageSection,
  Product,
} from './types';

/**
 * Local content provider. General site content is the migrated, owner-authorized
 * content in `src/data/site/`. The catalog is the APPROVED real catalog
 * (`src/data/catalog/approved.ts`); while that is empty, the neutral demonstration
 * catalog is used instead and the site is flagged as demonstration content.
 */

const t = <T,>(value: Localized<T>, locale: Locale): T => value[locale] ?? value.is;

/** True while no real product has been approved and the demonstration catalog is shown. */
export const usesDemoCatalog = approvedProducts.length === 0;

const cta = (c: { label: Localized; href: Cta['href']; variant?: Cta['variant'] } | undefined, locale: Locale): Cta | undefined =>
  c ? { label: t(c.label, locale), href: c.href, variant: c.variant } : undefined;

type LNav = { label: Localized; href: Cta['href']; children?: LNav[] };
const nav = (item: LNav, locale: Locale): NavItem => ({
  label: t(item.label, locale),
  href: item.href,
  children: item.children?.map((c) => nav(c, locale)),
});

const image = (img: ApprovedImage, locale: Locale): ImageAsset => ({
  url: img.src,
  alt: t(img.alt, locale),
  width: img.width,
  height: img.height,
});

/** Editorial imagery (public/media/editorial) → ImageAsset with alt text for the locale and the hotspot. */
const siteImage = (img: LImage | undefined, locale: Locale): ImageAsset | undefined =>
  img ? { url: img.src, alt: t(img.alt, locale), width: img.width, height: img.height, ...(img.hotspot ? { hotspot: img.hotspot } : {}) } : undefined;

/**
 * A tile's product layer: the first catalog photograph of an approved product.
 * Like Sanity's projection, a product that is not in the public catalog yields nothing.
 */
function tileProduct(shot: LTileProduct | undefined, locale: Locale): BentoProduct | undefined {
  const image = shot && approvedProducts.find((p) => p.slug === shot.slug)?.images[0];
  if (!shot || !image) return undefined;
  return {
    image: { url: image.src, alt: t(image.alt, locale), width: image.width, height: image.height },
    frame: 'plate',
    position: shot.position ?? 'right',
    mobilePosition: shot.mobilePosition ?? shot.position ?? 'right',
    scale: shot.scale ?? 'md',
  };
}

export function toProduct(p: DemoProduct, locale: Locale): Product {
  const title = t(p.title, locale);
  return {
    id: p.id,
    slug: p.slug,
    title,
    shortDescription: t(p.short, locale),
    description: t(p.description, locale),
    price: p.price,
    salePrice: p.salePrice,
    availability: p.availability,
    categorySlugs: p.categories,
    images: [0, 1, 2].map((i) => ({
      alt: locale === 'is' ? `${title} – sýnishornsmynd ${i + 1}` : `${title} – demonstration image ${i + 1}`,
      art: { seed: Number(p.id.replace(/\D/g, '')) * 7 + i * 13, hue: p.hue + i * 8, motif: p.motif },
      width: 1200,
      height: 1500,
    })),
    details: p.details.map((d) => ({ label: t(d.label, locale), value: t(d.value, locale) })),
    featured: p.featured,
    isNew: p.isNew,
    publishedAt: p.publishedAt,
    isDemo: true,
    seo: { title, description: t(p.short, locale) },
  };
}

function fromApprovedProduct(p: ApprovedProduct, locale: Locale): Product {
  const title = t(p.title, locale);
  return {
    id: p.id,
    slug: p.slug,
    title,
    shortDescription: t(p.short, locale),
    description: t(p.description, locale),
    price: p.price,
    salePrice: p.salePrice,
    availability: p.availability,
    categorySlugs: p.categories,
    images: p.images.map((img) => image(img, locale)),
    featured: p.featured,
    isNew: p.isNew,
    publishedAt: p.publishedAt,
    isDemo: false,
    seo: { title, description: t(p.short, locale) },
  };
}

function toCategory(c: (typeof demoCategories)[number], locale: Locale): Category {
  const title = t(c.title, locale);
  return {
    id: c.id,
    slug: c.slug,
    title,
    description: t(c.description, locale),
    image: {
      alt: locale === 'is' ? `${title} – sýnishornsmynd` : `${title} – demonstration image`,
      art: { seed: c.order * 31, hue: c.hue, motif: c.motif },
      width: 1200,
      height: 1500,
    },
    featured: c.featured,
    order: c.order,
    seo: { title, description: t(c.description, locale) },
  };
}

function fromApprovedCategory(c: ApprovedCategory, locale: Locale): Category {
  const title = t(c.title, locale);
  return {
    id: c.id,
    slug: c.slug,
    title,
    description: t(c.description, locale),
    image: c.image ? image(c.image, locale) : { alt: title, art: { seed: c.order * 31, hue: 214, motif: 'aurora' }, width: 1200, height: 1500 },
    heroImage: siteImage(categoryHeroes[c.slug], locale),
    featured: c.featured,
    order: c.order,
    seo: { title, description: t(c.description, locale) },
  };
}

const categoriesFor = (locale: Locale): Category[] =>
  (usesDemoCatalog ? demoCategories.map((c) => toCategory(c, locale)) : approvedCategories.map((c) => fromApprovedCategory(c, locale))).sort(
    (a, b) => a.order - b.order,
  );

const productsFor = (locale: Locale): Product[] =>
  usesDemoCatalog ? demoProducts.map((p) => toProduct(p, locale)) : approvedProducts.map((p) => fromApprovedProduct(p, locale));

function toPageSection(s: LPageSection, locale: Locale): PageSection {
  return {
    key: s.key,
    type: s.type,
    eyebrow: s.eyebrow && t(s.eyebrow, locale),
    title: s.title && t(s.title, locale),
    body: s.body && t(s.body, locale),
    image: siteImage(s.image, locale),
    mobileImage: siteImage(s.mobileImage, locale),
    mediaSide: s.mediaSide,
    cta: cta(s.cta, locale),
    cards: s.cards?.map((c) => ({
      key: c.key,
      icon: c.icon,
      title: t(c.title, locale),
      text: t(c.text, locale),
      highlight: c.highlight && t(c.highlight, locale),
      image: siteImage(c.image, locale),
    })),
    note: s.note && t(s.note, locale),
    decoration: s.decoration,
    media: s.media && { src: s.media.src, poster: siteImage(s.media.poster, locale)!, width: s.media.width, height: s.media.height },
    images: s.images?.map((img) => siteImage(img, locale)!),
  };
}

function toPage(key: PageKey, locale: Locale): Page {
  const p = sitePages[key];
  const heroImage = siteImage(p.hero?.image, locale);
  return {
    key,
    title: t(p.title, locale),
    intro: t(p.intro, locale),
    body: p.body.map((b) => t(b, locale)),
    hero: heroImage ? { image: heroImage, mobileImage: siteImage(p.hero?.mobileImage, locale) } : undefined,
    sections: (p.sections ?? []).filter((s) => s.visible).map((s) => toPageSection(s, locale)),
    status: p.status,
    isLegal: p.isLegal,
    updatedAt: p.updatedAt,
    seo: { title: t(p.seoTitle ?? p.title, locale), description: t(p.intro, locale), noIndex: p.status === 'draft' },
  };
}

export const localProvider: ContentProvider = {
  name: 'local',

  async getSiteSettings(locale) {
    const { contact } = siteSettings;
    return {
      siteName: siteSettings.siteName,
      tagline: t(siteSettings.tagline, locale),
      description: t(siteSettings.description, locale),
      isDemoContent: usesDemoCatalog,
      contact: {
        verified: contact.verified,
        email: contact.email,
        salesEmail: contact.salesEmail,
        ordersEmail: contact.ordersEmail,
        supportEmail: contact.supportEmail,
        noreplyEmail: contact.noreplyEmail,
        phone: contact.phone,
        phoneE164: contact.phoneE164,
        whatsappNumber: contact.whatsappNumber,
        social: contact.social,
      },
      seo: { title: siteSettings.siteName, description: t(siteSettings.description, locale) },
    };
  },

  async getNavigation(locale) {
    return {
      // The "Categories" entry is filled with the live category tree (see withCategoryTree).
      main: siteNavigation.main.map((i) => (i.label.en === 'Categories' ? { ...nav(i, locale), categoryMenu: true } : nav(i, locale))),
      footer: siteNavigation.footer.map((col) => ({
        title: t(col.title, locale),
        links: col.links.map((l) => nav(l, locale)),
      })),
      footerNote: t(siteNavigation.footerNote, locale),
    };
  },

  async getHomePage(locale) {
    return {
      hero: {
        scenes: siteHero.scenes.map((s) => ({
          key: s.key,
          eyebrow: s.eyebrow && t(s.eyebrow, locale),
          headline: t(s.headline, locale),
          description: t(s.description, locale),
          primaryCta: cta(s.primaryCta, locale),
          secondaryCta: cta(s.secondaryCta, locale),
          image: siteImage(s.image, locale),
          mobileImage: siteImage(s.mobileImage, locale),
          layers: s.layers.map((l) => ({
            key: l.key,
            art: l.art,
            image: siteImage(l.image, locale),
            slot: l.slot,
            depth: l.depth,
            size: l.size,
            hideOnMobile: l.hideOnMobile,
          })),
          lighting: s.lighting,
        })),
        motion: { ...siteHero.motion },
        visual: normalizeHeroVisual(siteHero.visual),
      },
      sections: siteHomeSections.map((s) => ({
        key: s.key,
        type: s.type,
        visible: s.visible,
        eyebrow: s.eyebrow && t(s.eyebrow, locale),
        title: t(s.title, locale),
        intro: s.intro && t(s.intro, locale),
        body: s.body && t(s.body, locale),
        cta: cta(s.cta, locale),
        limit: s.limit,
        productSlugs: s.productSlugs,
        layout: s.layout,
        lighting: s.lighting,
        image: siteImage(s.image, locale),
        mobileImage: siteImage(s.mobileImage, locale),
        art: s.art,
        tiles: s.tiles?.map((tile) => ({
          key: tile.key,
          eyebrow: tile.eyebrow && t(tile.eyebrow, locale),
          title: t(tile.title, locale),
          description: tile.description && t(tile.description, locale),
          art: tile.art,
          image: siteImage(tile.image, locale),
          mobileImage: siteImage(tile.mobileImage, locale),
          foreground: siteImage(tile.foreground, locale),
          product: tileProduct(tile.product, locale),
          intensity: tile.intensity,
          href: tile.href,
          size: tile.size,
          motion: tile.motion,
          lighting: tile.lighting,
          overlay: tile.overlay,
          textPlacement: tile.textPlacement,
          aspect: tile.aspect,
        })),
      })),
      seo: {},
    };
  },

  async getCategories(locale) {
    return categoriesFor(locale);
  },

  async getCategory(locale, slug) {
    return categoriesFor(locale).find((c) => c.slug === slug) ?? null;
  },

  async getProducts(locale) {
    return productsFor(locale);
  },

  async getProduct(locale, slug) {
    return productsFor(locale).find((p) => p.slug === slug) ?? null;
  },

  async getPage(locale, key) {
    return key in sitePages ? toPage(key, locale) : null;
  },

  async getFaqs(locale) {
    return siteFaqs
      .map((f) => ({ id: f.id, question: t(f.question, locale), answer: t(f.answer, locale), group: t(f.group, locale), order: f.order }))
      .sort((a, b) => a.order - b.order);
  },

  async getAnnouncements(locale) {
    return siteAnnouncements.map((a) => ({
      id: a.id,
      title: t(a.title, locale),
      body: t(a.body, locale),
      cta: cta(a.cta, locale),
    }));
  },
};
