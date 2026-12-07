import { demoCategories, demoProducts, type DemoProduct } from '@/data/demo/catalog';
import {
  demoAnnouncements,
  demoFaqs,
  demoHero,
  demoHomeSections,
  demoNavigation,
  demoPages,
  demoSettings,
} from '@/data/demo/site';
import type {
  Category,
  ContentProvider,
  Cta,
  Locale,
  Localized,
  NavItem,
  Page,
  PageKey,
  Product,
} from './types';

/** Local demonstration content provider. Pure, synchronous data wrapped in promises. */

const t = <T,>(value: Localized<T>, locale: Locale): T => value[locale] ?? value.is;

const cta = (c: { label: Localized; href: Cta['href']; variant?: Cta['variant'] } | undefined, locale: Locale): Cta | undefined =>
  c ? { label: t(c.label, locale), href: c.href, variant: c.variant } : undefined;

type LNav = { label: Localized; href: Cta['href']; children?: LNav[] };
const nav = (item: LNav, locale: Locale): NavItem => ({
  label: t(item.label, locale),
  href: item.href,
  children: item.children?.map((c) => nav(c, locale)),
});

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

function toPage(key: PageKey, locale: Locale): Page {
  const p = demoPages[key];
  return {
    key,
    title: t(p.title, locale),
    intro: t(p.intro, locale),
    body: p.body.map((b) => t(b, locale)),
    status: p.status,
    isLegal: p.isLegal,
    updatedAt: p.updatedAt,
    seo: { title: t(p.title, locale), description: t(p.intro, locale), noIndex: p.status === 'draft' },
  };
}

export const localProvider: ContentProvider = {
  name: 'local',

  async getSiteSettings(locale) {
    return {
      siteName: demoSettings.siteName,
      tagline: t(demoSettings.tagline, locale),
      description: t(demoSettings.description, locale),
      isDemoContent: true,
      contact: { verified: false },
      seo: { title: demoSettings.siteName, description: t(demoSettings.description, locale) },
    };
  },

  async getNavigation(locale) {
    return {
      main: demoNavigation.main.map((i) => nav(i, locale)),
      footer: demoNavigation.footer.map((col) => ({
        title: t(col.title, locale),
        links: col.links.map((l) => nav(l, locale)),
      })),
      footerNote: t(demoNavigation.footerNote, locale),
    };
  },

  async getHomePage(locale) {
    return {
      hero: {
        eyebrow: t(demoHero.eyebrow, locale),
        headline: t(demoHero.headline, locale),
        description: t(demoHero.description, locale),
        primaryCta: cta(demoHero.primaryCta, locale),
        secondaryCta: cta(demoHero.secondaryCta, locale),
      },
      sections: demoHomeSections.map((s) => ({
        key: s.key,
        type: s.type,
        visible: s.visible,
        eyebrow: s.eyebrow && t(s.eyebrow, locale),
        title: t(s.title, locale),
        intro: s.intro && t(s.intro, locale),
        body: s.body && t(s.body, locale),
        cta: cta(s.cta, locale),
        limit: s.limit,
      })),
      seo: {},
    };
  },

  async getCategories(locale) {
    return demoCategories.map((c) => toCategory(c, locale)).sort((a, b) => a.order - b.order);
  },

  async getCategory(locale, slug) {
    const c = demoCategories.find((x) => x.slug === slug);
    return c ? toCategory(c, locale) : null;
  },

  async getProducts(locale) {
    return demoProducts.map((p) => toProduct(p, locale));
  },

  async getProduct(locale, slug) {
    const p = demoProducts.find((x) => x.slug === slug);
    return p ? toProduct(p, locale) : null;
  },

  async getPage(locale, key) {
    return key in demoPages ? toPage(key, locale) : null;
  },

  async getFaqs(locale) {
    return demoFaqs
      .map((f) => ({ id: f.id, question: t(f.question, locale), answer: t(f.answer, locale), group: t(f.group, locale), order: f.order }))
      .sort((a, b) => a.order - b.order);
  },

  async getAnnouncements(locale) {
    return demoAnnouncements.map((a) => ({
      id: a.id,
      title: t(a.title, locale),
      body: t(a.body, locale),
      cta: cta(a.cta, locale),
    }));
  },
};
