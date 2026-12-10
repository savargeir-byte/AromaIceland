/**
 * Bring the Sanity site content (settings, menu, footer, contact, homepage, non-legal
 * pages, FAQ, announcements) up to date with the website, so the website can read it
 * from Sanity without any visible change. Products, categories and legal pages are
 * never touched (they have their own approval flow).
 *
 *   # dry run (default): reads the dataset, prints the changes, writes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/sync-site-content.ts
 *
 *   # apply (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/sync-site-content.ts --write
 *
 * A document is refused (left exactly as it is) when it has an open draft or when anyone
 * other than this token's own robot user has ever written it, i.e. the owner edited it in
 * Studio. Every write is guarded with `ifRevisionId`. Images are matched to existing assets
 * by content hash; only missing ones are uploaded.
 *
 * The token is read from the environment and never printed or logged.
 */
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { buildSeedDocuments, LOCAL_ASSET_PREFIX, LOCAL_FILE_PREFIX, type SanityDoc } from './build-seed';
import { assertSafeSeed, datasetAcl, exportBackup } from './import';
import { resolveRefs, upload, usedRefs } from './import-visuals';

const WRITE = process.argv.includes('--write');
const VERBOSE = process.argv.includes('--verbose');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-site-sync-log.json';

const SITE_TYPES = new Set(['siteSettings', 'navigation', 'footer', 'contactInfo', 'homePage', 'faqItem', 'announcement']);
const SYSTEM = new Set(['_id', '_type', '_rev', '_createdAt', '_updatedAt']);

/** Site documents the sync owns: never products, categories or legal pages. */
export function siteDocuments(documents: readonly SanityDoc[]): SanityDoc[] {
  return documents.filter((d) => SITE_TYPES.has(d._type) || (d._type === 'page' && d.isLegal !== true));
}

export type DocChange =
  | { id: string; kind: 'create'; doc: SanityDoc }
  | { id: string; kind: 'patch'; set: Record<string, unknown>; unset: string[] }
  | { id: string; kind: 'refused'; reason: string };

/** Key-order independent JSON (Sanity returns object keys in its own order). */
const canonical = (v: unknown): unknown =>
  Array.isArray(v)
    ? v.map(canonical)
    : v && typeof v === 'object'
      ? Object.fromEntries(Object.entries(v as Record<string, unknown>).filter(([, x]) => x !== undefined).sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, canonical(x)]))
      : v;
const same = (a: unknown, b: unknown) => JSON.stringify(canonical(a)) === JSON.stringify(canonical(b));

/** Leaf paths that differ (for --verbose review). */
function leafDiff(a: unknown, b: unknown, at: string, out: string[]): string[] {
  if (a && b && typeof a === 'object' && typeof b === 'object') {
    for (const k of new Set([...Object.keys(a), ...Object.keys(b)])) leafDiff((a as never)[k], (b as never)[k], `${at}.${k}`, out);
  } else if (!same(a, b)) out.push(`${at}: ${JSON.stringify(a)?.slice(0, 60)} → ${JSON.stringify(b)?.slice(0, 60)}`);
  return out;
}

/** Swap the placeholder refs that are in `ids`; others stay (they are uploaded before writing). */
export function swapRefs<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map((v) => swapRefs(v, ids)) as T;
  if (!value || typeof value !== 'object') return value;
  return Object.fromEntries(
    Object.entries(value as Record<string, unknown>).map(([k, v]) => [k, k === '_ref' && typeof v === 'string' && ids.has(v) ? ids.get(v) : swapRefs(v, ids)]),
  ) as T;
}

/** Field changes from `live` to `next` (top-level fields; system fields ignored). */
export function planDoc(live: SanityDoc | undefined, next: SanityDoc, guard: { draft: boolean; ownerEdited: boolean }): DocChange | undefined {
  if (guard.draft) return { id: next._id, kind: 'refused', reason: 'open draft in Studio' };
  if (guard.ownerEdited) return { id: next._id, kind: 'refused', reason: 'edited in Studio by a person' };
  if (!live) return { id: next._id, kind: 'create', doc: next };
  const set: Record<string, unknown> = {};
  for (const [k, v] of Object.entries(next)) if (!SYSTEM.has(k) && v !== undefined && !same(live[k], v)) set[k] = v;
  const unset = Object.keys(live).filter((k) => !SYSTEM.has(k) && next[k] === undefined && k !== 'approval');
  return Object.keys(set).length || unset.length ? { id: next._id, kind: 'patch', set, unset } : undefined;
}

