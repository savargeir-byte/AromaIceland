/**
 * Bulk management in the Vörur tool: selection, per-record eligibility (with a
 * human reason), the mutations / actions for each operation and a runner that
 * reports every record (succeeded / skipped / failed).
 *
 * Pure apart from the injected client and fetch, so it is unit tested with fakes.
 *
 * Safety rules
 *   - Everything runs with the SIGNED-IN USER's client, so Sanity enforces the
 *     user's own permissions. Publish / unpublish use the Actions API.
 *   - Approval stays server-verified: one POST /api/approval per product
 *     (administrators only; the server re-checks the role every time).
 *   - Products on the legal-exclusion list can only be taken further OFF the
 *     website (unpublish, archive, hide) – never published, approved, shown,
 *     restored or edited in bulk.
 *   - Patches go to the draft when one exists, else to the published document,
 *     so unpublished edits are never overwritten or dropped. Fields that only
 *     change how the website shows a product (availability, hidden, archived –
 *     none of them part of the approval) are also written to the published
 *     version when both exist, so the change is visible at once and stays the
 *     same when the draft is published later.
 */
import { runBulkApproval, bulkApprovalEligibility, type BulkResult } from './bulk-approval';
import type { CatalogItem } from './content-health';
import { LEGAL_EXCLUSION_REASON } from './legal-exclusions';

/* -------------------------------------------------------------------------- */
/* Actions                                                                     */
/* -------------------------------------------------------------------------- */

export type BulkActionId =
  | 'publish'
  | 'approve'
  | 'unpublish'
  | 'archive'
  | 'restore'
  | 'addCategory'
  | 'removeCategory'
  | 'markSoldOut'
  | 'markInStock'
  | 'hide'
  | 'show';

export interface BulkActionMeta {
  id: BulkActionId;
  /** Toolbar label. */
  label: string;
  /** Confirm-button verb, e.g. "Birta". */
  verb: string;
  /** Past participle for results, e.g. "Birt". */
  done: string;
  tone: 'default' | 'primary' | 'positive' | 'caution' | 'critical';
  adminOnly?: boolean;
  /** Changes fields covered by the approval signature (the product leaves the website until re-approved). */
  invalidatesApproval?: boolean;
  /** Changes what the website shows → refresh the website cache afterwards. */
  revalidate: boolean;
  /** One-line explanation shown in the confirmation dialog. */
  explain: string;
}

