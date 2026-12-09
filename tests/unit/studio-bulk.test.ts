import { describe, expect, it, vi } from 'vitest';
import { excludedProducts } from '../../scripts/migration/aroma/catalog-review';
import {
  actionFor,
  bulkEligibility,
  clearSelection,
  mutationsFor,
  pageSelectionState,
  patchTargets,
  planBulk,
  planSummary,
  pruneSelection,
  publishProblems,
  requestRevalidation,
  runBulk,
  selectAllMatching,
  selectPage,
  toggleSelection,
  unselectPage,
  type BulkClient,
  type FetchLike,
  type RawMutation,
  type SanityAction,
} from '@/sanity/lib/bulk-ops';
import {
  buildCategoryInfos,
  buildCategoryTree,
  canSetParent,
  categoryReference,
  categoryStatusLabels,
  duplicateRefKeys,
  filterCategoryTree,
  newCategoryDraft,
  newCategoryId,
  nextOrder,
  productCounts,
  reorderSiblings,
  visibilityPatch,
} from '@/sanity/lib/category-admin';
import { buildCatalogItems, filterCatalog, fold, groupDocuments, type CatalogItem, type SanityDoc } from '@/sanity/lib/content-health';
import { isLegallyExcluded, LEGAL_EXCLUDED_SLUGS, LEGAL_EXCLUSION_REASON, normalizeSlug } from '@/sanity/lib/legal-exclusions';
import { saleView } from '@/sanity/lib/pricing-view';

/* -------------------------------------------------------------------------- */
/* Neutral fixtures: no Sanity dataset, no network.                            */
/* -------------------------------------------------------------------------- */

const NOW = new Date('2026-12-09T12:00:00Z');
const ls = (is: string, en = is) => ({ _type: 'localeString', is, en });
const image = (alt = 'Prufumynd') => ({ _type: 'accessibleImage', _key: 'i1', asset: { _type: 'reference', _ref: 'image-abc-800x800-jpg' }, alt: ls(alt) });
const ref = (id: string) => ({ _type: 'reference', _key: `k-${id}`, _ref: id });

const product = (id: string, extra: Record<string, unknown> = {}): SanityDoc => ({
  _id: id,
  _type: 'product',
  _rev: `rev-${id}`,
  _updatedAt: '2026-12-08T10:00:00Z',
  title: ls(`Prufuvara ${id.replace(/^drafts\./, '')}`),
  slug: { current: id.replace(/^drafts\./, '') },
  images: [image()],
  categories: [ref('cat-a')],
  price: 5000,
  availability: 'in_stock',
  approvalStatus: 'pending',
  ...extra,
});

const category = (id: string, extra: Record<string, unknown> = {}): SanityDoc => ({
  _id: id,
  _type: 'category',
  _updatedAt: '2026-12-08T10:00:00Z',
  title: ls(`Flokkur ${id.replace(/^(drafts\.)?cat-/, '').toUpperCase()}`),
  slug: { current: id.replace(/^drafts\./, '') },
  order: 10,
  ...extra,
});

const ROWS: SanityDoc[] = [
  category('cat-a', { order: 10 }),
  category('cat-b', { order: 20 }),
  category('cat-a1', { parent: { _ref: 'cat-a' }, order: 10 }),
  category('cat-a2', { parent: { _ref: 'cat-a' }, order: 20, visible: false }),
  category('drafts.cat-new', { order: 30 }),
  // Draft only, complete → publishable.
  product('drafts.p-draft'),
  // Draft only, missing image alt, price and category.
  product('drafts.p-incomplete', { images: [image('')], categories: [], price: undefined }),
  // Published and approved, no draft.
  product('p-live', { approvalStatus: 'approved', approval: { approvedAt: '2026-12-08T10:00:00Z', signature: 'sig' } }),
  // Published + approved with a newer draft.
  product('p-changed', { approvalStatus: 'approved' }),
  product('drafts.p-changed', { approvalStatus: 'approved', _rev: 'draft-rev-1', price: 4500 }),
  // Sold out, hidden, archived.
  product('p-soldout', { availability: 'out_of_stock', categories: [ref('cat-a'), ref('cat-b')], primaryCategory: { _ref: 'cat-b' } }),
  product('p-hidden', { hidden: true }),
  product('p-archived', { archived: true }),
  // On sale now.
  product('p-sale', { salePrice: 4000, onSale: true, saleEnd: '2026-12-31T00:00:00Z' }),
  // On the legal-exclusion list (imported as a draft).
  product('drafts.product-iron-fist', { slug: { current: 'iron-fist' } }),
];

