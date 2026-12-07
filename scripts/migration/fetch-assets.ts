/**
 * Download owner-authorized public images from the old site at original quality.
 *
 * Reads a plain list of Wix media ids (one per line, `#` comments allowed),
 * downloads each original (no Wix transform), verifies it decodes, and writes a
 * manifest with SHA-256, dimensions, format and the source URL. Files that hash
 * identically are stored once (duplicates are recorded, not re-saved).
 *
 * Read-only towards the old site, one request at a time with a delay.
 *
 *   npx tsx scripts/migration/fetch-assets.ts --list <ids.txt> --out content-import/raw/media
 */
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const args = process.argv.slice(2);
const arg = (name: string, fallback?: string) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : fallback;
};

const list = arg('list');
const outDir = arg('out', 'content-import/raw/media')!;
const delayMs = Number(arg('delay', '800'));
if (!list) {
  console.error('Usage: fetch-assets.ts --list <ids.txt> [--out dir] [--delay ms]');
  process.exit(2);
}

const MEDIA_BASE = 'https://static.wixstatic.com/media/';
const UA = 'Mozilla/5.0 (compatible; AromaIcelandMigration/1.0; owner-authorized)';

export interface AssetRecord {
  mediaId: string;
  sourceUrl: string;
  status: 'ok' | 'duplicate' | 'failed';
  file?: string;
  sha256?: string;
  bytes?: number;
  format?: string;
  width?: number;
  height?: number;
  duplicateOf?: string;
  error?: string;
}

async function main() {
  fs.mkdirSync(outDir, { recursive: true });
  const manifestPath = path.join(outDir, 'manifest.json');
  const previous: AssetRecord[] = fs.existsSync(manifestPath) ? JSON.parse(fs.readFileSync(manifestPath, 'utf8')) : [];
  const byId = new Map(previous.map((r) => [r.mediaId, r]));
  const byHash = new Map(previous.filter((r) => r.status === 'ok').map((r) => [r.sha256!, r.mediaId]));

  const ids = fs
    .readFileSync(list!, 'utf8')
    .split(/\r?\n/)
    .map((l) => l.replace(/#.*/, '').trim())
    .filter(Boolean);

  for (const mediaId of [...new Set(ids)]) {
    const done = byId.get(mediaId);
    if (done && done.status !== 'failed') continue;
    const sourceUrl = MEDIA_BASE + mediaId;
    const rec: AssetRecord = { mediaId, sourceUrl, status: 'failed' };
    try {
      const res = await fetch(sourceUrl, { headers: { 'user-agent': UA } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      const meta = await sharp(buf, { animated: true }).metadata(); // throws on corrupt data
      const sha256 = createHash('sha256').update(buf).digest('hex');
      Object.assign(rec, { sha256, bytes: buf.length, format: meta.format, width: meta.width, height: meta.pageHeight ?? meta.height });
      const dup = byHash.get(sha256);
      if (dup) {
        Object.assign(rec, { status: 'duplicate', duplicateOf: dup });
      } else {
        const file = mediaId.replace(/~mv2/, '');
        fs.writeFileSync(path.join(outDir, file), buf);
        Object.assign(rec, { status: 'ok', file });
        byHash.set(sha256, mediaId);
      }
    } catch (error) {
      rec.error = String(error instanceof Error ? error.message : error);
    }
    byId.set(mediaId, rec);
    console.log(`${rec.status.padEnd(9)} ${mediaId}${rec.width ? ` ${rec.width}x${rec.height}` : ''}${rec.error ? ` ${rec.error}` : ''}`);
    await new Promise((r) => setTimeout(r, delayMs));
  }

  const records = [...byId.values()];
  fs.writeFileSync(manifestPath, JSON.stringify(records, null, 2));
  const count = (s: AssetRecord['status']) => records.filter((r) => r.status === s).length;
  console.log(`\n${records.length} assets: ${count('ok')} ok, ${count('duplicate')} duplicate, ${count('failed')} failed → ${manifestPath}`);
  if (count('failed') > 0) process.exitCode = 1;
}

main();