export const BULK_ACTIONS: Record<BulkActionId, BulkActionMeta> = {
  publish: {
    id: 'publish',
    label: 'Birta valdar',
    verb: 'Birta',
    done: 'Birt',
    tone: 'primary',
    revalidate: true,
    explain: 'Óbirt drög verða birt. Vara birtist gestum aðeins þegar hún er líka samþykkt af stjórnanda.',
  },
  approve: {
    id: 'approve',
    label: 'Samþykkja valdar',
    verb: 'Samþykkja',
    done: 'Samþykkt',
    tone: 'positive',
    adminOnly: true,
    revalidate: false,
    explain: 'Birta útgáfan af hverri vöru verður samþykkt. Vefþjónninn staðfestir að þú sért stjórnandi fyrir hverja vöru og undirritar samþykkið.',
  },
  unpublish: {
    id: 'unpublish',
    label: 'Taka úr birtingu',
    verb: 'Taka úr birtingu',
    done: 'Tekin úr birtingu',
    tone: 'critical',
    revalidate: true,
    explain: 'Birta útgáfan er tekin af vefnum. Efnið geymist sem drög og hægt er að birta það aftur.',
  },
  archive: {
    id: 'archive',
    label: 'Setja í geymslu',
    verb: 'Setja í geymslu',
    done: 'Sett í geymslu',
    tone: 'critical',
    revalidate: true,
    explain: 'Vörurnar hverfa af vefnum strax. Engu er eytt og hægt er að endurheimta þær hvenær sem er.',
  },
  restore: {
    id: 'restore',
    label: 'Endurheimta',
    verb: 'Endurheimta',
    done: 'Endurheimt',
    tone: 'primary',
    revalidate: true,
    explain: 'Vörurnar eru teknar úr geymslu. Þær birtast aftur ef þær eru birtar og samþykki þeirra er enn í gildi.',
  },
  addCategory: {
    id: 'addCategory',
    label: 'Breyta flokki',
    verb: 'Bæta í flokk',
    done: 'Bætt í flokk',
    tone: 'primary',
    invalidatesApproval: true,
    revalidate: true,
    explain: 'Flokknum er bætt við hverja vöru. Aðrir flokkar haldast.',
  },
  removeCategory: {
    id: 'removeCategory',
    label: 'Breyta flokki',
    verb: 'Fjarlægja úr flokki',
    done: 'Fjarlægð úr flokki',
    tone: 'caution',
    invalidatesApproval: true,
    revalidate: true,
    explain: 'Flokkurinn er fjarlægður af hverri vöru. Aðrir flokkar haldast.',
  },
  markSoldOut: {
    id: 'markSoldOut',
    label: 'Merkja uppselda',
    verb: 'Merkja uppselda',
    done: 'Merkt uppseld',
    tone: 'caution',
    revalidate: true,
    explain: 'Vörurnar eru merktar „Uppseld“ á vefnum. Samþykki helst óbreytt.',
  },
  markInStock: {
    id: 'markInStock',
    label: 'Merkja til á lager',
    verb: 'Merkja til á lager',
    done: 'Merkt til á lager',
    tone: 'positive',
    revalidate: true,
    explain: 'Vörurnar eru merktar „Til á lager“ á vefnum. Samþykki helst óbreytt.',
  },
  hide: {
    id: 'hide',
    label: 'Fela á vefnum',
    verb: 'Fela',
    done: 'Falin',
    tone: 'caution',
    revalidate: true,
    explain: 'Vörurnar eru faldar á vefnum strax en haldast birtar og samþykktar í Studio. Samþykki helst óbreytt.',
  },
  show: {
    id: 'show',
    label: 'Sýna á vefnum',
    verb: 'Sýna',
    done: 'Sýnd',
    tone: 'positive',
    revalidate: true,
    explain: 'Vörurnar sjást aftur á vefnum ef þær eru birtar og samþykktar. Samþykki helst óbreytt.',
  },
};

/** Actions a product on the legal-exclusion list may still get (they only take it further off the website). */
const LEGAL_ALLOWED: ReadonlySet<BulkActionId> = new Set(['unpublish', 'archive', 'hide']);

/** Fields that only control how the website shows the product (not in the approval signature). */
const LIVE_FIELD_ACTIONS: ReadonlySet<BulkActionId> = new Set(['archive', 'restore', 'markSoldOut', 'markInStock', 'hide', 'show']);

export interface BulkContext {
  isAdmin: boolean;
  /** Target category for addCategory / removeCategory. */
  category?: { id: string; title: string; draftOnly?: boolean };
}

export type Eligibility = { ok: true } | { ok: false; reason: string };

/* -------------------------------------------------------------------------- */
/* Eligibility                                                                 */
/* -------------------------------------------------------------------------- */

/** What a draft still needs before it may be published (Icelandic field names). */
export function publishProblems(
  item: Pick<CatalogItem, 'hasTitle' | 'slug' | 'imageCount' | 'imagesWithAlt' | 'categoryIds' | 'price'>,
): string[] {
  const missing: string[] = [];
  if (!item.hasTitle) missing.push('heiti');
  if (!item.slug) missing.push('vefslóð');
  if (item.imageCount === 0) missing.push('mynd');
  else if (item.imagesWithAlt === 0) missing.push('lýsingu á mynd');
  if (item.categoryIds.length === 0) missing.push('flokk');
  if (typeof item.price !== 'number') missing.push('verð');
  return missing;
}