const entries = groupDocuments(ROWS);
const cats = buildCategoryInfos(entries);
const items = buildCatalogItems(entries, new Map(cats.map((c) => [c.id, c.title])), NOW);
const item = (id: string): CatalogItem => {
  const found = items.find((i) => i.id === id);
  if (!found) throw new Error(`fixture ${id} missing`);
  return found;
};
const ADMIN = { isAdmin: true };
const EDITOR = { isAdmin: false };

/* -------------------------------------------------------------------------- */

describe('legal-exclusion list', () => {
  it('matches the migration register exactly (72 tier R/U products)', () => {
    expect(LEGAL_EXCLUDED_SLUGS).toHaveLength(72);
    expect([...LEGAL_EXCLUDED_SLUGS].map(normalizeSlug).sort()).toEqual(excludedProducts.map((e) => normalizeSlug(e.slug)).sort());
  });

  it('matches by slug (accent-insensitive, like the draft import) and by document id', () => {
    expect(isLegallyExcluded({ slug: 'everest-hard-fist-litil' })).toBe(true);
    expect(isLegallyExcluded({ slug: 'everest-hard-fist-lítil' })).toBe(true);
    expect(isLegallyExcluded({ id: 'drafts.product-kamagra-100mg-pack-of-4', slug: 'renamed-in-studio' })).toBe(true);
    expect(isLegallyExcluded({ id: 'product-prufuvara', slug: 'prufuvara' })).toBe(false);
    expect(item('product-iron-fist').legalExcluded).toBe(true);
  });
});

describe('catalog model and filters', () => {
  it('derives availability, sale, visibility and publish state from raw documents', () => {
    expect(item('p-draft').publication).toBe('draft');
    expect(item('p-changed').publication).toBe('changed');
    expect(item('p-changed').draftRev).toBe('draft-rev-1');
    expect(item('p-sale').sale).toMatchObject({ active: true, percent: 20, state: 'active' });
    expect(item('p-soldout').primaryCategoryId).toBe('cat-b');
    expect(item('p-incomplete').imagesWithAlt).toBe(0);
    expect(item('p-hidden').hidden).toBe(true);
  });

  it('filters by the owner filters (stock, sale, drafts, published, archived, hidden, category scope)', () => {
    const ids = (f: Parameters<typeof filterCatalog>[1]) => filterCatalog(items, f).map((i) => i.id).sort();
    expect(ids({ soldOut: true })).toEqual(['p-soldout']);
    expect(ids({ onSale: true })).toEqual(['p-sale']);
    expect(ids({ hidden: true })).toEqual(['p-hidden']);
    expect(ids({ archived: true })).toEqual(['p-archived']);
    expect(ids({ drafts: true })).toEqual(['p-changed', 'p-draft', 'p-incomplete', 'product-iron-fist']);
    expect(ids({ published: true })).toEqual(['p-archived', 'p-changed', 'p-hidden', 'p-live', 'p-sale', 'p-soldout']);
    expect(ids({ categoryScope: ['cat-b'] })).toEqual(['p-soldout']);
    expect(ids({ inStock: true, published: true })).toEqual(['p-archived', 'p-changed', 'p-hidden', 'p-live', 'p-sale']);
  });
});

