/**
 * Restores every Wix store collection as a Sanity category, with its original name.
 *
 *   # dry run (prints the plan, writes nothing)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/restore-wix-categories.ts
 *   # apply the plan (backup first)
 *   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/restore-wix-categories.ts --write
 *
 * Source: content-import/inventory/wix-collections.json (13 flat collections).
 * - Collections already on the site: the read-only `source` record (old name/path)
 *   is set, and the English title is restored to the original collection name when
 *   it is still the migration default (an owner edit is never overwritten).
 * - Collections whose products all await legal/regulatory verification are created
 *   as UNPUBLISHED DRAFTS (`drafts.category-…`). Drafts are private in the public
 *   dataset and never reach the website; publishing them is the owner's decision.
 * Nothing is deleted, no product is touched, documents with an open draft are
 * skipped, and patches use `ifRevisionId`. The token is read from the environment
 * and never printed.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { createClient } from 'next-sanity';
import { datasetAcl, exportBackup } from './import';
import inventory from '../../content-import/inventory/wix-collections.json';

const WRITE = process.argv.includes('--write');
const PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || 'iwtlvc0i';
const DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || 'production';
const API_VERSION = process.env.NEXT_PUBLIC_SANITY_API_VERSION || '2025-10-01';
const TOKEN = process.env.SANITY_API_WRITE_TOKEN?.trim() ?? '';
const LOG = 'reports/sanity-wix-categories-log.json';

type Collection = (typeof inventory.collections)[number];
type Doc = { _id: string; _rev?: string; title?: { is?: string; en?: string }; source?: unknown };

/** English titles the migration set; anything else is an owner edit and is kept. */
const MIGRATION_EN: Record<string, { from: string; to: string }> = {
  'category-kynlifstaeki': { from: 'Sex toys', to: 'Sex Toys' },
  'category-fyrir-hana': { from: 'For her', to: 'For Her' },
};

/** Why a collection is kept unpublished (the reconciliation report has the per-product detail). */
const DRAFT_REASON: Record<string, string> = {
  'category-all-poppers': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-big-bottles-24-30-ml': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-small-bottles-10-15-ml': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-mixed-poppers': 'Poppers collection; it had no products on the captured site',
  'category-extra-strong': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-everest-labels': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-sale': 'All products are alkyl-nitrite inhalants (poppers)',
  'category-best-seller': 'All products are poppers or prescription medicines',
  'category-sex-boosters': 'Prescription medicines (PDE5 inhibitors) and a delay spray',
};

const slugOf = (id: string) => id.replace(/^category-/, '');

export function sourceRecord(c: Collection) {
  const parts = [`Wix collection "${c.name}" (${c.productCount} products, id ${c.id})`];
  if (c.menuLabel) parts.push(`header menu "${c.menuLabel}"`);
  if ('homeTile' in c && c.homeTile) parts.push(`homepage tile "${c.homeTile}"`);
  if (c.status === 'draft') {
    parts.push(
      `${DRAFT_REASON[c.sanity] ?? 'Products await verification'}. Kept as an unpublished draft pending legal/regulatory verification; see reports/CATEGORY_CONTENT_RECONCILIATION.md`,
    );
  }
  return { name: c.name, ...(c.menuPath ? { path: c.menuPath } : {}), note: parts.join('; ') + '.' };
}

export function draftCategory(c: Collection, order: number) {
  return {
    _id: `drafts.${c.sanity}`,
    _type: 'category',
    title: { _type: 'localeString', is: c.name, en: c.name },
    slug: { _type: 'slug', current: slugOf(c.sanity) },
    featured: false,
    showInMenu: true,
    archived: false,
    order,
    source: sourceRecord(c),
  };
}

async function main() {
  if (!TOKEN) throw new Error('SANITY_API_WRITE_TOKEN is not set (needed to read drafts and to write).');
  const client = createClient({ projectId: PROJECT_ID, dataset: DATASET, apiVersion: API_VERSION, token: TOKEN, useCdn: false, perspective: 'raw' });
  const ids = inventory.collections.map((c) => c.sanity);
  const docs = new Map(
    (await client.fetch<Doc[]>('*[_id in $ids]{_id, _rev, title, source}', { ids: [...ids, ...ids.map((i) => `drafts.${i}`)] })).map((d) => [d._id, d]),
  );

  const creates: ReturnType<typeof draftCategory>[] = [];
  const patches: { id: string; rev: string; set: Record<string, unknown>; why: string[] }[] = [];
  const skipped: { id: string; why: string }[] = [];
  let order = 20;
  for (const c of inventory.collections) {
    const published = docs.get(c.sanity);
    const draft = docs.get(`drafts.${c.sanity}`);
    if (c.status === 'published') {
      if (!published) skipped.push({ id: c.sanity, why: 'published category missing' });
      else if (draft) skipped.push({ id: c.sanity, why: 'owner has an open draft' });
      else {
        const set: Record<string, unknown> = {};
        const why: string[] = [];
        if (!published.source) {
          set.source = sourceRecord(c);
          why.push('source record');
        }
        const en = MIGRATION_EN[c.sanity];
        if (en && published.title?.en === en.from) {
          set['title.en'] = en.to;
          why.push(`English title "${en.from}" → original "${en.to}"`);
        }
        if (why.length) patches.push({ id: c.sanity, rev: published._rev!, set, why });
      }
    } else if (published || draft) {
      skipped.push({ id: c.sanity, why: published ? 'already published by the owner' : 'draft already exists' });
    } else {
      creates.push(draftCategory(c, order++));
    }
  }

  console.log(`Target: ${PROJECT_ID}/${DATASET}  mode: ${WRITE ? 'WRITE' : 'dry run'}`);
  for (const d of creates) console.log(`${d._id}: create unpublished draft "${d.title.is}"`);
  for (const p of patches) console.log(`${p.id}: ${p.why.join(', ')}`);
  for (const s of skipped) console.log(`${s.id}: SKIPPED (${s.why})`);
  if (!WRITE) return console.log('Dry run only. Re-run with --write to apply.');
  if (!creates.length && !patches.length) return console.log('Nothing to do.');

  const acl = await datasetAcl();
  if (acl !== 'public' && acl !== 'private') throw new Error(`Dataset "${DATASET}" not found or unreadable.`);
  const backup = await exportBackup();
  console.log(`Backup written: ${backup}`);

  const tx = client.transaction();
  for (const d of creates) tx.createIfNotExists(d);
  for (const p of patches) tx.patch(client.patch(p.id).ifRevisionId(p.rev).set(p.set));
  await tx.commit({ visibility: 'sync' });

  const summary = {
    importedAt: new Date().toISOString(),
    target: `${PROJECT_ID}/${DATASET}`,
    backup,
    createdDrafts: creates.map((d) => d._id),
    patched: patches.map((p) => ({ id: p.id, changes: p.why })),
    skipped,
  };
  mkdirSync(path.dirname(LOG), { recursive: true });
  writeFileSync(LOG, JSON.stringify(summary, null, 2) + '\n');
  console.log(`Created ${creates.length} draft(s), patched ${patches.length} document(s); log: ${LOG}`);
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(__filename)) {
  main().catch((e: unknown) => {
    console.error(e instanceof Error ? e.message : e);
    process.exit(1);
  });
}