/** Replace local placeholder refs whose file already exists in Sanity (same content hash). */
async function knownAssets(client: ReturnType<typeof createClient>, refs: Set<string>): Promise<Map<string, string>> {
  const hashOf = new Map<string, string>();
  for (const r of refs) {
    const local = r.slice((r.startsWith(LOCAL_FILE_PREFIX) ? LOCAL_FILE_PREFIX : LOCAL_ASSET_PREFIX).length);
    hashOf.set(r, createHash('sha1').update(readFileSync(path.join(process.cwd(), 'public', local))).digest('hex'));
  }
  const found = await client.fetch<{ _id: string; sha1hash: string }[]>('*[_type in ["sanity.imageAsset", "sanity.fileAsset"] && sha1hash in $h]{_id, sha1hash}', {
    h: [...hashOf.values()],
  });
  const byHash = new Map(found.map((a) => [a.sha1hash, a._id]));
  return new Map([...hashOf].flatMap(([r, h]) => (byHash.has(h) ? [[r, byHash.get(h)!] as const] : [])));
}

/** Ids of every document a person (not this token's robot) has written, from the transaction history. */
async function personEdited(ids: string[], robot: string): Promise<Set<string>> {
  const all = ids.flatMap((id) => [id, `drafts.${id}`]).join(',');
  const res = await fetch(`https://${PROJECT_ID}.api.sanity.io/v${API_VERSION}/data/history/${DATASET}/transactions/${all}?excludeContent=true`, {
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  if (!res.ok) throw new Error(`History lookup failed (${res.status}); nothing was written.`);
  const edited = new Set<string>();
  for (const line of (await res.text()).split('\n').filter(Boolean)) {
    const tx = JSON.parse(line) as { author?: string; documentIDs?: string[] };
    if (tx.author === robot) continue;
    for (const id of tx.documentIDs ?? []) edited.add(id.replace(/^drafts\./, ''));
  }
  return edited;
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and history).');
  const { documents, assets, files } = buildSeedDocuments({ mirrorWebsite: true });
  const targets = siteDocuments(documents);
  assertSafeSeed(targets);
  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const ids = targets.map((d) => d._id);
  const me = (await (await fetch(`https://${PROJECT_ID}.api.sanity.io/v${API_VERSION}/users/me`, { headers: { Authorization: `Bearer ${TOKEN}` } })).json()) as { id?: string };
  if (!me.id) throw new Error('Could not identify the token user; nothing was written.');
  const [live, drafts, edited] = await Promise.all([
    client.fetch<SanityDoc[]>('*[_id in $ids]', { ids }),
    client.fetch<string[]>('*[_id in $ids]._id', { ids: ids.map((id) => `drafts.${id}`) }),
    personEdited(ids, me.id),
  ]);
  const liveById = new Map(live.map((d) => [d._id, d]));
  const draftIds = new Set(drafts.map((id) => id.replace(/^drafts\./, '')));

  const refs = usedRefs(targets.map((d) => ({ kind: 'set' as const, path: d._id, value: d, why: '' })));
  const known = await knownAssets(client, refs);
  const resolved = targets.map((d) => swapRefs(d, known));
  const changes = resolved.flatMap((d) => planDoc(liveById.get(d._id), d, { draft: draftIds.has(d._id), ownerEdited: edited.has(d._id) }) ?? []);

  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}  documents: ${targets.length}`);
  for (const c of changes) {
    if (c.kind === 'refused') console.log(`  ${c.id}: REFUSED (${c.reason})`);
    else if (c.kind === 'create') console.log(`  ${c.id}: create`);
    else {
      console.log(`  ${c.id}: set ${Object.keys(c.set).join(', ') || '-'}${c.unset.length ? `; unset ${c.unset.join(', ')}` : ''}`);
      if (VERBOSE) for (const [k, v] of Object.entries(c.set)) leafDiff(liveById.get(c.id)?.[k], v, k, []).forEach((l) => console.log(`      ${l}`));
    }
  }
  const writes = changes.filter((c) => c.kind !== 'refused');
  if (!writes.length) return console.log('Nothing to change.');
  const missing = new Set([...refs].filter((r) => !known.has(r)));
  console.log(`Images to upload: ${missing.size}`);
  if (!WRITE) return console.log('Dry run only. Re-run with --write to apply.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);
  const uploaded = await upload(client, missing, assets, files);
  const tx = client.transaction();
  for (const c of writes) {
    if (c.kind === 'create') tx.create(resolveRefs(c.doc, uploaded));
    else if (c.kind === 'patch') {
      tx.patch(c.id, (p) => {
        let q = p.ifRevisionId(liveById.get(c.id)!._rev as string);
        if (Object.keys(c.set).length) q = q.set(resolveRefs(c.set, uploaded));
        if (c.unset.length) q = q.unset(c.unset);
        return q;
      });
    }
  }
  await tx.commit({ visibility: 'sync' });
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(
    LOG,
    `${JSON.stringify(
      {
        syncedAt: new Date().toISOString(),
        target: `${PROJECT_ID}/${DATASET}`,
        backup,
        assetsUploaded: uploaded.size,
        changes: changes.map((c) => (c.kind === 'patch' ? { id: c.id, set: Object.keys(c.set), unset: c.unset } : { id: c.id, kind: c.kind })),
      },
      null,
      2,
    )}\n`,
  );
  console.log(`Site content synced; log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