describe('bulk eligibility', () => {
  it('publish needs a draft with title, slug, an image with alt text, a category and a price', () => {
    expect(bulkEligibility('publish', item('p-draft'), EDITOR)).toEqual({ ok: true });
    expect(bulkEligibility('publish', item('p-changed'), EDITOR)).toEqual({ ok: true });
    expect(bulkEligibility('publish', item('p-live'), EDITOR)).toEqual({ ok: false, reason: 'Engar óbirtar breytingar' });
    expect(bulkEligibility('publish', item('p-incomplete'), EDITOR)).toEqual({ ok: false, reason: 'Vantar lýsingu á mynd, flokk, verð' });
    expect(publishProblems({ hasTitle: false, imageCount: 0, imagesWithAlt: 0, categoryIds: [], price: 1 })).toEqual(['heiti', 'vefslóð', 'mynd', 'flokk']);
  });

  it('legal-excluded products are never published, approved, shown or edited – only taken further off the site', () => {
    const legal = item('product-iron-fist');
    for (const a of ['publish', 'approve', 'restore', 'show', 'markInStock', 'markSoldOut'] as const) {
      expect(bulkEligibility(a, legal, ADMIN)).toEqual({ ok: false, reason: LEGAL_EXCLUSION_REASON });
    }
    expect(bulkEligibility('addCategory', legal, { ...ADMIN, category: { id: 'cat-b', title: 'B' } })).toEqual({ ok: false, reason: LEGAL_EXCLUSION_REASON });
    expect(bulkEligibility('archive', legal, ADMIN)).toEqual({ ok: true });
    expect(bulkEligibility('hide', legal, ADMIN)).toEqual({ ok: true });
    expect(bulkEligibility('unpublish', legal, ADMIN)).toEqual({ ok: false, reason: 'Ekki birt' });
  });

  it('approve is for administrators only and mirrors the single Approve action', () => {
    expect(bulkEligibility('approve', item('p-live'), EDITOR)).toEqual({ ok: false, reason: 'Aðeins stjórnendur geta samþykkt' });
    expect(bulkEligibility('approve', item('p-soldout'), ADMIN)).toEqual({ ok: true });
    expect(bulkEligibility('approve', item('p-draft'), ADMIN).ok).toBe(false);
    expect(bulkEligibility('approve', item('p-changed'), ADMIN).ok).toBe(false);
  });

  it('field actions explain why a record is skipped', () => {
    expect(bulkEligibility('unpublish', item('p-draft'), EDITOR)).toEqual({ ok: false, reason: 'Ekki birt' });
    expect(bulkEligibility('archive', item('p-archived'), EDITOR)).toEqual({ ok: false, reason: 'Þegar í geymslu' });
    expect(bulkEligibility('restore', item('p-live'), EDITOR)).toEqual({ ok: false, reason: 'Ekki í geymslu' });
    expect(bulkEligibility('markSoldOut', item('p-soldout'), EDITOR)).toEqual({ ok: false, reason: 'Þegar merkt uppseld' });
    expect(bulkEligibility('markInStock', item('p-soldout'), EDITOR)).toEqual({ ok: true });
    expect(bulkEligibility('hide', item('p-hidden'), EDITOR)).toEqual({ ok: false, reason: 'Þegar falin á vefnum' });
    expect(bulkEligibility('show', item('p-live'), EDITOR)).toEqual({ ok: false, reason: 'Er ekki falin' });
    expect(bulkEligibility('addCategory', item('p-live'), EDITOR)).toEqual({ ok: false, reason: 'Veldu flokk' });
    expect(bulkEligibility('addCategory', item('p-live'), { isAdmin: false, category: { id: 'cat-a', title: 'A' } })).toEqual({ ok: false, reason: 'Er þegar í flokknum' });
    expect(bulkEligibility('removeCategory', item('p-live'), { isAdmin: false, category: { id: 'cat-a', title: 'A' } })).toEqual({
      ok: false,
      reason: 'Eini flokkur vörunnar – bættu fyrst við öðrum',
    });
    expect(bulkEligibility('removeCategory', item('p-soldout'), { isAdmin: false, category: { id: 'cat-a', title: 'A' } })).toEqual({ ok: true });
  });

  it('plans counts, groups skip reasons and counts approvals that will be invalidated', () => {
    const plan = planBulk('publish', [item('p-draft'), item('p-changed'), item('p-incomplete'), item('product-iron-fist'), item('p-live')], EDITOR);
    expect(plan.eligible.map((i) => i.id)).toEqual(['p-draft', 'p-changed']);
    expect(plan.skipped).toHaveLength(3);
    expect(plan.approvalsInvalidated).toEqual({ now: 1, onPublish: 0 }); // p-changed is approved with changed content
    expect(planSummary(plan)).toContain('2 af 5 breytast · 3 sleppt');
    expect(planSummary(plan)).toContain(`${LEGAL_EXCLUSION_REASON} (1)`);

    const cat = planBulk('addCategory', [item('p-live'), item('p-changed'), item('p-draft')], { isAdmin: false, category: { id: 'cat-b', title: 'B' } });
    // p-live (approved, no draft) loses approval now; p-changed (approved, has draft) when the draft is published.
    expect(cat.approvalsInvalidated).toEqual({ now: 1, onPublish: 1 });
    expect(planBulk('markSoldOut', [item('p-live')], EDITOR).approvalsInvalidated).toEqual({ now: 0, onPublish: 0 });
  });
});

