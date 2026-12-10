/**
 * Pure, image-free mapping helpers shared by the content providers (Sanity and D1).
 * No Sanity client, no `server-only`, no bindings: the D1 provider imports these without
 * pulling the Sanity provider into its module graph. Moved here unchanged from
 * sanity-provider.ts, which re-exports them for existing callers and tests.
 */
import { isValidSalePrice } from './pricing';
import { MOTION_PRESETS, MOTION_SPEEDS, STATIC_ROUTE_VALUES, type StaticPathname } from '@/sanity/schemaTypes/constants';
import type { Announcement, ContactInfo, Cta, HeroMotion, InternalHref, NavItem, PortableBlock } from './types';

export type Maybe<T> = T | null | undefined;

export interface RawHeroMotion {
  enabled?: Maybe<boolean>;
  preset?: Maybe<string>;
  speed?: Maybe<string>;
  sceneDuration?: Maybe<number>;
  autoRotate?: Maybe<boolean>;
  transitionSeconds?: Maybe<number>;
}

export interface RawLink {
  kind?: Maybe<string>;
  route?: Maybe<string>;
  productSlug?: Maybe<string>;
  categorySlug?: Maybe<string>;
}
export interface RawCta {
  label?: Maybe<string>;
  link?: Maybe<RawLink>;
  variant?: Maybe<string>;
}

export interface RawNavItem {
  label?: Maybe<string>;
  link?: Maybe<RawLink>;
  children?: Maybe<RawNavItem[]>;
  categoryMenu?: Maybe<boolean>;
}
export interface RawContact {
  verified?: Maybe<boolean>;
  companyName?: Maybe<string>;
  registrationId?: Maybe<string>;
  email?: Maybe<string>;
  salesEmail?: Maybe<string>;
  ordersEmail?: Maybe<string>;
  supportEmail?: Maybe<string>;
  noreplyEmail?: Maybe<string>;
  phone?: Maybe<string>;
  phoneE164?: Maybe<string>;
  whatsappNumber?: Maybe<string>;
  whatsappEnabled?: Maybe<boolean>;
  addressLines?: Maybe<Maybe<string>[]>;
  openingHours?: Maybe<{ label?: Maybe<string>; value?: Maybe<string> }[]>;
  social?: Maybe<{ network?: Maybe<string>; url?: Maybe<string> }[]>;
}
export interface RawPortableSpan {
  _type?: string;
  text?: Maybe<string>;
}
export interface RawPortableBlock {
  _type?: string;
  _key?: string;
  style?: Maybe<string>;
  listItem?: Maybe<string>;
  children?: Maybe<RawPortableSpan[]>;
  tone?: Maybe<string>;
  text?: Maybe<string>;
}

export const str = (v: Maybe<string>): string => (typeof v === 'string' ? v : '');
export const optStr = (v: Maybe<string>): string | undefined => (typeof v === 'string' && v.trim() !== '' ? v : undefined);

/** Map a projected Sanity `link` object to the typed InternalHref. Returns null when unresolvable. */
export function mapInternalHref(link: Maybe<RawLink>): InternalHref | null {
  if (!link) return null;
  switch (link.kind) {
    case 'route': {
      const route = link.route;
      return route && (STATIC_ROUTE_VALUES as readonly string[]).includes(route)
        ? { pathname: route as StaticPathname }
        : null;
    }
    case 'product':
      return link.productSlug ? { pathname: '/products/[slug]', params: { slug: link.productSlug } } : null;
    case 'category':
      return link.categorySlug ? { pathname: '/categories/[slug]', params: { slug: link.categorySlug } } : null;
    default:
      return null;
  }
}

export function mapCta(cta: Maybe<RawCta>): Cta | undefined {
  const label = optStr(cta?.label);
  const href = mapInternalHref(cta?.link);
  if (!label || !href) return undefined;
  const result: Cta = { label, href };
  if (cta?.variant === 'primary' || cta?.variant === 'secondary') result.variant = cta.variant;
  return result;
}

