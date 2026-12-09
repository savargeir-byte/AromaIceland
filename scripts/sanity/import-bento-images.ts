/**
 * Put the owner-approved bento tile images (public/media/bento/, from PIC/) into the
 * live Sanity homepage, so the owner can replace each one in Studio.
 *
 *   # dry run (default): reads the dataset, prints the plan, writes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-bento-images.ts
 *
 *   # apply the plan (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-bento-images.ts --write
 *
 * Only the homepage bento section's `tiles` array is written: it becomes the local
 * tile list (order, image, size, aspect, text placement, overlay, motion, lighting),
 * with each existing tile's text and link kept as the owner left them. Missing tiles
 * (Offers) are added. It refuses to run when any live tile image is not one the
 * migration uploaded (the owner chose it in Studio) or when the homepage has an
 * open draft. The patch is guarded with `ifRevisionId`.
 *
 * The token is read from the environment and never printed or logged.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { buildSeedDocuments, type SanityDoc } from './build-seed';
import { datasetAcl, exportBackup } from './import';
import { resolveRefs, upload, usedRefs } from './import-visuals';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-bento-images-log.json';

type Tile = { _key: string; [k: string]: unknown };
type Section = { _key: string; type?: string; tiles?: Tile[] };

/** Presentation fields taken from the local tile; text and link stay as the owner left them. */
const LOOK = ['image', 'size', 'aspect', 'textPlacement', 'overlay', 'motion', 'lighting', 'art'] as const;
/** Image fields the new single-image tiles no longer use (only removed when the migration set them). */
const STALE = ['mobileImage', 'foreground'] as const;

/**
 * The new tiles array, or the reason it must not be written. `migrated` are the asset
 * ids the migration uploaded; any other image in a tile was chosen by the owner.
 */
export function planTiles(live: Tile[], seed: Tile[], migrated: ReadonlySet<string>): { tiles?: Tile[]; refused?: string; notes: string[] } {
  const refOf = (v: unknown) => (v as { asset?: { _ref?: string } } | undefined)?.asset?._ref;
  for (const t of live)
    for (const f of ['image', ...STALE] as const) {
      const r = refOf(t[f]);
      if (r && !migrated.has(r)) return { refused: `tile "${t._key}" ${f} was chosen in Studio`, notes: [] };
    }
  const byKey = new Map(live.map((t) => [t._key, t]));
  const notes: string[] = [];
  const tiles = seed.map((s) => {
    const current = byKey.get(s._key);
    if (!current) {
      notes.push(`add tile ${s._key}`);
      return s;
    }
    const next: Tile = { ...current };
    for (const f of STALE) delete next[f];
    for (const f of LOOK) if (s[f] !== undefined) next[f] = s[f];
    notes.push(`update tile ${s._key}: ${LOOK.filter((f) => JSON.stringify(current[f]) !== JSON.stringify(s[f]) && s[f] !== undefined).join(', ') || 'no change'}`);
    return next;
  });
  for (const t of live) if (!seed.some((s) => s._key === t._key)) notes.push(`drop tile ${t._key} (not in the approved set)`);
  return { tiles, notes };
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and to write).');
  const { documents, assets, files } = buildSeedDocuments();
  const seedHome = documents.find((d) => d._id === 'homePage')!;
  const seedBento = (seedHome.sections as Section[]).find((s) => s.type === 'bento');
  if (!seedBento?.tiles) throw new Error('Local content has no bento section.');

  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const [home, draft, migrated] = await Promise.all([
    client.fetch<SanityDoc | null>('*[_id == "homePage"][0]'),
    client.fetch<string | null>('*[_id == "drafts.homePage"][0]._id'),
    client.fetch<string[]>('*[_type == "sanity.imageAsset" && source.name == "aroma-migration"]._id'),
  ]);
  if (!home) throw new Error('homePage is not in the dataset (run import.ts first).');
  if (draft) throw new Error('The homepage has an open draft in Studio; nothing was written.');
  const liveBento = (home.sections as Section[] | undefined)?.find((s) => s._key === seedBento._key && s.type === 'bento');
  if (!liveBento) throw new Error(`No bento section "${seedBento._key}" on the live homepage.`);

  const plan = planTiles(liveBento.tiles ?? [], seedBento.tiles, new Set(migrated));
  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}`);
  if (plan.refused) throw new Error(`Refused: ${plan.refused}. Nothing was written.`);
  plan.notes.forEach((n) => console.log(`  ${n}`));
  const refs = usedRefs([{ kind: 'set', path: 'tiles', value: plan.tiles, why: '' }]);
  console.log(`Images to upload: ${refs.size}`);
  if (!WRITE) return console.log('Dry run only. Re-run with --write to apply.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);
  const ids = await upload(client, refs, assets, files);
  const tiles = resolveRefs(plan.tiles, ids);
  await client
    .patch('homePage')
    .ifRevisionId(home._rev as string)
    .set({ [`sections[_key=="${seedBento._key}"].tiles`]: tiles })
    .commit({ visibility: 'sync' });

  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(
    LOG,
    `${JSON.stringify({ importedAt: new Date().toISOString(), target: `${PROJECT_ID}/${DATASET}`, backup, assetsUploaded: ids.size, changes: plan.notes }, null, 2)}\n`,
  );
  console.log(`Homepage bento updated; log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