export function bulkEligibility(action: BulkActionId, item: CatalogItem, ctx: BulkContext): Eligibility {
  const no = (reason: string): Eligibility => ({ ok: false, reason });
  if (item.legalExcluded && !LEGAL_ALLOWED.has(action)) return no(LEGAL_EXCLUSION_REASON);
  switch (action) {
    case 'publish': {
      if (item.publication === 'published') return no('Engar óbirtar breytingar');
      const missing = publishProblems(item);
      return missing.length ? no(`Vantar ${missing.join(', ')}`) : { ok: true };
    }
    case 'approve':
      if (!ctx.isAdmin) return no('Aðeins stjórnendur geta samþykkt');
      return bulkApprovalEligibility(item);
    case 'unpublish':
      return item.hasPublished ? { ok: true } : no('Ekki birt');
    case 'archive':
      return item.archived ? no('Þegar í geymslu') : { ok: true };
    case 'restore':
      return item.archived ? { ok: true } : no('Ekki í geymslu');
    case 'addCategory':
      if (!ctx.category) return no('Veldu flokk');
      return item.categoryIds.includes(ctx.category.id) ? no('Er þegar í flokknum') : { ok: true };
    case 'removeCategory':
      if (!ctx.category) return no('Veldu flokk');
      if (!item.categoryIds.includes(ctx.category.id)) return no('Er ekki í flokknum');
      return item.categoryIds.length <= 1 ? no('Eini flokkur vörunnar – bættu fyrst við öðrum') : { ok: true };
    case 'markSoldOut':
      return item.availability === 'out_of_stock' ? no('Þegar merkt uppseld') : { ok: true };
    case 'markInStock':
      return item.availability === 'in_stock' ? no('Þegar til á lager') : { ok: true };
    case 'hide':
      return item.hidden ? no('Þegar falin á vefnum') : { ok: true };
    case 'show':
      return item.hidden ? { ok: true } : no('Er ekki falin');
  }
}

export interface BulkPlan {
  eligible: CatalogItem[];
  skipped: { item: CatalogItem; reason: string }[];
  /** Skip reasons with counts, most common first (for the dialog / tooltip). */
  reasons: { reason: string; count: number }[];
  /** Approved products whose approval this operation will invalidate. */
  approvalsInvalidated: { now: number; onPublish: number };
}

export function planBulk(action: BulkActionId, items: CatalogItem[], ctx: BulkContext): BulkPlan {
  const eligible: CatalogItem[] = [];
  const skipped: BulkPlan['skipped'] = [];
  for (const item of items) {
    const e = bulkEligibility(action, item, ctx);
    if (e.ok) eligible.push(item);
    else skipped.push({ item, reason: e.reason });
  }
  const counts = new Map<string, number>();
  for (const s of skipped) counts.set(s.reason, (counts.get(s.reason) ?? 0) + 1);
  const reasons = [...counts].map(([reason, count]) => ({ reason, count })).sort((a, b) => b.count - a.count);
  const approved = eligible.filter((i) => i.approval === 'approved');
  let now = 0;
  let onPublish = 0;
  if (BULK_ACTIONS[action].invalidatesApproval) {
    // Patched in the draft → takes effect when the draft is published; no draft → at once.
    for (const i of approved) if (i.draftId) onPublish += 1;
    else now += 1;
  } else if (action === 'publish') {
    // Publishing changed content of an approved product invalidates its signature.
    now = approved.filter((i) => i.publication === 'changed').length;
  }
  return { eligible, skipped, reasons, approvalsInvalidated: { now, onPublish } };
}

/** "3 af 5 · 2 sleppt: Vantar mynd (1), Bíður lagalegrar staðfestingar (1)" */
export function planSummary(plan: BulkPlan): string {
  const total = plan.eligible.length + plan.skipped.length;
  const head = `${plan.eligible.length} af ${total} breytast`;
  if (!plan.skipped.length) return head;
  return `${head} · ${plan.skipped.length} sleppt: ${plan.reasons.map((r) => `${r.reason} (${r.count})`).join(', ')}`;
}

