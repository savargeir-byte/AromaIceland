/**
 * CMS -> website end-to-end check on a deployed website (M04.4). Signs requests exactly as the
 * CMS does (AromeIce_CMS worker/lib/website.ts: bare-hex HMAC-SHA256 over "<ts>.<body>", body
 * {"tags":[...],"reason":"..."}, preview link ?path&exp&sig) and verifies the website's behaviour.
 *
 *   NODE_OPTIONS=--use-system-ca node scripts/d1/check-revalidate.mjs [steps] [options]
 *
 *   steps    signed negative preview flow loop   (default: signed negative preview)
 *   --base   website origin            (default https://aromaiceland-web.sendowebmaster.workers.dev)
 *   --slug   public product slug       (default: first public product without the "new" flag)
 *   --legacy use the website's own /api/cms/revalidate contract (v1= signature + nonce, website tag
 *            names) instead of the CMS wire format: for a deployment older than the CMS-format route
 *   --env    file with CMS_REVALIDATE_SECRET, PREVIEW_SECRET, CLOUDFLARE_API_TOKEN
 *            (default C:\GitHub\AromaIceland\.env.local)
 *   --count  repetitions of `loop` (default 10), --pace seconds between them (default 8)
 *
 * `flow` changes ONE non-substantive field (products.is_new, shows a "New" badge; it is not part of
 * the approval hash, db/SCHEMA.md) of one PUBLIC product in the remote D1 through the REST API, and
 * restores the exact original value in `finally`. Restricted products are never selected.
 * Secrets are read from the env file and never printed.
 */
