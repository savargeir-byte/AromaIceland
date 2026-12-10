/**
 * Put the owner-approved hero images (public/media/editorial/hero-0N-*, from HERO/) into
 * the live Sanity homepage scenes and point the bento "Offers" tile at the all-offers page,
 * so the owner can replace each hero image (desktop + mobile, focal point) in Studio.
 *
 *   # dry run (default): reads the dataset, prints the plan, writes nothing
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-hero-offers.ts
 *
 *   # apply the plan (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import-hero-offers.ts --write
 *
 * Only `image` / `mobileImage` of existing hero scenes (matched by key) and the `link` of
 * the bento tile "offers" are written; scene text, CTAs and every other tile stay as the
 * owner left them. It refuses to run when a live scene image is not one the migration
 * uploaded (the owner chose it in Studio), when the Offers tile links somewhere other than
 * the Tilboð category or the offers page, or when the homepage has an open draft. The
 * patch is guarded with `ifRevisionId`.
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
const LOG = 'reports/sanity-hero-offers-log.json';

type Keyed = { _key: string; [k: string]: unknown };
type Section = { _key: string; type?: string; tiles?: Keyed[] };
type Op = { path: string; value: unknown; note: string };

const IMAGES = ['image', 'mobileImage'] as const;
const refOf = (v: unknown) => (v as { asset?: { _ref?: string } } | undefined)?.asset?._ref;
const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);

/** The set operations, or the reason nothing may be written. `migrated` = asset ids the migration uploaded. */
export function planHeroOffers(
  live: { scenes: Keyed[]; bento?: Section },
  seed: { scenes: Keyed[]; bento: Section },
  migrated: ReadonlySet<string>,
): { ops: Op[]; refused?: string } {
  const ops: Op[] = [];
  for (const s of seed.scenes) {
    const current = live.scenes.find((l) => l._key === s._key);
    if (!current) continue; // scenes are the owner's to add or remove
    for (const f of IMAGES) {
      const r = refOf(current[f]);
      if (r && !migrated.has(r)) return { ops: [], refused: `hero scene "${s._key}" ${f} was chosen in Studio` };
      if (s[f] !== undefined && !same(current[f], s[f])) ops.push({ path: `hero.scenes[_key=="${s._key}"].${f}`, value: s[f], note: `hero ${s._key}: ${f}` });
    }
  }
  const seedTile = seed.bento.tiles?.find((t) => t._key === 'offers');
  const liveTile = live.bento?.tiles?.find((t) => t._key === 'offers');
  if (seedTile && liveTile && live.bento && !same(liveTile.link, seedTile.link)) {
    const l = liveTile.link as { kind?: string; route?: string; category?: { _ref?: string } } | undefined;
    if (!(l?.kind === 'category' && l.category?._ref === 'category-tilbod'))
      return { ops: [], refused: 'the Offers tile link was changed in Studio' };
    ops.push({ path: `sections[_key=="${live.bento._key}"].tiles[_key=="offers"].link`, value: seedTile.link, note: 'offers tile: link → /offers' });
  }
  return { ops };
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and to write).');
  const { documents, assets, files } = buildSeedDocuments();
  const seedHome = documents.find((d) => d._id === 'homePage')!;
  const seedBento = (seedHome.sections as Section[]).find((s) => s.type === 'bento')!;
  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const [home, draft, migrated] = await Promise.all([
    client.fetch<SanityDoc | null>('*[_id == "homePage"][0]'),
    client.fetch<string | null>('*[_id == "drafts.homePage"][0]._id'),
    client.fetch<string[]>('*[_type == "sanity.imageAsset" && source.name == "aroma-migration"]._id'),
  ]);
  if (!home) throw new Error('homePage is not in the dataset (run import.ts first).');
  if (draft) throw new Error('The homepage has an open draft in Studio; nothing was written.');

  const plan = planHeroOffers(
    {
      scenes: ((home.hero as { scenes?: Keyed[] } | undefined)?.scenes ?? []) as Keyed[],
      bento: (home.sections as Section[] | undefined)?.find((s) => s._key === seedBento._key && s.type === 'bento'),
    },
    { scenes: (seedHome.hero as { scenes: Keyed[] }).scenes, bento: seedBento },
    new Set(migrated),
  );
  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}`);
  if (plan.refused) throw new Error(`Refused: ${plan.refused}. Nothing was written.`);
  plan.ops.forEach((o) => console.log(`  ${o.note}`));
  if (!plan.ops.length) return console.log('Nothing to change.');
  const refs = usedRefs(plan.ops.map((o) => ({ kind: 'set' as const, path: o.path, value: o.value, why: o.note })));
  console.log(`Images to upload: ${refs.size}`);
  if (!WRITE) return console.log('Dry run only. Re-run with --write to apply.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);
  const ids = await upload(client, refs, assets, files);
  await client
    .patch('homePage')
    .ifRevisionId(home._rev as string)
    .set(Object.fromEntries(plan.ops.map((o) => [o.path, resolveRefs(o.value, ids)])))
    .commit({ visibility: 'sync' });

  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(
    LOG,
    `${JSON.stringify({ importedAt: new Date().toISOString(), target: `${PROJECT_ID}/${DATASET}`, backup, assetsUploaded: ids.size, changes: plan.ops.map((o) => o.note) }, null, 2)}\n`,
  );
  console.log(`Homepage hero + Offers tile updated; log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