describe('selection', () => {
  const page = [{ id: 'a' }, { id: 'b' }];
  const matching = [{ id: 'a' }, { id: 'b' }, { id: 'c' }, { id: 'd' }];

  it('selects the page, everything matching the filters, toggles and clears', () => {
    let sel = clearSelection();
    expect(pageSelectionState(sel, page)).toBe('none');
    sel = toggleSelection(sel, 'a');
    expect(pageSelectionState(sel, page)).toBe('some');
    sel = selectPage(sel, page);
    expect([...sel].sort()).toEqual(['a', 'b']);
    expect(pageSelectionState(sel, page)).toBe('all');
    sel = selectAllMatching(matching);
    expect(sel.size).toBe(4);
    sel = unselectPage(sel, page);
    expect([...sel].sort()).toEqual(['c', 'd']);
    sel = toggleSelection(sel, 'c');
    expect([...sel]).toEqual(['d']);
    expect(clearSelection().size).toBe(0);
  });

  it('drops ids that no longer exist and keeps identity when nothing changed', () => {
    const sel = new Set(['a', 'gone']);
    expect([...pruneSelection(sel, page)]).toEqual(['a']);
    const same = new Set(['a']);
    expect(pruneSelection(same, page)).toBe(same);
  });
});

describe('draft handling and mutations', () => {
  const key = () => 'fixed-key';

  it('patches the draft when there is one, else the published document', () => {
    expect(patchTargets(item('p-live'), false)).toEqual(['p-live']);
    expect(patchTargets(item('p-draft'), false)).toEqual(['drafts.p-draft']);
    expect(patchTargets(item('p-changed'), false)).toEqual(['drafts.p-changed']);
    // Website-only fields (not in the approval) go to both, so the change is live and survives the draft's publish.
    expect(patchTargets(item('p-changed'), true)).toEqual(['drafts.p-changed', 'p-changed']);
  });

  it('category changes only touch the draft of a changed product and keep its other edits', () => {
    const ctx = { isAdmin: false, category: { id: 'cat-b', title: 'B' } };
    const m = mutationsFor('addCategory', item('p-changed'), ctx, key);
    expect(m).toEqual([
      { patch: { id: 'drafts.p-changed', setIfMissing: { categories: [] }, insert: { after: 'categories[-1]', items: [{ _type: 'reference', _key: 'fixed-key', _ref: 'cat-b' }] } } },
    ]);
    // A draft-only category is referenced weakly until it is published.
    const weak = mutationsFor('addCategory', item('p-live'), { isAdmin: false, category: { id: 'cat-new', title: 'Ný', draftOnly: true } }, key);
    expect(weak[0]!.patch.insert!.items[0]).toMatchObject({ _ref: 'cat-new', _weak: true, _strengthenOnPublish: { type: 'category' } });
  });

  it('removing the primary category moves "primary" to the next category', () => {
    const m = mutationsFor('removeCategory', item('p-soldout'), { isAdmin: false, category: { id: 'cat-b', title: 'B' } });
    expect(m).toEqual([{ patch: { id: 'p-soldout', unset: ['categories[_ref=="cat-b"]'], set: { primaryCategory: { _type: 'reference', _ref: 'cat-a' } } } }]);
  });

  it('availability / visibility / archive are plain sets; publish uses the Actions API with the draft revision', () => {
    expect(mutationsFor('markSoldOut', item('p-live'), EDITOR)).toEqual([{ patch: { id: 'p-live', set: { availability: 'out_of_stock' } } }]);
    expect(mutationsFor('hide', item('p-changed'), EDITOR).map((x) => x.patch.id)).toEqual(['drafts.p-changed', 'p-changed']);
    expect(mutationsFor('publish', item('p-draft'), EDITOR)).toEqual([]);
    expect(actionFor('publish', item('p-changed'))).toEqual({
      actionType: 'sanity.action.document.publish',
      draftId: 'drafts.p-changed',
      publishedId: 'p-changed',
      ifDraftRevisionId: 'draft-rev-1',
    });
    expect(actionFor('unpublish', item('p-live'))).toEqual({ actionType: 'sanity.action.document.unpublish', draftId: 'drafts.p-live', publishedId: 'p-live' });
  });
});

