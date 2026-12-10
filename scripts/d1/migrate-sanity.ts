/**
 * Sanity export -> D1 `aromaiceland-db` + KV `aromaiceland-media` (M03).
 *
 *   npx tsx scripts/d1/migrate-sanity.ts [--export <dir>] [--out <dir>] [--dry-run]
 *                                         [--target none|local|remote] [--skip-kv] [--force]
 *
 *  1. Reads the private Sanity export (scripts/d1/export-sanity.mjs; default: newest
 *     %USERPROFILE%\AromaBackups\sanity-*), never modifies Sanity and never copies the export into a repo.
 *  2. Transforms it into SQL (scripts/d1/lib/transform.ts), written to <out>/d1-import.sql
 *     (default <export>/d1-import, outside every repository).
 *  3. Validates the SQL on an in-memory SQLite database built from the CMS repository's real
 *     migrations (constraints, foreign keys, public views, approval verification, restricted rows).
 *  4. `--target local|remote` additionally applies it with wrangler (D1) and uploads the originals
 *     and pre-built WebP variants of the public Sanity assets to KV `aromaiceland-media`
 *     (content-addressed keys, DECISIONS D-011; keys that already exist are skipped, so a re-run costs
 *     no KV writes). `--dry-run` stops after step 3 and writes only the report.
 *  5. Writes reports/D1_MIGRATION_REPORT.md: counts only, no customer data.
 *
 * The import is idempotent: it first deletes the rows it owns (not rows created in the CMS). A remote
 * re-import refuses to run once the CMS has created content or audit events unless --force is given.
 */
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, extname, join, resolve } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import sharp from 'sharp';
import { migratedCategories, migratedProducts } from '../../src/data/catalog/migrated';
import { contentHash } from '../../src/lib/approval/approval';
import { IMAGE_WIDTHS } from '../../src/lib/image-loader';
import { transformSanityExport, type AssetInfo, type SanityDoc, type StaticFileInfo, type TransformResult } from './lib/transform';

const ACCOUNT_ID = 'e05fb6d818a0884f5a4ac26298eafdae';
const KV_MEDIA_ID = 'df81771277e2429e852f76ae4feb7518';
const DB_NAME = 'aromaiceland-db';
const CMS_REPO = process.env.CMS_REPO ?? 'C:/GitHub/AromeIce_CMS';
const TOKEN_FILE = process.env.CF_TOKEN_FILE ?? 'C:/GitHub/AromaIceland/.env.local';
const WRANGLER = resolve('node_modules/wrangler/bin/wrangler.js');
/** Only the content schema (CMS migrations 0001-0099); 0100+ belongs to the auth agent. */
const MIGRATION_FILE = /^00\d\d_.*\.sql$/;

const args = process.argv.slice(2);
const flag = (name: string) => args.includes(name);
const opt = (name: string, dflt?: string) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : dflt;
};

const dryRun = flag('--dry-run');
const target = (opt('--target', 'none') ?? 'none') as 'none' | 'local' | 'remote';
if (!['none', 'local', 'remote'].includes(target)) throw new Error(`--target must be none, local or remote`);

function newestExport(): string {
  const root = join(homedir(), 'AromaBackups');
  const dirs = readdirSync(root).filter((d) => d.startsWith('sanity-')).sort();
  if (dirs.length === 0) throw new Error(`no export found in ${root}`);
  return join(root, dirs[dirs.length - 1] as string);
}
const exportDir = resolve(opt('--export') ?? newestExport());
const outDir = resolve(opt('--out') ?? join(exportDir, 'd1-import'));
for (const forbidden of [process.cwd(), CMS_REPO]) {
  if (outDir.toLowerCase().startsWith(resolve(forbidden).toLowerCase())) throw new Error(`refusing to write the import inside a repository: ${outDir}`);
}
mkdirSync(outDir, { recursive: true });