/** Split plain text into paragraphs on blank lines. */
export function splitParagraphs(text: Maybe<string>): string[] {
  if (!text) return [];
  return text
    .split(/\r?\n\s*\r?\n/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function blockText(block: RawPortableBlock): string {
  return (block.children ?? [])
    .map((span) => str(span?.text))
    .join('')
    .trim();
}

/**
 * Convert Portable Text (headings, paragraphs, bullet lists, notices) into the
 * provider-neutral `PortableBlock[]`. Consecutive list items become one list.
 */
export function mapPortableText(blocks: Maybe<RawPortableBlock[]>): PortableBlock[] {
  const out: PortableBlock[] = [];
  for (const block of blocks ?? []) {
    if (!block) continue;
    if (block._type === 'notice') {
      const text = str(block.text).trim();
      if (text) out.push({ type: 'notice', tone: block.tone === 'warning' ? 'warning' : 'info', text });
      continue;
    }
    if (block._type !== 'block') continue;
    const text = blockText(block);
    if (!text) continue;
    if (block.listItem) {
      const last = out[out.length - 1];
      if (last?.type === 'list') last.items.push(text);
      else out.push({ type: 'list', items: [text] });
      continue;
    }
    if (block.style === 'h2' || block.style === 'h3') {
      out.push({ type: 'heading', level: block.style === 'h2' ? 2 : 3, text });
      continue;
    }
    out.push({ type: 'paragraph', text });
  }
  return out;
}

/**
 * Contact info is only ever returned when the owner has verified it.
 * Unverified documents yield `{ verified: false }` and nothing else.
 */
export function mapContactInfo(raw: Maybe<RawContact>): ContactInfo {
  // The customer phone / WhatsApp channels (M10.7) are public by the owner's request and are
  // carried even while the rest of the record is unverified; everything else stays hidden.
  const channels: Partial<ContactInfo> = {};
  const phoneRaw = optStr(raw?.phone);
  const e164Raw = optStr(raw?.phoneE164);
  const waRaw = optStr(raw?.whatsappNumber);
  if (phoneRaw) channels.phone = phoneRaw;
  if (e164Raw) channels.phoneE164 = e164Raw;
  if (waRaw) channels.whatsappNumber = waRaw;
  if (typeof raw?.whatsappEnabled === 'boolean') channels.whatsappEnabled = raw.whatsappEnabled;
  if (!raw?.verified) return { verified: false, ...channels };
  const info: ContactInfo = { verified: true, ...channels };
  const companyName = optStr(raw.companyName);
  const registrationId = optStr(raw.registrationId);
  const email = optStr(raw.email);
  if (companyName) info.companyName = companyName;
  if (registrationId) info.registrationId = registrationId;
  if (email) info.email = email;
  for (const k of ['salesEmail', 'ordersEmail', 'supportEmail', 'noreplyEmail'] as const) {
    const v = optStr(raw[k]);
    if (v) info[k] = v;
  }
  const addressLines = (raw.addressLines ?? []).filter((l): l is string => Boolean(optStr(l)));
  if (addressLines.length) info.addressLines = addressLines;
  const openingHours = (raw.openingHours ?? [])
    .filter((h) => optStr(h?.label) && optStr(h?.value))
    .map((h) => ({ label: str(h.label), value: str(h.value) }));
  if (openingHours.length) info.openingHours = openingHours;
  const social = (raw.social ?? [])
    .filter(
      (s): s is { network: 'instagram' | 'facebook' | 'tiktok'; url: string } =>
        (s?.network === 'instagram' || s?.network === 'facebook' || s?.network === 'tiktok') &&
        typeof s.url === 'string' &&
        s.url.startsWith('https://'),
    )
    .map((s) => ({ network: s.network, url: s.url }));
  if (social.length) info.social = social;
  return info;
}

/**
 * Non-legal pages are always "approved". Legal pages are only "approved" when
 * the status says so AND the owner + approval date are recorded.
 */
export function resolvePageStatus(raw: { isLegal?: Maybe<boolean>; status?: Maybe<string>; approvedBy?: Maybe<string>; approvedAt?: Maybe<string> }): 'draft' | 'approved' {
  if (!raw.isLegal) return 'approved';
  return raw.status === 'approved' && optStr(raw.approvedBy) && optStr(raw.approvedAt) ? 'approved' : 'draft';
}

/**
 * Sale price is only kept when it is a whole number above 0 and strictly lower than the price.
 * Whether the sale is active NOW (switch and dates) is decided at render time by
 * `publicProduct` (category-tree.ts) with `isSaleActive` (pricing.ts).
 */
export function normalizeSalePrice(price: number, salePrice: Maybe<number>): number | undefined {
  return isValidSalePrice(price, salePrice) ? (salePrice as number) : undefined;
}

export function mapNavItems(items: Maybe<RawNavItem[]>): NavItem[] {
  const out: NavItem[] = [];
  for (const item of items ?? []) {
    const label = optStr(item?.label);
    const href = mapInternalHref(item?.link);
    if (!label || !href) continue;
    const nav: NavItem = { label, href };
    const children = mapNavItems(item.children);
    if (children.length) nav.children = children;
    if (item.categoryMenu === true) nav.categoryMenu = true;
    out.push(nav);
  }
  return out;
}

/* Hero & bento presets: closed lists; anything unknown falls back safely. */

type PresetList<T extends string> = readonly { value: T }[];

/** The value if it is one of the preset list's values, else undefined. */
export function pickPreset<T extends string>(list: PresetList<T>, value: unknown): T | undefined {
  return list.some((o) => o.value === value) ? (value as T) : undefined;
}

/** The value if valid, else the list's first entry (the schema default). */
export const presetOr = <T extends string>(list: PresetList<T>, value: unknown): T => pickPreset(list, value) ?? list[0]!.value;

export const DEFAULT_HERO_MOTION: HeroMotion = { enabled: true, preset: 'float', speed: 'normal', sceneDuration: 9, autoRotate: true, transitionSeconds: 2.2 };
const SCENE_DURATION_MIN = 5;
const SCENE_DURATION_MAX = 20;
const TRANSITION_MIN = 0.6;
const TRANSITION_MAX = 4;

export function mapHeroMotion(raw: Maybe<RawHeroMotion>): HeroMotion {
  const d = DEFAULT_HERO_MOTION;
  const duration = typeof raw?.sceneDuration === 'number' && Number.isFinite(raw.sceneDuration) ? Math.round(raw.sceneDuration) : d.sceneDuration;
  const fade = typeof raw?.transitionSeconds === 'number' && Number.isFinite(raw.transitionSeconds) ? Math.round(raw.transitionSeconds * 10) / 10 : d.transitionSeconds;
  return {
    enabled: raw?.enabled !== false,
    preset: pickPreset(MOTION_PRESETS, raw?.preset) ?? d.preset,
    speed: pickPreset(MOTION_SPEEDS, raw?.speed) ?? d.speed,
    sceneDuration: Math.min(SCENE_DURATION_MAX, Math.max(SCENE_DURATION_MIN, duration)),
    autoRotate: raw?.autoRotate !== false,
    transitionSeconds: Math.min(TRANSITION_MAX, Math.max(TRANSITION_MIN, fade)),
  };
}

/** True when `now` falls inside the announcement's optional window. */
export function isAnnouncementActive(a: Pick<Announcement, 'startsAt' | 'endsAt'>, now: Date = new Date()): boolean {
  const t = now.getTime();
  if (a.startsAt && Date.parse(a.startsAt) > t) return false;
  if (a.endsAt && Date.parse(a.endsAt) <= t) return false;
  return true;
}
