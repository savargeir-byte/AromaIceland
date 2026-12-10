import { classifyPage, type PageClass } from '../analytics/page-type';

/**
 * Anonymous aggregate page counter (M10.4, DECISIONS D-027). Independent of cookie consent because
 * it stores nothing on the visitor's device and processes no personal data: per public HTML page
 * load it adds 1 to a (UTC day, page type, locale) row in the `aromaiceland-analytics` D1 database.
 * No IP address, user agent, URL, slug, query, referrer, cookie or identifier is stored, so the
 * numbers are page views, never unique visitors.
 *
 * Counted: GET requests for /is/** or /en/** answered 200 or 404 with text/html, both edge-cache
 * hits and misses (the counter runs after the cache layer, once per request). Not counted: HEAD,
 * API, CMS, static files, Next.js client navigations and prefetches (RSC requests), browser
 * prefetch/prerender, draft preview, other hosts (workers.dev, www, previews) and requests that
 * identify themselves as bots. Limitation: client-side navigations inside the site are not page
 * loads and are not counted; unidentified bots are.
 *
 * Workers Analytics Engine was considered first, but reading it needs an account API token in the
 * CMS and the owner asked for no new tokens; a D1 upsert is free and readable through a binding.
 */

export interface CounterDb {
  prepare(sql: string): { bind(...values: unknown[]): { run(): Promise<unknown> } };
}

export interface CounterRequest {
  method: string;
  url: string;
  headers: { get(name: string): string | null };
  cf?: { verifiedBotCategory?: string; botManagement?: { verifiedBot?: boolean } } | null;
}

const NAV_HEADERS = ['rsc', 'next-router-prefetch', 'next-router-state-tree', 'next-router-segment-prefetch', 'x-middleware-prefetch', 'x-prerender-revalidate'];
const PREVIEW_COOKIE = /(?:^|;\s*)(?:__prerender_bypass|__next_preview_data)=/;
const BOT_UA =
  /bot\b|bot\/|crawl|spider|slurp|archiver|facebookexternalhit|embedly|preview|headless|lighthouse|pagespeed|pingdom|uptime|monitor|curl\/|wget\/|python|httpclient|okhttp|java\/|go-http|node-fetch|axios|scrapy|phantomjs|selenium|playwright|puppeteer/i;

/** The page this request/response pair counts as, or null when it must not be counted. */
export function countablePage(req: CounterRequest, res: { status: number; headers: { get(name: string): string | null } }, canonicalHost: string | null): PageClass | null {
  if (req.method !== 'GET' || !canonicalHost) return null;
  if (res.status !== 200 && res.status !== 404) return null;
  if (!(res.headers.get('content-type') ?? '').toLowerCase().startsWith('text/html')) return null;
  let url: URL;
  try {
    url = new URL(req.url);
  } catch {
    return null;
  }
  if (url.hostname.toLowerCase() !== canonicalHost) return null;
  const h = req.headers;
  if (NAV_HEADERS.some((n) => h.get(n) !== null)) return null;
  if (/prefetch|prerender/i.test(`${h.get('purpose') ?? ''} ${h.get('sec-purpose') ?? ''}`)) return null;
  const dest = h.get('sec-fetch-dest');
  if (dest !== null && dest !== 'document') return null;
  if (PREVIEW_COOKIE.test(h.get('cookie') ?? '')) return null;
  const ua = h.get('user-agent') ?? '';
  if (!ua || BOT_UA.test(ua)) return null;
  if (req.cf?.verifiedBotCategory || req.cf?.botManagement?.verifiedBot) return null;
  if (/\.[a-z0-9]{2,5}$/i.test(url.pathname)) return null;
  return classifyPage(url.pathname, res.status === 404);
}

export const COUNT_SQL =
  'INSERT INTO page_views_daily (day, page_type, locale, views) VALUES (?1, ?2, ?3, 1) ON CONFLICT (day, page_type, locale) DO UPDATE SET views = views + 1';

/** Add one view. Never throws: a failed count must not affect the page. */
export async function countPageView(db: CounterDb, page: PageClass, now: Date = new Date()): Promise<void> {
  try {
    await db.prepare(COUNT_SQL).bind(now.toISOString().slice(0, 10), page.pageType, page.locale).run();
  } catch (error) {
    console.warn('[page-counter] write failed', error instanceof Error ? error.message : String(error));
  }
}