/* -------------------------------------------------------------------------- */
/* Selection                                                                   */
/* -------------------------------------------------------------------------- */

export type Selection = ReadonlySet<string>;

export const clearSelection = (): Selection => new Set();

export function toggleSelection(sel: Selection, id: string): Selection {
  const next = new Set(sel);
  if (next.has(id)) next.delete(id);
  else next.add(id);
  return next;
}

/** "Velja allar" – add every product on the current page. */
export const selectPage = (sel: Selection, pageItems: { id: string }[]): Selection => new Set([...sel, ...pageItems.map((i) => i.id)]);

/** Remove the current page from the selection (header checkbox when the whole page is selected). */
export function unselectPage(sel: Selection, pageItems: { id: string }[]): Selection {
  const next = new Set(sel);
  for (const i of pageItems) next.delete(i.id);
  return next;
}

/** "Velja allar sem passa við síur" – every product matching the filters, on every page. */
export const selectAllMatching = (filtered: { id: string }[]): Selection => new Set(filtered.map((i) => i.id));

/** Drop ids that no longer exist (e.g. after a reload). */
export function pruneSelection(sel: Selection, existing: { id: string }[]): Selection {
  const ids = new Set(existing.map((i) => i.id));
  const next = new Set([...sel].filter((id) => ids.has(id)));
  return next.size === sel.size ? sel : next;
}

/** Header-checkbox state for a page. */
export function pageSelectionState(sel: Selection, pageItems: { id: string }[]): 'none' | 'some' | 'all' {
  const n = pageItems.filter((i) => sel.has(i.id)).length;
  if (n === 0) return 'none';
  return n === pageItems.length ? 'all' : 'some';
}

/* -------------------------------------------------------------------------- */
/* Mutations                                                                   */
/* -------------------------------------------------------------------------- */

export interface RawPatch {
  id: string;
  set?: Record<string, unknown>;
  unset?: string[];
  setIfMissing?: Record<string, unknown>;
  insert?: { after: string; items: unknown[] };
}
export type RawMutation = { patch: RawPatch };

export type SanityAction =
  | { actionType: 'sanity.action.document.publish'; draftId: string; publishedId: string; ifDraftRevisionId?: string }
  | { actionType: 'sanity.action.document.unpublish'; draftId: string; publishedId: string };

/** Which documents a patch goes to (see the header). */
export function patchTargets(item: Pick<CatalogItem, 'id' | 'draftId' | 'hasPublished'>, liveField: boolean): string[] {
  if (item.draftId && item.hasPublished && liveField) return [item.draftId, item.id];
  if (item.draftId) return [item.draftId];
  return [item.id];
}

const randomKey = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);

function categoryRef(cat: NonNullable<BulkContext['category']>, key?: string) {
  const base = { _type: 'reference', ...(key ? { _key: key } : {}), _ref: cat.id };
  return cat.draftOnly ? { ...base, _weak: true, _strengthenOnPublish: { type: 'category' } } : base;
}

const FIELD_ACTIONS: ReadonlySet<BulkActionId> = new Set([...LIVE_FIELD_ACTIONS, 'addCategory', 'removeCategory']);

/** The patch body for a field action (without the document id). */
function patchBody(action: BulkActionId, item: CatalogItem, ctx: BulkContext, key: () => string): Omit<RawPatch, 'id'> {
  switch (action) {
    case 'archive':
      return { set: { archived: true } };
    case 'restore':
      return { set: { archived: false } };
    case 'hide':
      return { set: { hidden: true } };
    case 'show':
      return { set: { hidden: false } };
    case 'markSoldOut':
      return { set: { availability: 'out_of_stock' } };
    case 'markInStock':
      return { set: { availability: 'in_stock' } };
    case 'addCategory': {
      const cat = ctx.category!;
      return {
        setIfMissing: { categories: [] },
        insert: { after: 'categories[-1]', items: [categoryRef(cat, key())] },
        // A product without any category gets this one as its primary category too.
        ...(item.categoryIds.length === 0 ? { set: { primaryCategory: categoryRef(cat) } } : {}),
      };
    }
    case 'removeCategory': {
      const cat = ctx.category!;
      const body: Omit<RawPatch, 'id'> = { unset: [`categories[_ref=="${cat.id}"]`] };
      if (item.primaryCategoryId === cat.id) {
        const next = item.categoryIds.find((c) => c !== cat.id);
        if (next) body.set = { primaryCategory: { _type: 'reference', _ref: next } };
        else body.unset!.push('primaryCategory');
      }
      return body;
    }
    default:
      throw new Error(`Not a field action: ${action}`);
  }
}

