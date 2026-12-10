#!/usr/bin/env node
/**
 * M03.1 – Full, READ-ONLY export of the Sanity dataset to a private folder outside every git repo.
 *
 *   node --env-file=C:\GitHub\AromaIceland\.env.local --use-system-ca scripts/d1/export-sanity.mjs [--out <dir>]
 *
 * Writes <out>/documents.ndjson (every document incl. drafts and versions, via the export API),
 * <out>/assets/<assetId>.<ext> (every sanity.imageAsset / sanity.fileAsset original, byte-exact via
 * `?dlRaw=true` and verified against the asset document's size and sha1hash),
 * <out>/inventory.json (counts per _type, published vs drafts, asset count/bytes) and
 * <out>/MANIFEST.sha256 (sha256 of every file, `sha256sum -c` compatible).
 *
 * Only GET requests are made. The token (SANITY_API_WRITE_TOKEN, used for draft access) is read
 * from the environment and never printed. Default <out>: %USERPROFILE%\AromaBackups\sanity-<timestamp>.
 */
import { createHash } from 'node:crypto';
import { createWriteStream, mkdirSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, relative } from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const token = process.env.SANITY_API_WRITE_TOKEN;
if (!token) {
  console.error('SANITY_API_WRITE_TOKEN is not set (run with --env-file).');
  process.exit(1);
}
const argOut = process.argv.indexOf('--out');
const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\..+/, 'Z');
const out = argOut > 0 ? process.argv[argOut + 1] : join(homedir(), 'AromaBackups', `sanity-${stamp}`);
for (const repo of ['GitHub']) {
  if (out.replace(/\\/g, '/').toLowerCase().includes(`/${repo.toLowerCase()}/`)) {
    console.error(`Refusing to export inside a repository folder: ${out}`);
    process.exit(1);
  }
}
mkdirSync(join(out, 'assets'), { recursive: true });

const auth = { Authorization: `Bearer ${token}` };

async function get(url, init = {}) {
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { ...auth, ...(init.headers || {}) } });
    if (res.ok) return res;
    if (attempt >= 4 || res.status < 500) throw new Error(`GET ${url.replace(/\?.*/, '')} -> ${res.status}`);
    await new Promise((r) => setTimeout(r, 1000 * attempt));
  }
}

// 1. Documents (export API streams every document, drafts included with a token).
const exportUrl = `https://${projectId}.api.sanity.io/v2021-06-07/data/export/${dataset}`;
const docsPath = join(out, 'documents.ndjson');
const res = await get(exportUrl);
await pipeline(Readable.fromWeb(res.body), createWriteStream(docsPath));
const docs = readFileSync(docsPath, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
console.log(`documents: ${docs.length}`);

// 2. Assets (originals; the asset document's url points at the original file).
const assets = docs.filter((d) => d._type === 'sanity.imageAsset' || d._type === 'sanity.fileAsset');
let bytes = 0;
let i = 0;
const failed = [];
for (const a of assets) {
  i++;
  const ext = a.extension || (a.url || '').split('.').pop() || 'bin';
  const file = join(out, 'assets', `${a._id}.${ext}`);
  try {
    // dlRaw=true (authenticated) returns the byte-exact original; without it the image CDN may
    // re-encode (e.g. WebP -> JPEG for clients that do not advertise WebP support).
    const r = await get(`${a.url}?dlRaw=true`);
    await pipeline(Readable.fromWeb(r.body), createWriteStream(file));
    const buf = readFileSync(file);
    const size = buf.length;
    if (typeof a.size === 'number' && a.size !== size) failed.push(`${a._id}: size ${size} != ${a.size}`);
    if (a.sha1hash && createHash('sha1').update(buf).digest('hex') !== a.sha1hash) failed.push(`${a._id}: sha1 mismatch`);
    bytes += size;
  } catch (e) {
    failed.push(`${a._id}: ${e.message}`);
  }
  if (i % 25 === 0) console.log(`assets ${i}/${assets.length}`);
}

// 3. Inventory.
const byType = {};
for (const d of docs) {
  const t = d._type;
  byType[t] ??= { published: 0, drafts: 0, versions: 0 };
  if (d._id.startsWith('drafts.')) byType[t].drafts++;
  else if (d._id.startsWith('versions.')) byType[t].versions++;
  else byType[t].published++;
}
const inventory = {
  projectId,
  dataset,
  exportedAt: new Date().toISOString(),
  documents: docs.length,
  byType,
  assets: {
    images: assets.filter((a) => a._type === 'sanity.imageAsset').length,
    files: assets.filter((a) => a._type === 'sanity.fileAsset').length,
    bytesDownloaded: bytes,
    bytesDeclared: assets.reduce((s, a) => s + (a.size || 0), 0),
    failed,
  },
};
writeFileSync(join(out, 'inventory.json'), JSON.stringify(inventory, null, 2));

// 4. Manifest.
const lines = [];
const walk = (dir) => {
  for (const e of readdirSync(dir, { withFileTypes: true }).sort((x, y) => x.name.localeCompare(y.name))) {
    const p = join(dir, e.name);
    if (e.isDirectory()) walk(p);
    else if (e.name !== 'MANIFEST.sha256') lines.push(`${createHash('sha256').update(readFileSync(p)).digest('hex')}  ${relative(out, p).replace(/\\/g, '/')}`);
  }
};
walk(out);
writeFileSync(join(out, 'MANIFEST.sha256'), lines.join('\n') + '\n');
console.log(JSON.stringify({ out, ...inventory, assets: { ...inventory.assets, failed: failed.length } }, null, 2));
if (failed.length) {
  console.error('FAILED assets:\n' + failed.join('\n'));
  process.exit(2);
}
