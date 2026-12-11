import 'server-only';
import { unstable_cache } from 'next/cache';
import { cache } from 'react';
import { cookies, draftMode } from 'next/headers';
import { verifyPreviewSession, PREVIEW_SESSION_COOKIE } from '@/lib/cms-signature';
import { contentDatabase, runInBackground, snapshotStore } from '@/lib/d1/binding';
import { createSnapshotKeeper, snapshotIntervalSeconds, withSnapshot } from '@/lib/d1/snapshot';
import { isProduction } from '@/lib/env';
import { serverEnv } from '@/lib/env.server';
import { D1_ALL_TAG, normalizeSecret } from '@/lib/revalidate';
import { activeAnnouncements, createD1Reader, type D1Reader } from './d1-reader';
import type { Announcement, ContentProvider, Locale, PageKey, Product } from './types';

/**
 * Content provider backed by the D1 content database (`CONTENT_SOURCE=d1`, Worker
 * `aromaiceland-web`). No Sanity client is created or called on this path.
 *
 *  - Public reads are cached with Next's data cache (`unstable_cache`, KV-backed on Workers) under
 *    the per-type tags the CMS revalidates (POST /api/cms/revalidate, src/lib/revalidate.ts) and a
 *    safety-net interval (CONTENT_SAFETY_NET_SECONDS, default 600 s) for a missed webhook. Reads whose
 *    result depends on the clock (scheduled pages, sale prices, announcement windows) expire at the next such
 *    boundary instead (timedPolicy), so a long safety net never delays a scheduled publication;
 *    every other page is re-rendered only by the CMS webhook or the safety net (each re-render costs
 *    Worker CPU, error 1102 on Workers Free; P0 2026-12-10).
 *  - Every successful public read refreshes the last-valid snapshot in KV (src/lib/d1/snapshot.ts);
 *    when D1 is unavailable the provider answers from it instead of failing the render.
 *  - Draft preview (signed CMS session, src/app/api/cms/preview) bypasses every cache and the snapshot
 *    and reads unpublished / unapproved records, flagged; the proxy marks those responses noindex.
 *  - Approval verification per record (sanity-v1, d1-v1, repository; unknown fails closed) is part of
 *    the reader (src/lib/d1/approval.ts).
 */

export function safetyNetSeconds(raw: string | undefined = process.env.CONTENT_SAFETY_NET_SECONDS): number {
  const v = Number(raw);
  return Number.isInteger(v) && v >= 60 && v <= 86_400 ? v : 600;
}

/**
 * Scheduled page publications, sale and announcement starts/ends: seconds until the next one (null:
 * none ahead) and the last one passed (null: none yet).
 */
const BOUNDARY_SQL = `SELECT CAST(MIN(CASE WHEN t > julianday('now') THEN t END - julianday('now')) * 86400 AS INTEGER) AS s,
  MAX(CASE WHEN t <= julianday('now') THEN t END) AS last FROM (
  SELECT julianday(scheduled_at) AS t FROM pages WHERE status = 'scheduled' AND archived = 0
  UNION ALL SELECT julianday(starts_at) FROM announcements WHERE status = 'published'
  UNION ALL SELECT julianday(ends_at) FROM announcements WHERE status = 'published'
  UNION ALL SELECT julianday(sale_start) FROM public_products
  UNION ALL SELECT julianday(sale_end) FROM public_products
) WHERE t IS NOT NULL`;

/**
 * Cache policy of a clock-dependent read: lifetime until the next boundary (at least 60 s, at most the
 * safety net), and the last boundary passed as part of the cache key. Next.js judges staleness by the
 * revalidate of the reading call, so an entry stored just before a boundary would otherwise count as
 * fresh again afterwards; with the key it is simply not found. Uncached on purpose (one small query
 * per render, deduplicated per request); 600 s and no epoch when D1 cannot answer.
 */
export const timedPolicy = cache(async (): Promise<{ revalidate: number; epoch: string }> => {
  const net = safetyNetSeconds();
  try {
    const row = await (await contentDatabase()).prepare(BOUNDARY_SQL).first<{ s: number | null; last: number | null }>();
    return { revalidate: row?.s == null ? net : Math.min(net, Math.max(60, row.s)), epoch: row?.last == null ? '0' : String(row.last) };
  } catch {
    return { revalidate: Math.min(net, 600), epoch: 'x' };
  }
});