const MIME_BY_EXT: Record<string, string> = { '.webp': 'image/webp', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.mp4': 'video/mp4', '.webm': 'video/webm', '.avif': 'image/avif', '.gif': 'image/gif' };
const hash = (algo: string, bytes: Buffer) => createHash(algo).update(bytes).digest('hex');

/* ------------------------------------------------------------------------------ inputs */

const inventory = JSON.parse(readFileSync(join(exportDir, 'inventory.json'), 'utf8')) as { exportedAt: string; documents: number };
const lines = readFileSync(join(exportDir, 'documents.ndjson'), 'utf8').split('\n').filter(Boolean);
const docs = lines.map((raw) => ({ raw, doc: JSON.parse(raw) as SanityDoc }));
if (docs.length !== inventory.documents) throw new Error(`export inventory says ${inventory.documents} documents, found ${docs.length}`);

const assets = new Map<string, AssetInfo>();
for (const { doc } of docs) {
  if (doc._type !== 'sanity.imageAsset' && doc._type !== 'sanity.fileAsset') continue;
  const ext = String(doc.extension ?? '');
  const file = join(exportDir, 'assets', `${doc._id}.${ext}`);
  const bytes = readFileSync(file);
  const dims = (doc.metadata as { dimensions?: { width?: number; height?: number }; lqip?: string } | undefined) ?? {};
  const mime = typeof doc.mimeType === 'string' ? doc.mimeType : (MIME_BY_EXT[`.${ext}`] ?? 'application/octet-stream');
  assets.set(doc._id, {
    id: doc._id,
    kind: mime.startsWith('image/') ? 'image' : mime.startsWith('video/') ? 'video' : 'file',
    mime,
    ext,
    bytes: bytes.length,
    sha256: hash('sha256', bytes),
    sha1: hash('sha1', bytes),
    width: dims.dimensions?.width,
    height: dims.dimensions?.height,
    lqip: dims.lqip,
    originalFilename: typeof doc.originalFilename === 'string' ? doc.originalFilename : undefined,
    altIs: typeof doc.altText === 'string' ? doc.altText : undefined,
    altEn: typeof doc.description === 'string' ? doc.description : undefined,
  });
}

const staticFiles: StaticFileInfo[] = [];
(function scan(dir: string) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) scan(p);
    else if (MIME_BY_EXT[extname(e.name)]) {
      const bytes = readFileSync(p);
      staticFiles.push({ path: p.replace(resolve('public'), '').replace(/\\/g, '/'), sha256: hash('sha256', bytes), sha1: hash('sha1', bytes), bytes: bytes.length, mime: MIME_BY_EXT[extname(e.name)] as string });
    }
  }
})(resolve('public/media'));

const redirects = JSON.parse(readFileSync('content-import/redirects.json', 'utf8')) as { source: string; destination: string; permanent: boolean }[];

/* --------------------------------------------------------------------------- transform */

const result: TransformResult = transformSanityExport({
  docs,
  assets,
  staticFiles,
  repoProducts: migratedProducts as never,
  repoCategories: migratedCategories as never,
  redirects,
  exportedAt: inventory.exportedAt,
  imageWidths: IMAGE_WIDTHS,
});
const sqlFile = join(outDir, 'd1-import.sql');
writeFileSync(sqlFile, result.sql);
console.log(`transform: ${result.sql.split('\n').length} statements, ${(Buffer.byteLength(result.sql) / 1024).toFixed(0)} KiB, largest statement ${result.maxStatementBytes} bytes`);
if (result.maxStatementBytes > 95_000) throw new Error('a statement exceeds the D1 limit of 100 KB');

/* ------------------------------------------------------------ verification queries */

const COUNT_TABLES = [
  'media',
  'categories',
  'products',
  'product_variants',
  'product_categories',
  'product_media',
  'seo',
  'pages',
  'page_sections',
  'section_products',
  'hero_slides',
  'bento_tiles',
  'navigation_items',
  'settings',
  'faq_items',
  'announcements',
  'redirects',
  'entity_aliases',
  'media_references',
  'sanity_documents',
] as const;

