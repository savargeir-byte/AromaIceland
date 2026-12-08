/**
 * Import the migrated Aroma Iceland content into the customer's Sanity dataset.
 *
 *   # dry run (default): prints the plan, writes nothing
 *   node --use-system-ca --import tsx scripts/sanity/import.ts
 *
 *   # real import (owner-approved): uploads images, creates missing documents
 *   SANITY_API_WRITE_TOKEN=… node --use-system-ca --import tsx scripts/sanity/import.ts --write
 *
 * Safety rules (enforced here, not only documented):
 *  - The dataset is PUBLIC by the owner's decision (Sanity Free, DECISIONS D47):
 *    anonymous API reads see every published document. So only content that
 *    is already approved for the public website may be imported: the 40
 *    lawful (tier A) catalog products, never an excluded (tier R/U) record,
 *    never a demonstration record. `approvalStatus` is NOT relied on for
 *    secrecy – it only gates what the website displays.
 *  - Every reference must resolve (to a seed document or an uploaded image).
 *  - Before writing, the current dataset is exported to reports/backups/.
 *  - After writing, every seed id is read back and counted.
 *  - Never writes an approval: every product is imported as `pending` with no
 *    `approval` record, and the script aborts if a seed document says otherwise.
 *    Only an administrator can approve, through the server-verified action.
 *  - Uses `createIfNotExists`: documents that already exist (for example after
 *    the owner edited them) are never overwritten. `--replace` overwrites the
 *    seed documents only, and is meant for a fresh dataset.
 *  - Legal pages stay drafts. No demonstration content is imported.
 *  - The token is read from the environment and never printed or logged.
 *
 * `--use-system-ca` makes Node trust the operating system's certificate store
 * (needed behind corporate TLS inspection). TLS verification stays ON.
 */
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient, type SanityClient } from 'next-sanity';
import { approvedProducts } from '../../src/data/catalog/approved';
import { excludedProducts } from '../migration/aroma/catalog-review';
import { buildSeedDocuments, LOCAL_ASSET_PREFIX, LOCAL_FILE_PREFIX, type SeedFile } from './build-seed';

const args = new Set(process.argv.slice(2));
const WRITE = args.has('--write');
const REPLACE = args.has('--replace');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-import-log.json';

type Doc = { _id: string; _type: string; [key: string]: unknown };

/** Placeholder prefix of a local image (`image-local:`) or video (`file-local:`) reference, if any. */
const localPrefix = (ref: string) => [LOCAL_ASSET_PREFIX, LOCAL_FILE_PREFIX].find((p) => ref.startsWith(p));

/** Replace every `{ _ref: "image-local:/path" }` / `"file-local:/path"` with the uploaded asset id. */
export function resolveLocalRefs<T>(value: T, assetIds: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map((v) => resolveLocalRefs(v, assetIds)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      const prefix = k === '_ref' && typeof v === 'string' ? localPrefix(v) : undefined;
      if (prefix) {
        const id = assetIds.get((v as string).slice(prefix.length));
        if (!id) throw new Error(`No uploaded asset for ${v}`);
        out[k] = id;
      } else {
        out[k] = resolveLocalRefs(v, assetIds);
      }
    }
    return out as T;
  }
  return value;
}

/** Abort on anything that would bypass the review safeguards. */
export function assertSafeSeed(documents: readonly Doc[]): void {
  const problems: string[] = [];
  for (const d of documents) {
    if (d._id.startsWith('drafts.') || d._id.startsWith('versions.')) problems.push(`${d._id}: seed ids must be published ids`);
    if ('approval' in d && d.approval) problems.push(`${d._id}: seed documents must not carry an approval record`);
    if (d._type === 'product' && d.approvalStatus !== 'pending') problems.push(`${d._id}: products must be imported as pending`);
    if (d._type === 'page' && d.isLegal === true && d.status !== 'draft') problems.push(`${d._id}: legal pages must stay drafts`);
    if (/demo/i.test(d._id)) problems.push(`${d._id}: demonstration content must not be imported`);
  }
  if (problems.length) throw new Error(`Unsafe seed:\n- ${problems.join('\n- ')}`);
}

/**
 * Public dataset: only content approved for the public website. Aborts on any
 * product outside the approved tier-A list or on the excluded (R/U) list.
 */
export function assertPublicSafe(
  documents: readonly Doc[],
  approvedSlugs: ReadonlySet<string> = new Set(approvedProducts.map((p) => p.slug)),
  excludedSlugs: ReadonlySet<string> = new Set(excludedProducts.map((p) => p.slug)),
): void {
  const problems: string[] = [];
  for (const d of documents) {
    if (d._type !== 'product') continue;
    const slug = (d.slug as { current?: string } | undefined)?.current ?? '';
    if (excludedSlugs.has(slug)) problems.push(`${d._id}: excluded product (tier R/U) must never be imported`);
    else if (!approvedSlugs.has(slug)) problems.push(`${d._id}: not in the approved public catalog`);
  }
  if (problems.length) throw new Error(`Not safe for a public dataset:\n- ${problems.join('\n- ')}`);
}

/** Every `_ref` must point at a seed document, an existing document or a local image placeholder. */
export function findDanglingRefs(documents: readonly Doc[], existingIds: ReadonlySet<string> = new Set()): string[] {
  const ids = new Set(documents.map((d) => d._id));
  const dangling: string[] = [];
  const walk = (owner: string, value: unknown): void => {
    if (Array.isArray(value)) return value.forEach((v) => walk(owner, v));
    if (!value || typeof value !== 'object') return;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '_ref' && typeof v === 'string') {
        if (!localPrefix(v) && !ids.has(v) && !existingIds.has(v)) dangling.push(`${owner} → ${v}`);
      } else walk(owner, v);
    }
  };
  for (const d of documents) walk(d._id, d);
  return dangling;
}

