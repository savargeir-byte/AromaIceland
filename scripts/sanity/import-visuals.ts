/**
 * Bring the original lifestyle imagery (public/media/original/) into the live
 * Sanity dataset WITHOUT overwriting anything the owner has edited.
 *
 *   # dry run (default): reads the dataset, prints the patch plan, writes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-visuals.ts
 *
 *   # apply the plan (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-visuals.ts --write
 *
 * What it touches (only these fields; text, products, approvals and legal
 * pages are never changed):
 *  - homePage: hero scene images, bento tile images, section images; adds
 *    seed sections that are missing (for example the "aurora" image band).
 *  - category: heroImage (when empty).
 *  - page (non-legal): hero and sections (when empty).
 *
 * An image field is written only when it is EMPTY, or when it still holds an
 * image uploaded by the migration from /media/editorial/ (the abstract
 * placeholders), i.e. the owner has not chosen another image. A placeholder
 * the local content no longer uses (abstract mobile crops, floating layers,
 * tile foregrounds) is removed, so it cannot sit on top of the photographs. Documents with
 * an open draft are skipped and reported, so the owner's work in progress is
 * never touched. Each patch is guarded with `ifRevisionId`.
 *
 * The token is read from the environment and never printed or logged.
 */
import { createReadStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient, type SanityClient } from 'next-sanity';
import { buildSeedDocuments, LOCAL_ASSET_PREFIX, LOCAL_FILE_PREFIX, type SanityDoc, type SeedAsset, type SeedFile } from './build-seed';
import { assertPublicSafe, assertSafeSeed, datasetAcl, exportBackup } from './import';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-visuals-log.json';

type Img = { asset?: { _ref?: string } } | undefined;
type Keyed = { _key: string; [k: string]: unknown };
export type Op =
  | { kind: 'set'; path: string; value: unknown; why: string }
  | { kind: 'unset'; path: string; why: string }
  | { kind: 'insert'; after: string; value: Keyed; why: string };
export interface DocPlan {
  id: string;
  ops: Op[];
  skipped?: string;
}

const refOf = (img: Img) => img?.asset?._ref;
const describe = (op: Op) => `${op.kind} ${op.kind === 'insert' ? `${op.value._key} after ${op.after}` : op.path} (${op.why})`;

/**
 * Decide one image field. `placeholders` are asset ids the migration uploaded
 * from /media/editorial/; anything else in the field was chosen by the owner.
 */
export function imageOp(fieldPath: string, current: Img, next: Img, placeholders: ReadonlySet<string>): Op | undefined {
  const nextRef = refOf(next);
  const currentRef = refOf(current);
  if (!nextRef) return currentRef && placeholders.has(currentRef) ? { kind: 'unset', path: fieldPath, why: 'unused migration placeholder' } : undefined;
  if (!currentRef) return { kind: 'set', path: fieldPath, value: next, why: 'empty' };
  if (currentRef === nextRef) return undefined;
  if (placeholders.has(currentRef)) return { kind: 'set', path: fieldPath, value: next, why: 'replaces migration placeholder' };
  return undefined;
}

const byKey = (list: unknown): Map<string, Keyed> => new Map(((list as Keyed[] | undefined) ?? []).map((x) => [x._key, x]));

