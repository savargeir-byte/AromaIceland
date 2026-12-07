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
  | { pathname: '/' | '/products' | '/search' | '/about' | '/contact' | '/faq' | '/delivery' | '/payment' | '/terms' | '/privacy' | '/cookies' | '/bag' }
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
  phone?: string;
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

export interface Hero {
  eyebrow?: string;
  headline: string;
  description: string;
  primaryCta?: Cta;
  secondaryCta?: Cta;
  image?: ImageAsset;
  mobileImage?: ImageAsset;
}

export type HomeSectionType =
  | 'featuredCategories'
  | 'featuredProducts'
  | 'newArrivals'
  | 'announcements'
  | 'customerService'
  | 'delivery'
  | 'about'
  | 'faq'
  | 'contact';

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
  featured: boolean;
  order: number;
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
  /** Whole ISK; only shown when lower than price. */
  salePrice?: number;
  availability: Availability;
  categorySlugs: string[];
  images: ImageAsset[];
  details?: { label: string; value: string }[];
  featured: boolean;
  isNew: boolean;
  /** ISO date. */
  publishedAt: string;
  /** Demonstration record – never real stock. */
  isDemo: boolean;
  seo: Seo;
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

export interface Page {
  key: PageKey;
  title: string;
  intro: string;
  body: PortableBlock[];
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
  readonly name: 'local' | 'sanity';
  getSiteSettings(locale: Locale): Promise<SiteSettings>;
  getNavigation(locale: Locale): Promise<Navigation>;
  getHomePage(locale: Locale): Promise<HomePage>;
  getCategories(locale: Locale): Promise<Category[]>;
  getCategory(locale: Locale, slug: string): Promise<Category | null>;
  getProducts(locale: Locale): Promise<Product[]>;
  getProduct(locale: Locale, slug: string): Promise<Product | null>;
  getPage(locale: Locale, key: PageKey): Promise<Page | null>;
  getFaqs(locale: Locale): Promise<FaqItem[]>;
  getAnnouncements(locale: Locale): Promise<Announcement[]>;
}