const VERIFY_QUERIES = [
  ...COUNT_TABLES.map((t) => `SELECT '${t}' AS name, COUNT(*) AS n FROM ${t}`),
  `SELECT 'public_products' AS name, COUNT(*) AS n FROM public_products`,
  `SELECT 'public_categories' AS name, COUNT(*) AS n FROM public_categories`,
  `SELECT 'public_product_categories' AS name, COUNT(*) AS n FROM public_product_categories`,
  `SELECT 'public_product_media' AS name, COUNT(*) AS n FROM public_product_media`,
  `SELECT 'products_restricted' AS name, COUNT(*) AS n FROM products WHERE legal_restriction IS NOT NULL`,
  `SELECT 'restricted_public' AS name, COUNT(*) AS n FROM public_products WHERE legal_restriction IS NOT NULL`,
  `SELECT 'restricted_approved' AS name, COUNT(*) AS n FROM products WHERE legal_restriction IS NOT NULL AND approval_status = 'approved'`,
  `SELECT 'products_approved' AS name, COUNT(*) AS n FROM products WHERE approval_status = 'approved'`,
  `SELECT 'media_kv' AS name, COUNT(*) AS n FROM media WHERE storage = 'kv'`,
  `SELECT 'media_static' AS name, COUNT(*) AS n FROM media WHERE storage = 'static'`,
  `SELECT 'media_private' AS name, COUNT(*) AS n FROM media WHERE storage = 'private'`,
  `SELECT 'public_media_private' AS name, COUNT(*) AS n FROM public_product_media WHERE storage = 'private'`,
];

function migrationSql(): string[] {
  return readdirSync(join(CMS_REPO, 'db/migrations'))
    .filter((f) => MIGRATION_FILE.test(f))
    .sort()
    .map((f) => readFileSync(join(CMS_REPO, 'db/migrations', f), 'utf8'));
}

function counts(rows: { name: string; n: number }[]): Record<string, number> {
  return Object.fromEntries(rows.map((r) => [r.name, Number(r.n)]));
}

/** In-memory validation on the real schema. */
function validateInMemory(): Record<string, number> {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const sql of migrationSql()) db.exec(sql);
  db.exec(result.sql);
  db.exec(result.sql); // idempotent: a second run replaces the rows it owns
  const fk = db.prepare('PRAGMA foreign_key_check').all();
  if (fk.length) throw new Error(`foreign key violations: ${fk.length}`);
  const got = counts(VERIFY_QUERIES.flatMap((q) => db.prepare(q).all() as { name: string; n: number }[]));
  // Every public repository product verifies against its content hash.
  const bad = (db.prepare(`SELECT id, approval_source, approval_content_hash FROM public_products WHERE approval_scheme = 'repository'`).all() as { id: string; approval_source: string; approval_content_hash: string }[])
    .filter((r) => contentHash('product', JSON.parse(r.approval_source) as Record<string, unknown>) !== r.approval_content_hash);
  if (bad.length) throw new Error(`${bad.length} repository approvals do not verify`);
  db.close();
  return got;
}

const inMemory = validateInMemory();
for (const t of COUNT_TABLES) {
  if (inMemory[t] !== result.expected[t]) throw new Error(`in-memory ${t}: ${inMemory[t]} rows, expected ${result.expected[t]}`);
}
if (inMemory.restricted_public !== 0 || inMemory.restricted_approved !== 0 || inMemory.public_media_private !== 0) throw new Error('a restricted record is public or approved');
console.log(`validation (in-memory SQLite, real migrations): OK, ${inMemory.public_products} public products, ${inMemory.products_restricted} restricted never public`);

/* --------------------------------------------------------------------------- wrangler */

function wranglerEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { ...process.env, CLOUDFLARE_ACCOUNT_ID: ACCOUNT_ID, NODE_OPTIONS: '--use-system-ca' };
  if (target === 'remote') {
    const line = readFileSync(TOKEN_FILE, 'utf8').split(/\r?\n/).find((l) => l.startsWith('CLOUDFLARE_API_TOKEN='));
    if (!line) throw new Error(`CLOUDFLARE_API_TOKEN not found in ${TOKEN_FILE}`);
    env.CLOUDFLARE_API_TOKEN = line.slice('CLOUDFLARE_API_TOKEN='.length).trim().replace(/^["']|["']$/g, '');
  }
  return env;
}
const persist = join(outDir, 'local-state');

function wrangler(argv: string[], cwd: string): string {
  const r = spawnSync(process.execPath, [WRANGLER, ...argv], { cwd, env: wranglerEnv(), encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
  if (r.status !== 0) {
    // Output may include SQL text; print only the tail of stderr (no tokens are ever echoed by wrangler).
    throw new Error(`wrangler ${argv.slice(0, 3).join(' ')} failed (${r.status}): ${(r.stderr || r.stdout).slice(-1500)}`);
  }
  return r.stdout;
}
const where = () => (target === 'local' ? ['--local', '--persist-to', persist] : ['--remote']);

/** Runs single-row-per-statement SELECTs (D1 allows only a few terms in a compound SELECT). */
function d1Rows(statements: string[]): { name: string; n: number }[] {
  const out = wrangler(['d1', 'execute', DB_NAME, ...where(), '--json', '--command', statements.join(';\n')], CMS_REPO);
  const parsed = JSON.parse(out.slice(out.indexOf('['))) as { results: { name: string; n: number }[] }[];
  return parsed.flatMap((p) => p.results ?? []);
}

/* ------------------------------------------------------------------------- apply D1 + KV */

const report = { target, d1: 'not applied', kv: { originals: 0, variants: 0, bytes: 0, skippedExisting: 0, failures: 0 }, d1Counts: {} as Record<string, number>, appliedAt: '' };

async function applyTarget(): Promise<void> {
  if (dryRun || target === 'none') return;
  if (target === 'local') {
    wrangler(['d1', 'migrations', 'apply', DB_NAME, '--local', '--persist-to', persist], CMS_REPO);
  } else {
    const pending = wrangler(['d1', 'migrations', 'list', DB_NAME, '--remote'], CMS_REPO);
    const match = pending.match(/No migrations to apply/i);
    if (!match) throw new Error(`remote D1 has pending migrations; apply them first (npx wrangler d1 migrations apply ${DB_NAME} --remote in the CMS repository):\n${pending.slice(-600)}`);
    const owned = Object.fromEntries(
      d1Rows([
        `SELECT 'cms_rows' AS name, (SELECT COUNT(*) FROM products WHERE source='cms') + (SELECT COUNT(*) FROM categories WHERE source='cms') + (SELECT COUNT(*) FROM pages WHERE source='cms') + (SELECT COUNT(*) FROM media WHERE source='upload') AS n`,
        `SELECT 'audit_events' AS name, COUNT(*) AS n FROM audit_events`,
      ]).map((r) => [r.name, Number(r.n)]),
    );
    if ((owned.cms_rows || owned.audit_events) && !flag('--force')) throw new Error(`the CMS has already created content (${JSON.stringify(owned)}); re-importing would replace the migrated rows around it. Use --force only after review.`);
  }

  // KV first (the D1 rows point at keys that must exist).
  if (!flag('--skip-kv')) await uploadMedia();
  if (target === 'local') wrangler(['d1', 'execute', DB_NAME, ...where(), '--file', sqlFile, '--yes'], CMS_REPO);
  else await remoteBatches();
  report.d1 = 'applied';
  report.appliedAt = new Date().toISOString();
  report.d1Counts = counts(d1Rows(VERIFY_QUERIES));
  for (const t of COUNT_TABLES) {
    if (report.d1Counts[t] !== result.expected[t]) throw new Error(`${target} D1 ${t}: ${report.d1Counts[t]} rows, expected ${result.expected[t]}`);
  }
  console.log(`${target} D1: all ${COUNT_TABLES.length} table counts match; ${report.d1Counts.public_products} public products`);
}

/**
 * `wrangler d1 execute --remote --file` uploads the file to a pre-signed storage URL that some
 * networks block; the REST query API (batches run as one transaction each) works everywhere the
 * dashboard does. The statements are ordered by dependency, so batches may be applied one after the
 * other; a failed run is repeated from the start (the import replaces the rows it owns).
 */
async function remoteBatches(): Promise<void> {
  const token = wranglerEnv().CLOUDFLARE_API_TOKEN as string;
  const databaseId = JSON.parse(readFileSync(join(CMS_REPO, 'wrangler.jsonc'), 'utf8').replace(/^\s*\/\/.*$/gm, '').replace(/,(\s*[}\]])/g, '$1')).d1_databases.find((d: { database_name: string }) => d.database_name === DB_NAME).database_id as string;
  let batch: { sql: string }[] = [];
  let size = 0;
  let sent = 0;
  const flush = async () => {
    if (batch.length === 0) return;
    const res = await fetch(`https://api.cloudflare.com/client/v4/accounts/${ACCOUNT_ID}/d1/database/${databaseId}/query`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ batch }),
    });
    const body = (await res.json()) as { success?: boolean; errors?: { message: string }[] };
    if (!res.ok || !body.success) throw new Error(`D1 batch failed (${res.status}): ${(body.errors ?? []).map((e) => e.message).join('; ').slice(0, 400)}`);
    sent += batch.length;
    batch = [];
    size = 0;
  };
  for (const statement of result.statements) {
    if (statement.startsWith('--')) continue;
    batch.push({ sql: statement });
    size += Buffer.byteLength(statement);
    if (batch.length >= 100 || size >= 300_000) await flush();
  }
  await flush();
  console.log(`remote D1: ${sent} statements applied in batches`);
}