export async function exportBackup(): Promise<string> {
  const res = await fetch(`https://${PROJECT_ID}.api.sanity.io/v2021-06-07/data/export/${DATASET}`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) throw new Error(`Backup export failed (${res.status}); nothing was written.`);
  const body = await res.text();
  const file = `reports/backups/${DATASET}-${new Date().toISOString().replace(/[:.]/g, '-')}.ndjson`;
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, body);
  return file;
}

export async function datasetAcl(): Promise<string | undefined> {
  const res = await fetch(`https://api.sanity.io/v2021-06-07/projects/${PROJECT_ID}/datasets`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) throw new Error(`Could not read dataset settings (${res.status})`);
  const list = (await res.json()) as { name: string; aclMode: string }[];
  return list.find((d) => d.name === DATASET)?.aclMode;
}

async function uploadAssets(
  client: SanityClient,
  assets: { localPath: string; alt: { is: string; en: string } }[],
): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const a of assets) {
    if (ids.has(a.localPath)) continue;
    const file = path.join(process.cwd(), 'public', a.localPath);
    if (!existsSync(file)) throw new Error(`Missing image file ${file}`);
    // Sanity de-duplicates by content hash: re-running returns the same asset.
    const asset = await client.assets.upload('image', createReadStream(file), {
      filename: path.basename(file),
      source: { name: 'aroma-migration', id: a.localPath },
    });
    // Keep the descriptive text on the asset too, so the media library can search and show it.
    await client.patch(asset._id).setIfMissing({ altText: a.alt.is, title: a.alt.is, description: a.alt.en }).commit();
    ids.set(a.localPath, asset._id);
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  return ids;
}

/** Videos (converted original GIFs) as Sanity file assets, keyed by local path like the images. */
async function uploadFiles(client: SanityClient, files: readonly SeedFile[], ids: Map<string, string>): Promise<void> {
  for (const f of files) {
    if (ids.has(f.localPath)) continue;
    const file = path.join(process.cwd(), 'public', f.localPath);
    if (!existsSync(file)) throw new Error(`Missing video file ${file}`);
    const asset = await client.assets.upload('file', createReadStream(file), {
      filename: path.basename(file),
      contentType: 'video/mp4',
      source: { name: 'aroma-migration', id: f.localPath },
    });
    ids.set(f.localPath, asset._id);
  }
}

async function main() {
  const { documents, assets, files } = buildSeedDocuments() as {
    documents: Doc[];
    assets: { ref: string; localPath: string; alt: { is: string; en: string } }[];
    files: SeedFile[];
  };
  assertSafeSeed(documents);
  assertPublicSafe(documents);
  const dangling = findDanglingRefs(documents);
  if (dangling.length) throw new Error(`Unresolved references:\n- ${dangling.join('\n- ')}`);

  const byType = documents.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d._type]: (acc[d._type] ?? 0) + 1 }), {});
  const uniqueAssets = new Set(assets.map((a) => a.localPath)).size;
  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? (REPLACE ? 'WRITE (replace)' : 'WRITE (create missing only)') : 'dry run'}`);
  console.log(`Documents: ${documents.length} ${JSON.stringify(byType)}  images: ${uniqueAssets}  videos: ${files.length}`);

  if (!WRITE) {
    console.log('Dry run only. Re-run with --write after the owner has approved the import.');
    return;
  }
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set.');
  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable (${acl ?? 'unknown'}).`);
  console.log(`Dataset visibility: ${acl} (public-safe checks passed)`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);

  // perspective "raw" so existing drafts are seen too.
  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const assetIds = await uploadAssets(client, assets);
  await uploadFiles(client, files, assetIds);
  const resolved = documents.map((d) => resolveLocalRefs(d, assetIds));

  const existing = new Set(await client.fetch<string[]>('*[_id in $ids]._id', { ids: resolved.map((d) => d._id) }));
  let created = 0;
  let skipped = 0;
  for (let i = 0; i < resolved.length; i += 40) {
    const tx = client.transaction();
    for (const d of resolved.slice(i, i + 40)) {
      if (REPLACE) tx.createOrReplace(d);
      else if (existing.has(d._id)) {
        skipped++;
        continue;
      } else tx.create(d);
      created++;
    }
    await tx.commit({ visibility: 'sync' });
  }

  // Verify: every seed id now exists as a published document.
  const present = new Set(await client.fetch<string[]>('*[_id in $ids]._id', { ids: resolved.map((d) => d._id) }));
  const missing = resolved.map((d) => d._id).filter((id) => !present.has(id));
  const approvals = await client.fetch<number>('count(*[_type in ["product", "page"] && defined(approval)])');

  const summary = {
    importedAt: new Date().toISOString(),
    target: `${PROJECT_ID}/${DATASET}`,
    datasetAcl: acl,
    backup,
    mode: REPLACE ? 'replace' : 'create-missing',
    documents: { total: resolved.length, written: created, skippedExisting: skipped, byType },
    images: assetIds.size,
    approvalsWritten: 0,
    verification: { present: present.size, missing, approvalRecordsInDataset: approvals },
  };
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify(summary, null, 2));
  if (missing.length) throw new Error(`Verification failed: ${missing.length} documents missing after import.`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