/** The raw mutations for a field action on one product (empty for publish / unpublish / approve). */
export function mutationsFor(action: BulkActionId, item: CatalogItem, ctx: BulkContext, key: () => string = randomKey): RawMutation[] {
  if (!FIELD_ACTIONS.has(action)) return [];
  // Draft and published get the same array keys so the items stay aligned.
  const keys: string[] = [];
  return patchTargets(item, LIVE_FIELD_ACTIONS.has(action)).map((id) => {
    let k = 0;
    const stableKey = () => {
      if (keys[k] === undefined) keys[k] = key();
      return keys[k++]!;
    };
    return { patch: { id, ...patchBody(action, item, ctx, stableKey) } };
  });
}

/** The Actions API request for publish / unpublish. */
export function actionFor(action: 'publish' | 'unpublish', item: CatalogItem): SanityAction {
  const draftId = item.draftId ?? `drafts.${item.id}`;
  if (action === 'publish') {
    return {
      actionType: 'sanity.action.document.publish',
      draftId,
      publishedId: item.id,
      ...(item.draftRev ? { ifDraftRevisionId: item.draftRev } : {}),
    };
  }
  return { actionType: 'sanity.action.document.unpublish', draftId, publishedId: item.id };
}

/* -------------------------------------------------------------------------- */
/* Runner                                                                      */
/* -------------------------------------------------------------------------- */

/** The part of the Sanity client the runner uses (the signed-in user's client). */
export interface BulkClient {
  action(action: SanityAction | SanityAction[], options?: { tag?: string }): Promise<unknown>;
  mutate(mutations: RawMutation[], options?: { tag?: string; visibility?: 'sync' | 'async' | 'deferred' }): Promise<unknown>;
}

export type FetchLike = (input: string, init: { method: string; headers: Record<string, string>; body: string }) => Promise<{
  ok: boolean;
  status: number;
  json: () => Promise<unknown>;
}>;

export type BulkItemStatus = 'succeeded' | 'skipped' | 'failed';

export interface BulkItemResult {
  id: string;
  title: string;
  status: BulkItemStatus;
  message: string;
}

export interface BulkRunSummary {
  action: BulkActionId;
  results: BulkItemResult[];
  succeeded: number;
  skipped: number;
  failed: number;
  /** Website cache refresh after the run (null when not needed / nothing changed). */
  revalidation: { ok: boolean; message: string } | null;
}

/** Human message for a failed Sanity request. */
export function errorMessage(err: unknown): string {
  const e = err as { statusCode?: number; response?: { statusCode?: number }; message?: string; details?: { description?: string } };
  const status = e?.statusCode ?? e?.response?.statusCode;
  if (status === 401) return 'Innskráning rann út – skráðu þig inn aftur';
  if (status === 403) return 'Þú hefur ekki heimild til þessarar aðgerðar';
  if (status === 409) return 'Varan breyttist á meðan – endurhlaðaðu og reyndu aftur';
  if (status === 429) return 'Of margar beiðnir í einu – reyndu aftur eftir smástund';
  const text = e?.details?.description ?? e?.message ?? String(err);
  return `Mistókst: ${text.slice(0, 160)}`;
}

export const REVALIDATE_PATH = '/api/studio-revalidate';
export const REVALIDATE_TYPES = ['product', 'category'] as const;