/** Plan for the homePage singleton: images by `_key` path, plus missing sections. */
export function planHome(live: SanityDoc, seed: SanityDoc, placeholders: ReadonlySet<string>): Op[] {
  const ops: Op[] = [];
  const push = (op: Op | undefined) => op && ops.push(op);
  const k = (key: string) => `[_key=="${key}"]`;

  const liveScenes = byKey((live.hero as { scenes?: unknown } | undefined)?.scenes);
  let previousScene: string | undefined;
  for (const s of ((seed.hero as { scenes: Keyed[] }).scenes ?? [])) {
    const l = liveScenes.get(s._key);
    if (!l) {
      if (previousScene) ops.push({ kind: 'insert', after: `hero.scenes${k(previousScene)}`, value: s, why: 'scene missing' });
      previousScene = s._key;
      continue;
    }
    previousScene = s._key;
    const at = `hero.scenes${k(s._key)}`;
    for (const f of ['image', 'mobileImage'] as const) push(imageOp(`${at}.${f}`, l[f] as Img, s[f] as Img, placeholders));
    // Floating layers: drop placeholder layers the local scene no longer has.
    const seedLayers = byKey(s.layers);
    for (const layer of byKey(l.layers).values()) {
      const r = refOf(layer.image as Img);
      if (!seedLayers.has(layer._key) && r && placeholders.has(r)) ops.push({ kind: 'unset', path: `${at}.layers${k(layer._key)}`, why: 'unused placeholder layer' });
    }
  }

  const liveSections = byKey(live.sections);
  let previous: string | undefined;
  for (const s of (seed.sections as Keyed[]) ?? []) {
    const l = liveSections.get(s._key);
    if (!l) {
      if (previous) ops.push({ kind: 'insert', after: `sections${k(previous)}`, value: s, why: 'section missing' });
      previous = s._key;
      continue;
    }
    previous = s._key;
    for (const f of ['image', 'mobileImage'] as const) push(imageOp(`sections${k(s._key)}.${f}`, l[f] as Img, s[f] as Img, placeholders));
    const liveTiles = byKey(l.tiles);
    for (const t of (s.tiles as Keyed[] | undefined) ?? []) {
      const lt = liveTiles.get(t._key);
      if (!lt) continue;
      for (const f of ['image', 'mobileImage', 'foreground'] as const)
        push(imageOp(`sections${k(s._key)}.tiles${k(t._key)}.${f}`, lt[f] as Img, t[f] as Img, placeholders));
    }
  }
  return ops;
}

/** Plan for a category or page: only empty visual fields are filled. */
export function planFill(live: SanityDoc, seed: SanityDoc, fields: readonly string[]): Op[] {
  const ops: Op[] = [];
  for (const f of fields) {
    const next = seed[f];
    const current = live[f];
    const empty = current === undefined || current === null || (Array.isArray(current) && current.length === 0);
    if (next !== undefined && empty) ops.push({ kind: 'set', path: f, value: next, why: 'empty' });
  }
  return ops;
}

/** Replace placeholder image/file refs with uploaded asset ids. */
export function resolveRefs<T>(value: T, ids: ReadonlyMap<string, string>): T {
  if (Array.isArray(value)) return value.map((v) => resolveRefs(v, ids)) as T;
  if (value && typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [key, v] of Object.entries(value as Record<string, unknown>)) {
      if (key === '_ref' && typeof v === 'string' && (v.startsWith(LOCAL_ASSET_PREFIX) || v.startsWith(LOCAL_FILE_PREFIX))) {
        const id = ids.get(v);
        if (!id) throw new Error(`No uploaded asset for ${v}`);
        out[key] = id;
      } else out[key] = resolveRefs(v, ids);
    }
    return out as T;
  }
  return value;
}

/** Placeholder refs used by the planned ops (only those assets are uploaded). */
export function usedRefs(ops: readonly Op[]): Set<string> {
  const refs = new Set<string>();
  const walk = (v: unknown): void => {
    if (Array.isArray(v)) return v.forEach(walk);
    if (!v || typeof v !== 'object') return;
    for (const [key, x] of Object.entries(v as Record<string, unknown>)) {
      if (key === '_ref' && typeof x === 'string' && (x.startsWith(LOCAL_ASSET_PREFIX) || x.startsWith(LOCAL_FILE_PREFIX))) refs.add(x);
      else walk(x);
    }
  };
  ops.forEach((op) => op.kind !== 'unset' && walk(op.value));
  return refs;
}