/* -------------------------------------------------------------------------- */
/* Runner with fake client / fetch                                             */
/* -------------------------------------------------------------------------- */

function fakeClient(failIds: Set<string>, status = 500) {
  const actions: SanityAction[] = [];
  const mutations: RawMutation[][] = [];
  const fail = (id: string) => {
    const err = Object.assign(new Error(`fake failure for ${id}`), { statusCode: status });
    return Promise.reject(err);
  };
  const client: BulkClient = {
    action: vi.fn(async (a: SanityAction | SanityAction[]) => {
      const one = Array.isArray(a) ? a[0]! : a;
      actions.push(one);
      if (failIds.has(one.publishedId)) return fail(one.publishedId);
      return { transactionId: 'tx' };
    }),
    mutate: vi.fn(async (m: RawMutation[]) => {
      mutations.push(m);
      const id = m[0]!.patch.id.replace(/^drafts\./, '');
      if (failIds.has(id)) return fail(id);
      return { transactionId: 'tx' };
    }),
  };
  return { client, actions, mutations };
}

type Call = { url: string; headers: Record<string, string>; body: unknown };
function fakeFetch(statusFor: (url: string, body: { documentId?: string }) => number, calls: Call[]): FetchLike {
  return vi.fn(async (url: string, init: { method: string; headers: Record<string, string>; body: string }) => {
    const body = JSON.parse(init.body) as { documentId?: string };
    calls.push({ url, headers: init.headers, body });
    const status = statusFor(url, body);
    return { ok: status >= 200 && status < 300, status, json: async () => ({}) };
  });
}