const keeper = createSnapshotKeeper({ store: snapshotStore, intervalSeconds: snapshotIntervalSeconds(), background: runInBackground });

/** Signed preview session: draft mode AND an unexpired HMAC cookie (never just the draft-mode cookie). */
async function isPreview(): Promise<boolean> {
  try {
    if (!(await draftMode()).isEnabled) return false;
    return verifyPreviewSession(normalizeSecret(serverEnv().PREVIEW_SECRET), (await cookies()).get(PREVIEW_SESSION_COOKIE)?.value);
  } catch {
    // Build time (static generation) or no request: never a preview.
    return false;
  }
}

const gate = (preview: boolean) => ({ secret: normalizeSecret(serverEnv().APPROVAL_SIGNING_SECRET), production: isProduction, preview });

/**
 * Runs `read` against the D1 reader: uncached in preview, otherwise cached + snapshotted. `recall`
 * replaces the read's own snapshot with a lookup in another one (per-product reads, KV write budget).
 */
async function read<T>(
  method: string,
  locale: Locale,
  tags: readonly string[],
  run: (reader: D1Reader) => Promise<T>,
  timed = false,
  recall?: () => Promise<T | undefined>,
): Promise<T> {
  if (await isPreview()) return run(createD1Reader(await contentDatabase(), { gate: gate(true), preview: true }));
  const policy = timed ? await timedPolicy() : { revalidate: safetyNetSeconds(), epoch: null };
  const load = async () => run(createD1Reader(await contentDatabase(), { gate: gate(false), preview: false }));
  return unstable_cache(
    () =>
      recall
        ? load().catch(async (error: unknown) => {
            const fallback = await recall();
            if (fallback === undefined) throw error;
            return fallback;
          })
        : withSnapshot(keeper, `${method}:${locale}`, load),
    policy.epoch === null ? ['d1', method, locale] : ['d1', method, locale, policy.epoch],
    { tags: [D1_ALL_TAG, ...tags], revalidate: policy.revalidate },
  )();
}

export const d1Provider: ContentProvider = {
  name: 'd1',

  getSiteSettings: (locale) => read('settings', locale, ['siteSettings', 'contactInfo', 'media'], (r) => r.siteSettings(locale)),

  getNavigation: (locale) => read('navigation', locale, ['navigation', 'footer', 'productLinks', 'category'], (r) => r.navigation(locale)),

  getHomePage: (locale) => read('home', locale, ['homePage', 'product', 'category', 'media'], (r) => r.home(locale), true),

  getCategories: (locale) => read('categories', locale, ['category', 'media'], (r) => r.categories(locale)),

  async getCategory(locale, slug) {
    return (await d1Provider.getCategories(locale)).find((c) => c.slug === slug) ?? null;
  },

  getProducts: (locale) => read('products', locale, ['product', 'category', 'media'], (r) => r.products(locale), true),

  // One product page depends on that product's content alone (`product:<slug>`), so a CMS change to
  // one product re-renders only the pages that show it (src/lib/revalidate.ts, CMS_TAG_MAP).
  getProduct: (locale, slug) =>
    read(
      `product:${slug}`,
      locale,
      [`product:${slug}`, 'productPage', 'category', 'media'],
      async (r) => (await r.products(locale, [slug]))[0] ?? null,
      true,
      async () => (await keeper.recall<Product[]>(`products:${locale}`))?.find((p) => p.slug === slug),
    ),

  getProductIndex: (locale) => read('product-index', locale, ['productLinks', 'category'], (r) => r.productIndex(locale)),

  getPage: (locale: Locale, key: PageKey) => read(`page-${key}`, locale, ['page', 'media'], (r) => r.page(locale, key), true),

  getFaqs: (locale) => read('faqs', locale, ['faqItem'], (r) => r.faqs(locale)),

  // Locale-independent; its own tag so a policy change refreshes product pages without a broad `product` revalidation.
  getMerchantPolicy: () => read('merchant-policy', 'is', ['merchantPolicy'], (r) => r.merchantPolicy()),

  async getAnnouncements(locale): Promise<Announcement[]> {
    // The active window is evaluated per request, not frozen inside the cached rows.
    const all = await read('announcements', locale, ['announcement', 'productLinks', 'category'], (r) => r.announcements(locale), true);
    return activeAnnouncements(all);
  },
};
