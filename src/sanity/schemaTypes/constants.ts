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
  HomeSectionType,
  InternalHref,
  PageKey,
} from '../../lib/content/types';

/** API version used by Studio-side validation queries. */
export const STUDIO_API_VERSION = '2025-10-01';

type Exhaustive<Union, Listed> = [Exclude<Union, Listed>] extends [never] ? true : false;

export const HOME_SECTION_TYPES = [
  { value: 'featuredCategories', title: 'Featured categories (Valdir flokkar)' },
  { value: 'featuredProducts', title: 'Featured products (Valdar vörur)' },
  { value: 'newArrivals', title: 'New arrivals (Nýjar vörur)' },
  { value: 'announcements', title: 'Announcements (Tilkynningar)' },
  { value: 'customerService', title: 'Customer service (Þjónusta)' },
  { value: 'delivery', title: 'Delivery (Afhending)' },
  { value: 'about', title: 'About (Um okkur)' },
  { value: 'faq', title: 'FAQ (Algengar spurningar)' },
  { value: 'contact', title: 'Contact (Hafa samband)' },
] as const satisfies readonly { value: HomeSectionType; title: string }[];
const homeSectionsExhaustive: Exhaustive<HomeSectionType, (typeof HOME_SECTION_TYPES)[number]['value']> = true;

export const PAGE_KEYS = [
  { value: 'about', title: 'About (Um okkur)' },
  { value: 'contact', title: 'Contact (Hafa samband)' },
  { value: 'faq', title: 'FAQ (Algengar spurningar)' },
  { value: 'delivery', title: 'Delivery (Afhending)' },
  { value: 'payment', title: 'Payment (Greiðslur)' },
  { value: 'terms', title: 'Terms (Skilmálar)' },
  { value: 'privacy', title: 'Privacy (Persónuvernd)' },
  { value: 'cookies', title: 'Cookies (Vafrakökur)' },
] as const satisfies readonly { value: PageKey; title: string }[];
const pageKeysExhaustive: Exhaustive<PageKey, (typeof PAGE_KEYS)[number]['value']> = true;

/** Page keys that are legal / policy texts and must be approved by the owner. */
export const LEGAL_PAGE_KEYS: readonly PageKey[] = ['terms', 'privacy', 'cookies'];

export const AVAILABILITY_OPTIONS = [
  { value: 'in_stock', title: 'In stock (Til á lager)' },
  { value: 'low_stock', title: 'Low stock (Fá eintök eftir)' },
  { value: 'out_of_stock', title: 'Out of stock (Uppselt)' },
  { value: 'preorder', title: 'Pre-order (Forpöntun)' },
] as const satisfies readonly { value: Availability; title: string }[];
const availabilityExhaustive: Exhaustive<Availability, (typeof AVAILABILITY_OPTIONS)[number]['value']> = true;

export const APPROVAL_STATUSES = [
  { value: 'pending', title: 'Pending approval (Bíður samþykkis)' },
  { value: 'approved', title: 'Approved (Samþykkt)' },
  { value: 'rejected', title: 'Rejected (Hafnað)' },
] as const;
export type ApprovalStatus = (typeof APPROVAL_STATUSES)[number]['value'];

/** Pathnames of InternalHref that take no params. */
export type StaticPathname = Exclude<InternalHref, { params: unknown }>['pathname'];

export const STATIC_ROUTES = [
  { value: '/', title: 'Home (Forsíða)' },
  { value: '/products', title: 'All products (Allar vörur)' },
  { value: '/search', title: 'Search (Leit)' },
  { value: '/about', title: 'About (Um okkur)' },
  { value: '/contact', title: 'Contact (Hafa samband)' },
  { value: '/faq', title: 'FAQ (Algengar spurningar)' },
  { value: '/delivery', title: 'Delivery (Afhending)' },
  { value: '/payment', title: 'Payment (Greiðslur)' },
  { value: '/terms', title: 'Terms (Skilmálar)' },
  { value: '/privacy', title: 'Privacy (Persónuvernd)' },
  { value: '/cookies', title: 'Cookies (Vafrakökur)' },
  { value: '/bag', title: 'Shopping bag (Innkaupapoki)' },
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
] as const;

/** Singleton documents: fixed document id === schema type name. */
export const SINGLETONS = [
  { type: 'siteSettings', title: 'Site settings (Stillingar)' },
  { type: 'navigation', title: 'Navigation (Valmynd)' },
  { type: 'homePage', title: 'Homepage (Forsíða)' },
  { type: 'footer', title: 'Footer (Síðufótur)' },
  { type: 'deliveryInfo', title: 'Delivery info (Afhending)' },
  { type: 'contactInfo', title: 'Contact info (Tengiliðaupplýsingar)' },
] as const;
export type SingletonType = (typeof SINGLETONS)[number]['type'];
export const SINGLETON_TYPES: ReadonlySet<string> = new Set(SINGLETONS.map((s) => s.type));
