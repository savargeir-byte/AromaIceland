import { parseGa4Id } from '../consent';

/**
 * GET /api/analytics-config -> `{ "ga4Id": "G-..." | null }` (M10.4). The GA4 measurement id is
 * edited in the CMS (Settings > Analytics, settings key `analytics`) and read here at runtime, so
 * changing it needs no rebuild and no 'settings' revalidation (which would re-render every page
 * on Workers Free). A published row with an empty id switches GA4 off; no row at all falls back to
 * the build-time NEXT_PUBLIC_GA4_ID. Cached for 5 minutes in the isolate and in browsers.
 */

export const ANALYTICS_CONFIG_PATH = '/api/analytics-config';
const MEMO_MS = 300_000;

export interface SettingsDb {
  prepare(sql: string): { first<T>(): Promise<T | null> };
}

let memo: { at: number; id: string | null } | undefined;

export async function readGa4Id(db: SettingsDb | undefined, fallback: string | undefined, now = Date.now()): Promise<string | null> {
  if (memo && now - memo.at < MEMO_MS) return memo.id;
  let id = parseGa4Id(fallback);
  try {
    const row = db ? await db.prepare(`SELECT value FROM settings WHERE key = 'analytics' AND status = 'published'`).first<{ value: string }>() : null;
    if (row) {
      const parsed = JSON.parse(row.value) as { ga4MeasurementId?: unknown };
      id = parseGa4Id(typeof parsed.ga4MeasurementId === 'string' ? parsed.ga4MeasurementId : '');
    }
  } catch (error) {
    console.warn('[analytics-config] read failed', error instanceof Error ? error.message : String(error));
    return id;
  }
  memo = { at: now, id };
  return id;
}

/** Test hook. */
export function resetAnalyticsConfigMemo(): void {
  memo = undefined;
}

export async function analyticsConfigResponse(db: SettingsDb | undefined, fallback: string | undefined): Promise<Response> {
  const ga4Id = await readGa4Id(db, fallback);
  return new Response(JSON.stringify({ ga4Id }), {
    headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'public, max-age=300', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' },
  });
}
