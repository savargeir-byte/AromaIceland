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
 *  - Refuses to write unless the target dataset is PRIVATE (checked via the API).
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
import { buildSeedDocuments } from './build-seed';

const args = new Set(process.argv.slice(2));
const WRITE = args.has('--write');
const REPLACE = args.has('--replace');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOCAL_REF = 'image-local:';
const LOG = 'reports/sanity-import-log.json';

type Doc = { _id: string; _type: string; [key: string]: unknown };

/** Replace every `{ _ref: "image-local:/path" }` with the uploaded asset id. */
export function resolveLocalRefs<T>(value: T, assetIds: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map((v) => resolveLocalRefs(v, assetIds)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (k === '_ref' && typeof v === 'string' && v.startsWith(LOCAL_REF)) {
        const id = assetIds.get(v.slice(LOCAL_REF.length));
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

async function datasetAcl(): Promise<string | undefined> {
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

async function main() {
  const { documents, assets } = buildSeedDocuments() as {
    documents: Doc[];
    assets: { ref: string; localPath: string; alt: { is: string; en: string } }[];
  };
  assertSafeSeed(documents);

  const byType = documents.reduce<Record<string, number>>((acc, d) => ({ ...acc, [d._type]: (acc[d._type] ?? 0) + 1 }), {});
  const uniqueAssets = new Set(assets.map((a) => a.localPath)).size;
  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? (REPLACE ? 'WRITE (replace)' : 'WRITE (create missing only)') : 'dry run'}`);
  console.log(`Documents: ${documents.length} ${JSON.stringify(byType)}  images: ${uniqueAssets}`);

  if (!WRITE) {
    console.log('Dry run only. Re-run with --write after the owner has approved the import.');
    return;
  }
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set.');
  const acl = await datasetAcl();
  if (acl !== 'private') {
    throw new Error(`Dataset "${DATASET}" is "${acl ?? 'unknown'}". Make it PRIVATE before importing (BLOCKERS V1).`);
  }

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false });
  const assetIds = await uploadAssets(client, assets);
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
    await tx.commit({ visibility: 'async' });
  }

  const summary = {
    importedAt: new Date().toISOString(),
    target: `${PROJECT_ID}/${DATASET}`,
    datasetAcl: acl,
    mode: REPLACE ? 'replace' : 'create-missing',
    documents: { total: resolved.length, written: created, skippedExisting: skipped, byType },
    images: assetIds.size,
    approvalsWritten: 0,
  };
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify(summary, null, 2) + '\n');
  console.log(JSON.stringify(summary, null, 2));
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
