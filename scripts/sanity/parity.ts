/**
 * Read-only parity report: what the live (published) Sanity dataset serves through
 * sanityProvider vs. the repository content (localProvider), per method and locale.
 *
 *   node --env-file=.env.local --use-system-ca --conditions=react-server --import tsx scripts/sanity/parity.ts
 *
 * Writes nothing. Prints only content paths that differ, never tokens.
 */
import { localProvider } from '../../src/lib/content/local-provider';
import { sanityProvider } from '../../src/lib/content/sanity-provider';
import type { ContentProvider, Locale, PageKey } from '../../src/lib/content/types';

const PAGES: PageKey[] = ['about', 'contact', 'faq', 'delivery', 'payment', 'terms', 'privacy', 'cookies'];

/** Leaf paths that differ between a and b (image src is compared by file name only). */
export function diff(a: unknown, b: unknown, path = '', out: string[] = []): string[] {
  if (typeof a === 'string' && typeof b === 'string' && /\.(webp|jpe?g|png|avif)/.test(a + b)) {
    const name = (s: string) => (s.split('/').pop() ?? '').split('?')[0]!.replace(/-\d+x\d+(?=\.)|^[0-9a-f]{40}-/, '');
    if (name(a) !== name(b)) out.push(`${path}: ${name(a)} ≠ ${name(b)}`);
    return out;
  }
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) diff((a as never)[k], (b as never)[k], `${path}.${k}`, out);
    return out;
  }
  if (JSON.stringify(a ?? null) !== JSON.stringify(b ?? null)) out.push(`${path}: ${JSON.stringify(a)?.slice(0, 70)} ≠ ${JSON.stringify(b)?.slice(0, 70)}`);
  return out;
}

async function call(p: ContentProvider, m: string, args: unknown[]) {
  try {
    return { ok: await (p as never as Record<string, (...a: unknown[]) => Promise<unknown>>)[m]!(...args) };
  } catch (e) {
    return { err: e instanceof Error ? e.message : String(e) };
  }
}

async function main() {
  const verbose = process.argv.includes('--verbose');
  for (const locale of ['is', 'en'] as Locale[]) {
    const jobs: [string, unknown[]][] = [
      ['getSiteSettings', [locale]],
      ['getNavigation', [locale]],
      ['getHomePage', [locale]],
      ['getCategories', [locale]],
      ['getProducts', [locale]],
      ['getFaqs', [locale]],
      ['getAnnouncements', [locale]],
      ...PAGES.map((k): [string, unknown[]] => ['getPage', [locale, k]]),
    ];
    for (const [m, args] of jobs) {
      const [l, s] = await Promise.all([call(localProvider, m, args), call(sanityProvider, m, args)]);
      const label = `${locale} ${m}${args[1] ? `(${args[1]})` : ''}`;
      if (s.err || l.err) {
        console.log(`${label}: ERROR local=${l.err ?? 'ok'} sanity=${s.err ?? 'ok'}`);
        continue;
      }
      const d = diff(l.ok, s.ok);
      console.log(`${label}: ${d.length === 0 ? 'identical' : `${d.length} difference(s)`}`);
      (verbose ? d : d.slice(0, 8)).forEach((x) => console.log(`    ${x}`));
    }
  }
}

main().catch((e: unknown) => {
  console.error(e instanceof Error ? e.message : e);
  process.exit(1);
});