describe('runBulk', () => {
  it('reports succeeded / skipped / failed per record when some writes fail, then revalidates the website', async () => {
    const { client, actions } = fakeClient(new Set(['p-changed']), 409);
    const calls: Call[] = [];
    const progress: number[] = [];
    const summary = await runBulk({
      action: 'publish',
      items: [item('p-draft'), item('p-changed'), item('p-incomplete'), item('product-iron-fist')],
      ctx: EDITOR,
      client,
      token: 'user-token',
      fetchImpl: fakeFetch(() => 200, calls),
      onProgress: (_r, done) => progress.push(done),
    });
    expect(summary).toMatchObject({ succeeded: 1, skipped: 2, failed: 1 });
    expect(summary.results.find((r) => r.id === 'p-changed')).toMatchObject({ status: 'failed', message: 'Varan breyttist á meðan – endurhlaðaðu og reyndu aftur' });
    expect(summary.results.find((r) => r.id === 'product-iron-fist')).toMatchObject({ status: 'skipped', message: LEGAL_EXCLUSION_REASON });
    expect(actions.map((a) => a.publishedId).sort()).toEqual(['p-changed', 'p-draft']); // never the legal-excluded one
    expect(progress).toEqual([1, 2, 3, 4]);
    // Revalidation after a successful publish, with the user's token.
    expect(calls).toEqual([
      { url: '/api/studio-revalidate', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer user-token' }, body: { types: ['product', 'category'] } },
    ]);
    expect(summary.revalidation).toEqual({ ok: true, message: 'Vefurinn var uppfærður strax.' });
  });

  it('a failing revalidation is only a warning', async () => {
    const { client } = fakeClient(new Set());
    const summary = await runBulk({
      action: 'markSoldOut',
      items: [item('p-live'), item('p-sale')],
      ctx: EDITOR,
      client,
      token: 'user-token',
      fetchImpl: fakeFetch(() => 503, []),
    });
    expect(summary).toMatchObject({ succeeded: 2, failed: 0 });
    expect(summary.revalidation?.ok).toBe(false);
    expect(summary.revalidation?.message).toContain('503');
    // Network error is tolerated too.
    const thrown = await requestRevalidation('t', async () => {
      throw new Error('offline');
    });
    expect(thrown.ok).toBe(false);
    expect((await requestRevalidation(undefined, fakeFetch(() => 200, []))).ok).toBe(false);
  });

  it('does not revalidate when nothing succeeded', async () => {
    const { client } = fakeClient(new Set(['p-live']));
    const calls: Call[] = [];
    const summary = await runBulk({ action: 'hide', items: [item('p-live')], ctx: EDITOR, client, token: 't', fetchImpl: fakeFetch(() => 200, calls) });
    expect(summary.failed).toBe(1);
    expect(summary.revalidation).toBeNull();
    expect(calls).toHaveLength(0);
  });

  it('patches the draft of a changed product (category) and both versions for availability', async () => {
    const { client, mutations } = fakeClient(new Set());
    await runBulk({
      action: 'addCategory',
      items: [item('p-changed')],
      ctx: { isAdmin: false, category: { id: 'cat-b', title: 'B' } },
      client,
      token: 't',
      fetchImpl: fakeFetch(() => 200, []),
    });
    expect(mutations[0]!.map((m) => m.patch.id)).toEqual(['drafts.p-changed']);
    await runBulk({ action: 'markInStock', items: [item('p-soldout')], ctx: EDITOR, client, token: 't', fetchImpl: fakeFetch(() => 200, []) });
    expect(mutations[1]!.map((m) => m.patch.id)).toEqual(['p-soldout']);
  });

  it('approve: non-administrators are skipped without any request', async () => {
    const { client } = fakeClient(new Set());
    const calls: Call[] = [];
    const summary = await runBulk({ action: 'approve', items: [item('p-live'), item('p-soldout')], ctx: EDITOR, client, token: 't', fetchImpl: fakeFetch(() => 200, calls) });
    expect(summary).toMatchObject({ succeeded: 0, skipped: 2 });
    expect(calls).toHaveLength(0);
  });

  it('approve: one server-verified /api/approval call per item; a 403 is reported and the rest skipped', async () => {
    const { client } = fakeClient(new Set());
    const calls: Call[] = [];
    const summary = await runBulk({
      action: 'approve',
      items: [item('p-soldout'), item('p-hidden'), item('p-sale'), item('product-iron-fist')],
      ctx: ADMIN,
      client,
      token: 'admin-token',
      fetchImpl: fakeFetch((url, body) => (url === '/api/approval' && body.documentId === 'p-hidden' ? 403 : 200), calls),
    });
    const approvalCalls = calls.filter((c) => c.url === '/api/approval');
    expect(approvalCalls.map((c) => (c.body as { documentId: string }).documentId)).toEqual(['p-soldout', 'p-hidden']);
    expect(approvalCalls[0]!.headers.Authorization).toBe('Bearer admin-token');
    expect(summary.results.find((r) => r.id === 'p-soldout')?.status).toBe('succeeded');
    expect(summary.results.find((r) => r.id === 'p-hidden')).toMatchObject({ status: 'failed', message: 'Aðeins stjórnendur geta samþykkt' });
    expect(summary.results.find((r) => r.id === 'p-sale')).toMatchObject({ status: 'skipped' });
    expect(summary.results.find((r) => r.id === 'product-iron-fist')).toMatchObject({ status: 'skipped', message: LEGAL_EXCLUSION_REASON });
    // /api/approval refreshes the website itself – no extra revalidate call.
    expect(calls.some((c) => c.url === '/api/studio-revalidate')).toBe(false);
    expect(summary.revalidation).toBeNull();
  });

  it('permission errors from Sanity are reported per record', async () => {
    const { client } = fakeClient(new Set(['p-live']), 403);
    const summary = await runBulk({ action: 'unpublish', items: [item('p-live'), item('p-sale')], ctx: EDITOR, client, token: 't', fetchImpl: fakeFetch(() => 200, []) });
    expect(summary.results.find((r) => r.id === 'p-live')).toMatchObject({ status: 'failed', message: 'Þú hefur ekki heimild til þessarar aðgerðar' });
    expect(summary.results.find((r) => r.id === 'p-sale')?.status).toBe('succeeded');
  });
});

/* -------------------------------------------------------------------------- */

describe('category management helpers', () => {
  it('builds a two-level tree incl. drafts and hidden categories, in editor order', () => {
    const tree = buildCategoryTree(cats);
    expect(tree.map((n) => n.category.id)).toEqual(['cat-a', 'cat-b', 'cat-new']);
    expect(tree[0]!.children.map((c) => c.id)).toEqual(['cat-a1', 'cat-a2']);
    expect(cats.find((c) => c.id === 'cat-a2')!.hidden).toBe(true);
    expect(cats.find((c) => c.id === 'cat-new')!.publication).toBe('draft');
  });

  it('shows broken parents as top-level rows with a warning (3 levels or a cycle)', () => {
    const odd = buildCategoryInfos([category('x'), category('y', { parent: { _ref: 'x' } }), category('z', { parent: { _ref: 'y' } }), category('self', { parent: { _ref: 'self' } })]);
    const tree = buildCategoryTree(odd);
    expect(tree.find((n) => n.category.id === 'z')?.warning).toMatch(/Of mörg stig/);
    expect(tree.find((n) => n.category.id === 'self')?.warning).toMatch(/sjálfan sig/);
  });

  it('counts products per category, with subcategories counted once', () => {
    const counts = productCounts(cats, [
      { id: '1', categoryIds: ['cat-a'] },
      { id: '2', categoryIds: ['cat-a', 'cat-a1'] },
      { id: '3', categoryIds: ['cat-a2'] },
    ]);
    expect(counts.get('cat-a')).toEqual({ direct: 2, total: 3 });
    expect(counts.get('cat-a1')).toEqual({ direct: 1, total: 1 });
  });

  it('reorders siblings up / down and renumbers only what changes', () => {
    const roots = buildCategoryTree(cats).map((n) => n.category); // orders 10, 20, 30
    expect(reorderSiblings(roots, 'cat-b', -1)).toEqual([
      { id: 'cat-b', order: 10 },
      { id: 'cat-a', order: 20 },
    ]);
    expect(reorderSiblings(roots, 'cat-a', -1)).toEqual([]);
    expect(reorderSiblings(roots, 'cat-new', 1)).toEqual([]);
    expect(nextOrder(roots)).toBe(40);
  });

  it('allows max two levels and no cycles', () => {
    expect(canSetParent(cats, 'cat-b', 'cat-a')).toEqual({ ok: true });
    expect(canSetParent(cats, 'cat-b', 'cat-a1').ok).toBe(false); // parent is itself a subcategory
    expect(canSetParent(cats, 'cat-a', 'cat-b').ok).toBe(false); // cat-a has subcategories
    expect(canSetParent(cats, 'cat-a', 'cat-a').ok).toBe(false);
  });

  it('creates new category drafts with unique ids, and a weak parent reference while the parent is a draft', () => {
    expect(newCategoryId('Flokkur A', ['cat-a', 'category-flokkur-a', 'drafts.category-flokkur-a-2'])).toBe('category-flokkur-a-3');
    const draft = newCategoryDraft({ title: ' Þægindi ', existingIds: [], parent: cats.find((c) => c.id === 'cat-new')!, order: 40 });
    expect(draft).toMatchObject({
      _id: 'drafts.category-thaegindi',
      _type: 'category',
      title: { is: 'Þægindi' },
      slug: { current: 'thaegindi' },
      visible: true,
      order: 40,
      parent: { _ref: 'cat-new', _weak: true },
    });
    const strong = newCategoryDraft({ title: 'Undir', existingIds: [], parent: cats.find((c) => c.id === 'cat-a')!, order: 10 });
    expect(strong.parent).toEqual({ _type: 'reference', _ref: 'cat-a' });
  });

  it('hidden means `visible: false`; `showInMenu: false` only leaves the menu', () => {
    expect(visibilityPatch(false)).toEqual({ visible: false });
    const menuOnly = buildCategoryInfos([category('menu-only', { showInMenu: false })])[0]!;
    expect(menuOnly).toMatchObject({ hidden: false, notInMenu: true });
    expect(categoryStatusLabels(menuOnly)).toEqual(['Birt', 'Ekki í valmynd']);
    expect(categoryStatusLabels(cats.find((c) => c.id === 'cat-a2')!)).toEqual(['Birt', 'Falinn']);
  });

  it('picker: search keeps parents of matching subcategories, refs are weak for drafts, duplicates are found', () => {
    const tree = buildCategoryTree(cats);
    const found = filterCategoryTree(tree, 'flokkur a1', fold);
    expect(found.map((n) => n.category.id)).toEqual(['cat-a']);
    expect(found[0]!.children.map((c) => c.id)).toEqual(['cat-a1']);
    expect(categoryReference({ id: 'cat-new', publication: 'draft' }, 'k')).toMatchObject({ _key: 'k', _ref: 'cat-new', _weak: true });
    expect(categoryReference({ id: 'cat-a', publication: 'published' })).toEqual({ _type: 'reference', _ref: 'cat-a' });
    expect(duplicateRefKeys([{ _key: '1', _ref: 'a' }, { _key: '2', _ref: 'b' }, { _key: '3', _ref: 'a' }])).toEqual(['3']);
  });
});

describe('pricing preview wording (rules from src/lib/content/pricing.ts)', () => {
  it('explains each sale state', () => {
    expect(saleView({ price: 8000 }, NOW)).toMatchObject({ state: 'none', active: false });
    expect(saleView({ price: 8000, salePrice: 6400 }, NOW)).toMatchObject({ state: 'active', active: true, percent: 20, label: 'Á tilboði núna (−20%)' });
    expect(saleView({ price: 8000, salePrice: 6400, onSale: false }, NOW)).toMatchObject({ state: 'off', active: false, percent: 20 });
    expect(saleView({ price: 8000, salePrice: 6400, saleStart: '2027-01-01T00:00:00Z' }, NOW)).toMatchObject({ state: 'scheduled', active: false });
    expect(saleView({ price: 8000, salePrice: 6400, saleEnd: '2026-12-01T00:00:00Z' }, NOW)).toMatchObject({ state: 'ended', active: false });
    expect(saleView({ price: 8000, salePrice: 9000 }, NOW)).toMatchObject({ state: 'invalid', active: false, percent: null });
  });
});