import { createHmac, randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';

const args = process.argv.slice(2);
const opt = (name, fallback) => {
  const i = args.indexOf(`--${name}`);
  return i > -1 ? args[i + 1] : fallback;
};
const VALUE_OPTS = new Set(['--base', '--slug', '--env', '--count', '--pace']);
const steps = args.filter((a, i) => !a.startsWith('--') && !VALUE_OPTS.has(args[i - 1]));
if (steps.length === 0) steps.push('signed', 'negative', 'preview');
const BASE = opt('base', 'https://aromaiceland-web.sendowebmaster.workers.dev').replace(/\/$/, '');
const LEGACY = args.includes('--legacy');
const ENV_FILE = opt('env', 'C:\\GitHub\\AromaIceland\\.env.local');
const ACCOUNT_ID = 'e05fb6d818a0884f5a4ac26298eafdae';
const DATABASE_ID = 'c57932a4-c1dd-4c37-8a1f-a536cf5a4d27';

const env = Object.fromEntries(
  readFileSync(ENV_FILE, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.match(/^([A-Z0-9_]+)=(.*)$/))
    .filter(Boolean)
    .map((m) => [m[1], m[2].trim().replace(/^(['"])(.*)\1$/, '$2')]),
);
const need = (k) => {
  if (!env[k]) throw new Error(`${k} missing in ${ENV_FILE}`);
  return env[k];
};

const hmac = (secret, message) => createHmac('sha256', secret).update(message).digest('hex');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = '') => {
  results.push(ok);
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? `  (${detail})` : ''}`);
};

/** The CMS's revalidateWebsite() request, byte for byte (worker/lib/website.ts). */
async function cmsRevalidate(tags, { reason = 'check-revalidate', ts = Math.floor(Date.now() / 1000), secret = need('CMS_REVALIDATE_SECRET'), path = '/api/revalidate' } = {}) {
  const body = LEGACY
    ? JSON.stringify({ tags: [...new Set(tags.map((t) => (t.startsWith('product') ? 'product' : t)))], nonce: randomBytes(12).toString('hex') })
    : JSON.stringify({ tags, reason });
  const prefix = LEGACY ? 'v1=' : '';
  if (LEGACY) path = '/api/cms/revalidate';
  const res = await fetch(`${BASE}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-CMS-Timestamp': String(ts), 'X-CMS-Signature': prefix + hmac(secret, `${ts}.${body}`) },
    body,
  });
  return { status: res.status, json: await res.json().catch(() => null), body, ts };
}

/** The CMS's signedPreviewUrl() (worker/lib/website.ts). */
function previewUrl(path, { exp = Math.floor(Date.now() / 1000) + 600, secret = need('PREVIEW_SECRET') } = {}) {
  const u = new URL('/api/preview', BASE);
  u.searchParams.set('path', path);
  u.searchParams.set('exp', String(exp));
  u.searchParams.set('sig', hmac(secret, `preview\n${path}\n${exp}`));
  return u;
}

async function page(path, init = {}) {
  const t0 = performance.now();
  const res = await fetch(`${BASE}${path}`, { redirect: 'manual', ...init });
  const text = await res.text();
  return {
    status: res.status,
    ms: Math.round(performance.now() - t0),
    text,
    res,
    cache: `opennext=${res.headers.get('x-opennext-cache') ?? '-'} nextjs=${res.headers.get('x-nextjs-cache') ?? '-'} age=${res.headers.get('age') ?? '-'} cc="${res.headers.get('cache-control') ?? '-'}"`,
    // The badge of THIS product sits in the header right before <h1>; related-product cards carry their own badges.
    hasNew: /data-testid="badge-new"(?:(?!<h1)[\s\S]){0,800}<h1/.test(text),
    size: text.length,
  };
}

async function d1(sql, params = []) {
  const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${DATABASE_ID}/query`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${need('CLOUDFLARE_API_TOKEN')}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ sql, params }),
  });
  const body = await res.json();
  if (!res.ok || !body.success) throw new Error(`D1 query failed (${res.status}): ${(body.errors ?? []).map((e) => e.message).join('; ').slice(0, 300)}`);
  return body.result[0].results;
}

let slugCache = opt('slug', '');
/** A public product (view public_products, never a restricted one) whose "new" flag is off. */
async function publicProduct() {
  if (slugCache) return slugCache;
  const rows = await d1('SELECT p.slug AS slug FROM products p JOIN public_products v ON v.id = p.id WHERE p.is_new = 0 AND p.legal_restriction IS NULL ORDER BY p.slug LIMIT 1');
  if (!rows[0]) throw new Error('no public product with is_new = 0');
  return (slugCache = rows[0].slug);
}

async function stepSigned() {
  console.log('\n== signed revalidation (CMS wire format) ==');
  const slug = await publicProduct();
  const path = `/en/products/${slug}`;
  const before = await page(path);
  console.log(`before: ${before.status} ${before.ms} ms ${before.cache}`);
  const r = await cmsRevalidate(['products', `product:${slug}`]);
  check('signed POST /api/revalidate -> 200', r.status === 200 && r.json?.revalidated === true, `status ${r.status} nextTags=${JSON.stringify(r.json?.nextTags)}`);
  const first = await page(path);
  const second = await page(path);
  console.log(`after revalidate, 1st: ${first.status} ${first.ms} ms ${first.cache}`);
  console.log(`after revalidate, 2nd: ${second.status} ${second.ms} ms ${second.cache}`);
  check('product page regenerates (200) after revalidate', first.status === 200 && second.status === 200);
  check('page content unchanged by a no-op revalidate', first.size === before.size);
  const redirects = await cmsRevalidate(['redirects']);
  check('tag `redirects` accepted', redirects.status === 200 && redirects.json?.redirects === true, `status ${redirects.status}`);
}

async function stepNegative() {
  console.log('\n== bad signature, stale timestamp, replay ==');
  const now = Math.floor(Date.now() / 1000);
  const bad = await cmsRevalidate(['products'], { secret: 'x'.repeat(40) });
  check('bad signature -> 401', bad.status === 401, `status ${bad.status}`);
  const old = await cmsRevalidate(['products'], { ts: now - 400 });
  check('timestamp 400 s old -> 401', old.status === 401, `status ${old.status}`);
  const future = await cmsRevalidate(['products'], { ts: now + 400 });
  check('timestamp 400 s ahead -> 401', future.status === 401, `status ${future.status}`);
  const unknown = await cmsRevalidate(['orders']);
  check('unknown tag -> 400', unknown.status === 400, `status ${unknown.status}`);
  const ts = now;
  const body = JSON.stringify({ tags: ['faq'], reason: 'replay-check' });
  const send = () =>
    fetch(`${BASE}/api/revalidate`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-CMS-Timestamp': String(ts), 'X-CMS-Signature': hmac(need('CMS_REVALIDATE_SECRET'), `${ts}.${body}`) }, body });
  const [a, b] = [await send(), await send()];
  check('first signed call -> 200, identical replay -> 409', a.status === 200 && b.status === 409, `${a.status} then ${b.status}`);
  const noSig = await fetch(`${BASE}/api/revalidate`, { method: 'POST', headers: { 'X-CMS-Timestamp': String(ts) }, body: '{}' });
  check('no signature at all is not accepted (401/400, never 200)', noSig.status === 401 || noSig.status === 400, `status ${noSig.status}`);
}

async function stepPreview() {
  console.log('\n== signed preview link ==');
  const slug = await publicProduct();
  const path = `/en/products/${slug}`;
  const res = await fetch(previewUrl(path), { redirect: 'manual' });
  const cookies = res.headers.getSetCookie().map((c) => c.split(';')[0]);
  check('signed link -> 307 to the page', res.status === 307 && (res.headers.get('location') ?? '').endsWith(path), `status ${res.status}`);
  check('draft mode + signed session cookie set', cookies.some((c) => c.startsWith('__prerender_bypass=')) && cookies.some((c) => c.startsWith('aroma_cms_preview=')), cookies.map((c) => c.split('=')[0]).join(','));
  check('redirect is no-store and noindex', (res.headers.get('cache-control') ?? '').includes('no-store') && (res.headers.get('x-robots-tag') ?? '').includes('noindex'));
  const view = await page(path, { headers: { cookie: cookies.join('; ') } });
  check('draft page 200', view.status === 200, view.cache);
  check('draft page is noindex', (view.res.headers.get('x-robots-tag') ?? '').includes('noindex'), view.res.headers.get('x-robots-tag') ?? '-');
  check('draft page is private/no-store', /no-store|private/.test(view.res.headers.get('cache-control') ?? ''), view.res.headers.get('cache-control') ?? '-');
  const forged = await fetch(previewUrl(path, { secret: 'y'.repeat(40) }), { redirect: 'manual' });
  check('forged preview signature -> 401, no cookies', forged.status === 401 && forged.headers.getSetCookie().length === 0, `status ${forged.status}`);
  const expired = await fetch(previewUrl(path, { exp: Math.floor(Date.now() / 1000) - 10 }), { redirect: 'manual' });
  check('expired preview link -> 401', expired.status === 401, `status ${expired.status}`);
  const long = await fetch(previewUrl(path, { exp: Math.floor(Date.now() / 1000) + 3600 }), { redirect: 'manual' });
  check('preview link valid for more than 600 s -> 401', long.status === 401, `status ${long.status}`);
  const plain = await page(path);
  check('anonymous visitors still get the published page without draft headers', plain.status === 200 && !(plain.res.headers.get('cache-control') ?? '').includes('no-store'), plain.cache);
}

async function stepFlow() {
  console.log('\n== content flow: D1 change -> signed revalidate -> page -> restore ==');
  const slug = await publicProduct();
  const path = `/en/products/${slug}`;
  const [row] = await d1('SELECT id, is_new FROM products WHERE slug = ? AND legal_restriction IS NULL', [slug]);
  if (!row || row.is_new !== 0) throw new Error(`unexpected state for ${slug}: ${JSON.stringify(row)}`);
  const publicBefore = (await d1('SELECT COUNT(*) AS n FROM public_products'))[0].n;
  const original = row.is_new;
  const before = await page(path);
  console.log(`product ${slug}: is_new=${original}, badge on page: ${before.hasNew}, public products: ${publicBefore}`);
  const waitFor = async (want) => {
    const t0 = Date.now();
    for (let i = 0; i < 20; i++) {
      const p = await page(path);
      if (p.hasNew === want) return { p, ms: Date.now() - t0 };
      await sleep(1500);
    }
    return { p: await page(path), ms: Date.now() - t0 };
  };
  try {
    await d1('UPDATE products SET is_new = 1 WHERE id = ?', [row.id]);
    const stale = await page(path);
    console.log(`D1 changed, before revalidate: badge=${stale.hasNew} ${stale.cache}`);
    const r = await cmsRevalidate(['products', `product:${slug}`], { reason: 'flow-check' });
    check('revalidate -> 200', r.status === 200, `status ${r.status}`);
    const t0 = Date.now();
    const { p, ms } = await waitFor(true);
    check('page shows the change after revalidate', p.hasNew === true, `${p.status} after ${Date.now() - t0} ms (first request after revalidate: ${ms} ms) ${p.cache}`);
    check('approval intact: still public while changed', (await d1('SELECT COUNT(*) AS n FROM public_products WHERE id = ?', [row.id]))[0].n === 1);
  } finally {
    await d1('UPDATE products SET is_new = ? WHERE id = ?', [original, row.id]);
    const [restored] = await d1('SELECT is_new FROM products WHERE id = ?', [row.id]);
    check('original value restored in D1', restored.is_new === original, `is_new=${restored.is_new}`);
    const r = await cmsRevalidate(['products', `product:${slug}`], { reason: 'flow-restore' });
    check('revalidate after restore -> 200', r.status === 200, `status ${r.status}`);
    const { p } = await waitFor(false);
    check('page back to the original after revalidate', p.hasNew === false, `${p.status} ${p.cache}`);
    check('public product count unchanged', (await d1('SELECT COUNT(*) AS n FROM public_products'))[0].n === publicBefore);
  }
}

/** Regeneration after revalidate on the Workers Free 10 ms CPU limit: count 503 / error 1102. */
async function stepLoop() {
  const count = Number(opt('count', '10'));
  const pace = Number(opt('pace', '8')) * 1000;
  console.log(`\n== regeneration after revalidate, ${count} rounds, ${pace / 1000} s apart ==`);
  const slug = await publicProduct();
  const paths = [`/en/products/${slug}`, `/is/vorur/${slug}`, '/is', '/en'];
  const rows = [];
  for (let i = 0; i < count; i++) {
    const r = await cmsRevalidate(['products', `product:${slug}`, 'pages'], { reason: `loop-${i}` });
    const hits = [];
    for (const p of paths) {
      const v = await page(p);
      hits.push({ path: p, status: v.status, ms: v.ms, cache: v.cache, err1102: /error code: 1102|Worker exceeded resource limits/i.test(v.text) });
    }
    rows.push({ round: i + 1, revalidate: r.status, hits });
    console.log(`round ${i + 1}: revalidate ${r.status}; ${hits.map((h) => `${h.path.slice(0, 14)}=${h.status}${h.err1102 ? '(1102)' : ''}/${h.ms}ms`).join('  ')}`);
    if (i < count - 1) await sleep(pace);
  }
  const all = rows.flatMap((r) => r.hits);
  const failed = all.filter((h) => h.status >= 500 || h.err1102);
  const revFailed = rows.filter((r) => r.revalidate !== 200);
  console.log(`regenerating requests: ${all.length}, 5xx/1102: ${failed.length} (${((failed.length / all.length) * 100).toFixed(1)} %); revalidate calls failed: ${revFailed.length}/${rows.length}`);
  for (const h of failed) console.log(`  failed: ${h.path} -> ${h.status}${h.err1102 ? ' (1102)' : ''}`);
  check('every revalidate call answered 200', revFailed.length === 0);
}

const table = { signed: stepSigned, negative: stepNegative, preview: stepPreview, flow: stepFlow, loop: stepLoop };
console.log(`check-revalidate against ${BASE}`);
for (const s of steps) {
  if (!table[s]) throw new Error(`unknown step ${s}`);
  await table[s]();
}
const failed = results.filter((r) => !r).length;
console.log(`\n${results.length - failed}/${results.length} checks passed`);
process.exit(failed ? 1 : 0);