/** Ask the website to refresh its cache for products and categories. Never throws. */
export async function requestRevalidation(token: string | undefined, fetchImpl: FetchLike): Promise<{ ok: boolean; message: string }> {
  if (!token) return { ok: false, message: 'Vefurinn uppfærist innan fárra mínútna (enginn aðgangslykill til að uppfæra strax).' };
  try {
    const res = await fetchImpl(REVALIDATE_PATH, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
      body: JSON.stringify({ types: [...REVALIDATE_TYPES] }),
    });
    if (res.ok) return { ok: true, message: 'Vefurinn var uppfærður strax.' };
    return { ok: false, message: `Ekki tókst að uppfæra vefinn strax (villa ${res.status}). Breytingarnar birtast innan fárra mínútna.` };
  } catch {
    return { ok: false, message: 'Ekki tókst að ná í vefinn til að uppfæra strax. Breytingarnar birtast innan fárra mínútna.' };
  }
}

export interface RunBulkOptions {
  action: BulkActionId;
  /** Every SELECTED product; ineligible ones are reported as skipped. */
  items: CatalogItem[];
  ctx: BulkContext;
  client: BulkClient;
  /** The signed-in user's token (for /api/approval and /api/studio-revalidate). */
  token: string | undefined;
  fetchImpl?: FetchLike;
  onProgress?: (result: BulkItemResult, done: number, total: number) => void;
  /** Parallel requests (default 3 – kind to Sanity's rate limits). */
  concurrency?: number;
  key?: () => string;
}

export async function runBulk(opts: RunBulkOptions): Promise<BulkRunSummary> {
  const { action, ctx, client, token } = opts;
  const fetchImpl = opts.fetchImpl ?? (globalThis.fetch as unknown as FetchLike);
  const plan = planBulk(action, opts.items, ctx);
  const total = opts.items.length;
  const results: BulkItemResult[] = [];
  const emit = (r: BulkItemResult) => {
    results.push(r);
    opts.onProgress?.(r, results.length, total);
  };
  for (const s of plan.skipped) emit({ id: s.item.id, title: s.item.title, status: 'skipped', message: s.reason });

  const meta = BULK_ACTIONS[action];
  if (action === 'approve') {
    const titleOf = new Map(plan.eligible.map((i) => [i.id, i.title]));
    if (!token) {
      for (const i of plan.eligible) emit({ id: i.id, title: i.title, status: 'failed', message: 'Innskráningin hefur ekki aðgangslykil. Skráðu þig út og inn aftur.' });
    } else {
      await runBulkApproval(
        plan.eligible.map((i) => i.id),
        token,
        (_done, r: BulkResult) =>
          emit({
            id: r.id,
            title: titleOf.get(r.id) ?? r.id,
            status: r.ok ? 'succeeded' : r.message.startsWith('Sleppt') ? 'skipped' : 'failed',
            message: r.message,
          }),
        fetchImpl,
      );
    }
  } else {
    const queue = [...plan.eligible];
    const worker = async () => {
      for (let item = queue.shift(); item; item = queue.shift()) {
        try {
          if (action === 'publish' || action === 'unpublish') {
            await client.action(actionFor(action, item), { tag: 'owner-tools.bulk' });
          } else {
            await client.mutate(mutationsFor(action, item, ctx, opts.key), { tag: 'owner-tools.bulk', visibility: 'async' });
          }
          emit({ id: item.id, title: item.title, status: 'succeeded', message: meta.done });
        } catch (err) {
          emit({ id: item.id, title: item.title, status: 'failed', message: errorMessage(err) });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, Math.min(opts.concurrency ?? 3, queue.length)) }, worker));
  }

  const succeeded = results.filter((r) => r.status === 'succeeded').length;
  const revalidation = meta.revalidate && succeeded > 0 ? await requestRevalidation(token, fetchImpl) : null;
  return {
    action,
    results,
    succeeded,
    skipped: results.filter((r) => r.status === 'skipped').length,
    failed: results.filter((r) => r.status === 'failed').length,
    revalidation,
  };
}