export async function upload(client: SanityClient, refs: Set<string>, assets: SeedAsset[], files: SeedFile[]): Promise<Map<string, string>> {
  const ids = new Map<string, string>();
  for (const r of refs) {
    const isFile = r.startsWith(LOCAL_FILE_PREFIX);
    const localPath = r.slice((isFile ? LOCAL_FILE_PREFIX : LOCAL_ASSET_PREFIX).length);
    const file = path.join(process.cwd(), 'public', localPath);
    if (!existsSync(file)) throw new Error(`Missing file ${file}`);
    // Sanity de-duplicates by content hash: re-running returns the same asset.
    const asset = await client.assets.upload(isFile ? 'file' : 'image', createReadStream(file), {
      filename: path.basename(file),
      contentType: isFile ? 'video/mp4' : undefined,
      source: { name: 'aroma-migration', id: localPath },
    });
    const meta = isFile ? undefined : assets.find((a) => a.ref === r);
    if (meta) await client.patch(asset._id).setIfMissing({ altText: meta.alt.is, title: meta.alt.is, description: meta.alt.en }).commit();
    else if (isFile && files.some((f) => f.ref === r)) await client.patch(asset._id).setIfMissing({ title: path.basename(file) }).commit();
    ids.set(r, asset._id);
    process.stdout.write('.');
  }
  process.stdout.write('\n');
  return ids;
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and to write).');
  const { documents, assets, files } = buildSeedDocuments();
  assertSafeSeed(documents);
  assertPublicSafe(documents);

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const targets = documents.filter((d) => d._id === 'homePage' || d._type === 'category' || (d._type === 'page' && d.isLegal !== true));
  const ids = targets.map((d) => d._id);
  const live = await client.fetch<SanityDoc[]>('*[_id in $ids]', { ids });
  const drafts = new Set(await client.fetch<string[]>('*[_id in $ids]._id', { ids: ids.map((id) => `drafts.${id}`) }));
  const placeholders = new Set(
    await client.fetch<string[]>('*[_type == "sanity.imageAsset" && source.name == "aroma-migration" && source.id match "/media/editorial/*"]._id'),
  );

  const plans: DocPlan[] = targets.map((seed) => {
    const doc = live.find((d) => d._id === seed._id);
    if (!doc) return { id: seed._id, ops: [], skipped: 'not in dataset (run import.ts first)' };
    if (drafts.has(`drafts.${seed._id}`)) return { id: seed._id, ops: [], skipped: 'owner has an open draft' };
    if (seed._id === 'homePage') return { id: seed._id, ops: planHome(doc, seed, placeholders) };
    if (seed._type === 'category') return { id: seed._id, ops: planFill(doc, seed, ['heroImage']) };
    return { id: seed._id, ops: planFill(doc, seed, ['hero', 'sections']) };
  });

  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}  migration placeholders: ${placeholders.size}`);
  for (const p of plans) {
    console.log(`${p.id}: ${p.skipped ? `SKIPPED (${p.skipped})` : `${p.ops.length} change(s)`}`);
    for (const op of p.ops) console.log(`  ${describe(op)}`);
  }
  const allOps = plans.flatMap((p) => p.ops);
  const refs = usedRefs(allOps);
  console.log(`Assets to upload: ${refs.size}`);
  if (!WRITE) {
    console.log('Dry run only. Re-run with --write to apply.');
    return;
  }
  if (!allOps.length) return console.log('Nothing to do.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);
  const assetIds = await upload(client, refs, assets, files);

  const written: string[] = [];
  for (const p of plans.filter((x) => x.ops.length)) {
    const doc = live.find((d) => d._id === p.id)!;
    // One patch per change, in order, in one atomic transaction: a single patch keeps only one
    // `insert` and applies unset/set in a fixed order. The revision guard is on the first patch.
    const tx = client.transaction();
    p.ops.forEach((op, i) => {
      let patch = client.patch(p.id);
      if (i === 0) patch = patch.ifRevisionId(doc._rev as string);
      if (op.kind === 'unset') patch = patch.unset([op.path]);
      else {
        const value = resolveRefs(op.value, assetIds);
        patch = op.kind === 'set' ? patch.set({ [op.path]: value }) : patch.insert('after', op.after, [value]);
      }
      tx.patch(patch);
    });
    await tx.commit({ visibility: 'sync' });
    written.push(p.id);
  }

  const summary = {
    importedAt: new Date().toISOString(),
    target: `${PROJECT_ID}/${DATASET}`,
    backup,
    assetsUploaded: assetIds.size,
    documentsPatched: written,
    changes: plans.map((p) => ({ id: p.id, skipped: p.skipped, ops: p.ops.map(describe) })),
  };
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify(summary, null, 2) + '\n');
  console.log(`Patched ${written.length} document(s); log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