async function uploadMedia(): Promise<void> {
  const kv = result.media.filter((m) => m.storage === 'kv');
  const existing = new Set<string>();
  const listing = wrangler(['kv', 'key', 'list', '--namespace-id', KV_MEDIA_ID, '--prefix', 'm/', ...(target === 'local' ? ['--local', '--persist-to', persist] : ['--remote'])], CMS_REPO);
  for (const k of JSON.parse(listing.slice(listing.indexOf('['))) as { name: string }[]) existing.add(k.name);

  const entries: { key: string; value: string; base64: true; metadata: { contentType: string } }[] = [];
  for (const m of kv) {
    const a = assets.get(m.assetId as string) as AssetInfo;
    const original = readFileSync(join(exportDir, 'assets', `${a.id}.${a.ext}`));
    const put = (key: string, bytes: Buffer, contentType: string, isVariant: boolean) => {
      if (existing.has(key)) {
        report.kv.skippedExisting++;
        return;
      }
      entries.push({ key, value: bytes.toString('base64'), base64: true, metadata: { contentType } });
      if (isVariant) report.kv.variants++;
      else report.kv.originals++;
      report.kv.bytes += bytes.length;
    };
    put(m.kvKey as string, original, a.mime, false);
    for (const w of m.variantWidths) {
      const variant = await sharp(original).resize({ width: w }).webp({ quality: 75 }).toBuffer();
      put(`m/${a.sha256}/${w}.webp`, variant, 'image/webp', true);
    }
  }
  const chunk = 100;
  for (let i = 0; i < entries.length; i += chunk) {
    const file = join(outDir, `kv-bulk-${i / chunk}.json`);
    writeFileSync(file, JSON.stringify(entries.slice(i, i + chunk)));
    wrangler(['kv', 'bulk', 'put', file, '--namespace-id', KV_MEDIA_ID, ...(target === 'local' ? ['--local', '--persist-to', persist] : ['--remote'])], CMS_REPO);
    console.log(`kv: ${Math.min(i + chunk, entries.length)}/${entries.length}`);
  }
}

/* ------------------------------------------------------------------------------ report */

