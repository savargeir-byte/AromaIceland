import 'server-only';
import { unstable_cache } from 'next/cache';
import { cookies, draftMode } from 'next/headers';
import { verifyPreviewSession, PREVIEW_SESSION_COOKIE } from '@/lib/cms-signature';
import { contentDatabase, runInBackground, snapshotStore } from '@/lib/d1/binding';
import { createSnapshotKeeper, snapshotIntervalSeconds, withSnapshot } from '@/lib/d1/snapshot';
import { isProduction, serverEnv } from '@/lib/env';
import { D1_ALL_TAG, normalizeSecret } from '@/lib/revalidate';
import { activeAnnouncements, createD1Reader, type D1Reader } from './d1-reader';
import type { Announcement, ContentProvider, Locale, PageKey } from './types';

/**
 * Content provider backed by the D1 content database (`CONTENT_SOURCE=d1`, Worker
 * `aromaiceland-web`). No Sanity client is created or called on this path.
 *
 *  - Public reads are cached with Next's data cache (`unstable_cache`, KV-backed on Workers) under
 *    the per-type tags the CMS revalidates (POST /api/cms/revalidate, src/lib/revalidate.ts) and a
 *    safety-net interval (CONTENT_SAFETY_NET_SECONDS, default 600 s) that also bounds how late a
 *    scheduled sale or publication appears.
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

/** Runs `read` against the D1 reader: uncached in preview, otherwise cached + snapshotted. */
async function read<T>(method: string, locale: Locale, tags: readonly string[], run: (reader: D1Reader) => Promise<T>): Promise<T> {
  if (await isPreview()) return run(createD1Reader(await contentDatabase(), { gate: gate(true), preview: true }));
  return unstable_cache(
    () => withSnapshot(keeper, `${method}:${locale}`, async () => run(createD1Reader(await contentDatabase(), { gate: gate(false), preview: false }))),
    ['d1', method, locale],
    { tags: [D1_ALL_TAG, ...tags], revalidate: safetyNetSeconds() },
  )();
}

export const d1Provider: ContentProvider = {
  name: 'd1',

  getSiteSettings: (locale) => read('settings', locale, ['siteSettings', 'contactInfo', 'media'], (r) => r.siteSettings(locale)),

  getNavigation: (locale) => read('navigation', locale, ['navigation', 'footer', 'product', 'category'], (r) => r.navigation(locale)),

  getHomePage: (locale) => read('home', locale, ['homePage', 'product', 'category', 'media'], (r) => r.home(locale)),

  getCategories: (locale) => read('categories', locale, ['category', 'media'], (r) => r.categories(locale)),

  async getCategory(locale, slug) {
    return (await d1Provider.getCategories(locale)).find((c) => c.slug === slug) ?? null;
  },

  getProducts: (locale) => read('products', locale, ['product', 'category', 'media'], (r) => r.products(locale)),

  async getProduct(locale, slug) {
    return (await d1Provider.getProducts(locale)).find((p) => p.slug === slug) ?? null;
  },

  getPage: (locale: Locale, key: PageKey) => read(`page-${key}`, locale, ['page', 'media'], (r) => r.page(locale, key)),

  getFaqs: (locale) => read('faqs', locale, ['faqItem'], (r) => r.faqs(locale)),

  async getAnnouncements(locale): Promise<Announcement[]> {
    // The active window is evaluated per request, not frozen inside the cached rows.
    const all = await read('announcements', locale, ['announcement', 'product', 'category'], (r) => r.announcements(locale));
    return activeAnnouncements(all);
  },
};