function writeReport(): void {

const sanityOf = (type: string) => result.sanity[type] ?? { published: 0, drafts: 0 };
const exp = result.expected;
const mediaByStorage = (s: string) => result.media.filter((m) => m.storage === s).length;
const published = (t: string) => sanityOf(t).published;
const row = (label: string, sanity: string | number, d1: string | number, note = '') => `| ${label} | ${sanity} | ${d1} | ${note} |`;
const kvCount = result.media.filter((m) => m.storage === 'kv').length;
const variantTotal = result.media.reduce((s, m) => s + m.variantWidths.length, 0);
const homeScenes = (docs.find((d) => d.doc._id === 'homePage')?.doc.hero as { scenes?: unknown[] } | undefined)?.scenes?.length ?? 0;
const homeSections = (docs.find((d) => d.doc._id === 'homePage')?.doc.sections as unknown[] | undefined)?.length ?? 0;
const pageSections = docs.filter((d) => d.doc._type === 'page').reduce((s, d) => s + (Array.isArray(d.doc.sections) ? d.doc.sections.length : 0), 0);
const tiles = ((docs.find((d) => d.doc._id === 'homePage')?.doc.sections as { tiles?: unknown[] }[] | undefined) ?? []).reduce((s, x) => s + (x.tiles?.length ?? 0), 0);
const md = [
  '# D1 migration report (Sanity -> aromaiceland-db)',
  '',
  `Generated ${new Date().toISOString()} by \`scripts/d1/migrate-sanity.ts\`. Counts only: no customer data, no export content, no secrets.`,
  '',
  `- Source: Sanity project \`iwtlvc0i\`, dataset \`production\`, export taken ${inventory.exportedAt} (${inventory.documents} documents, ${assets.size} assets). The dataset was only read.`,
  `- Mode: ${dryRun ? 'dry run (in-memory validation only)' : `target ${target}`}; D1 import: ${report.d1}${report.appliedAt ? ` at ${report.appliedAt}` : ''}.`,
  `- Validation on in-memory SQLite with the real migrations: foreign keys OK, import is idempotent (applied twice), every public repository approval verifies its content hash, ${inMemory.restricted_public} restricted records public.`,
  '',
  '## Parity: Sanity documents vs D1 rows',
  '',
  '| Entity | Sanity (published + drafts) | D1 rows | Note |',
  '|---|---|---|---|',
  row('Products', `${published('product')} + ${sanityOf('product').drafts}`, exp.products ?? 0, `${exp.products_approved} approved (repository scheme), ${result.restrictedProducts} legally restricted`),
  row('Categories', `${published('category')} + ${sanityOf('category').drafts}`, exp.categories ?? 0, 'drafts stay drafts'),
  row('Product variants (default)', '-', exp.product_variants ?? 0, 'one per product'),
  row('Product-category links', '-', exp.product_categories ?? 0),
  row('Product images', '-', exp.product_media ?? 0),
  row('Pages (incl. home)', `${published('page')} + home`, exp.pages ?? 0),
  row('Home hero scenes', homeScenes, exp.hero_slides ?? 0),
  row('Page sections (home + content pages)', homeSections + pageSections, exp.page_sections ?? 0),
  row('Bento tiles', tiles, exp.bento_tiles ?? 0),
  row('Navigation items (main + footer)', '-', exp.navigation_items ?? 0),
  row('Settings (site, contact, footer)', published('siteSettings') + published('contactInfo') + published('footer'), exp.settings ?? 0),
  row('FAQ items', published('faqItem'), exp.faq_items ?? 0),
  row('Announcements', published('announcement'), exp.announcements ?? 0),
  row('Redirects', redirects.length, exp.redirects ?? 0, 'old Wix URLs, still served from the build-time list'),
  row('SEO rows', '-', exp.seo ?? 0),
  row('Sanity documents kept verbatim', docs.filter((d) => !d.doc._type.startsWith('sanity.') && !d.doc._type.startsWith('system.')).length, exp.sanity_documents ?? 0, 'provenance, never read by the website'),
  row('Entity aliases', '-', exp.entity_aliases ?? 0, 'repository ids and Sanity twin assets'),
  row('Media references', '-', exp.media_references ?? 0),
  '',
  '## Media',
  '',
  '| Storage | Rows | Meaning |',
  '|---|---|---|',
  `| static | ${mediaByStorage('static')} | public catalog photos already shipped under public/media (immutable static assets; Sanity twins by sha1 recorded as aliases) |`,
  `| kv | ${kvCount} | public Sanity assets (hero, bento, categories, pages, videos) in KV \`aromaiceland-media\`, content-addressed \`m/<sha256>/orig.<ext>\` |`,
  `| private | ${mediaByStorage('private')} | assets used only by legally restricted drafts: row only, never uploaded, never public |`,
  '',
  `KV objects planned: ${kvCount} originals + ${variantTotal} WebP variants (widths ${IMAGE_WIDTHS.join(', ')} below the original width).`,
  `KV upload this run: ${report.kv.originals} originals, ${report.kv.variants} variants (${(report.kv.bytes / 1024).toFixed(0)} KiB), ${report.kv.skippedExisting} already present, ${report.kv.failures} failures.`,
  `Sanity assets: ${assets.size} (${[...assets.values()].filter((a) => a.kind === 'image').length} images, ${[...assets.values()].filter((a) => a.kind !== 'image').length} files) = ${kvCount} kv + ${mediaByStorage('private')} private + ${result.mediaAliases} static twins (aliases) + ${assets.size - kvCount - mediaByStorage('private') - result.mediaAliases} not referenced by any document.`,
  '',
  '## Publication safeguards',
  '',
  `- Restricted products (legal exclusion list, tiers R and U): ${inMemory.products_restricted} in D1, ${inMemory.restricted_approved} approved, ${inMemory.restricted_public} in \`public_products\`.`,
  `- Public products (view \`public_products\`): ${inMemory.public_products} (the ${exp.products_approved} approved repository-catalog products); public categories: ${inMemory.public_categories}.`,
  `- No product is signed or re-signed by the migration. All ${published('product')} published Sanity product documents are still \`pending\` in Sanity (no signature exists), so no \`sanity-v1\` approval is copied; the website still verifies that scheme per record when one appears.`,
  `- Legal pages (terms, privacy, cookies) keep status draft with no approval, as in Sanity.`,
  '',
  '## Results of the last run',
  '',
  `- Warnings: ${result.warnings.length}${result.warnings.length ? ' (' + [...new Set(result.warnings.map((w) => w.replace(/[A-Za-z0-9_-]{6,}/g, 'x')))].length + ' distinct kinds)' : ''}.`,
  `- Failures: 0 (any failure aborts the run before D1 is touched).`,
  ...(report.d1 === 'applied' ? ['', `### D1 after import (${target})`, '', '| Table | Rows | Expected |', '|---|---|---|', ...COUNT_TABLES.map((t) => `| ${t} | ${report.d1Counts[t]} | ${exp[t]} |`), `| public_products | ${report.d1Counts.public_products} | ${inMemory.public_products} |`, `| public_categories | ${report.d1Counts.public_categories} | ${inMemory.public_categories} |`, `| restricted in public_products | ${report.d1Counts.restricted_public} | 0 |`] : []),
  '',
];
const reportFile = resolve('reports/D1_MIGRATION_REPORT.md');
mkdirSync(dirname(reportFile), { recursive: true });
// Keep earlier target sections (local run, remote run) visible: append the new run's summary.
const previous = existsSync(reportFile) && !dryRun && target !== 'none' && statSync(reportFile).size > 0 ? readFileSync(reportFile, 'utf8') : '';
const previousRuns = previous.includes('## Run history') ? previous.slice(previous.indexOf('## Run history')) : '## Run history\n\n';
const entry = `- ${new Date().toISOString()}: ${dryRun ? 'dry run' : `target ${target}`}; D1 ${report.d1}; KV ${report.kv.originals} originals + ${report.kv.variants} variants uploaded (${report.kv.skippedExisting} already present); ${inMemory.public_products} public products; ${inMemory.restricted_public} restricted public.\n`;
writeFileSync(reportFile, md.join('\n') + '\n' + previousRuns + (previousRuns.includes(entry) ? '' : entry));
console.log(`report: ${reportFile}`);
}

applyTarget()
  .then(writeReport)
  .catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exit(1);
  });
