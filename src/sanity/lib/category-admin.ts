/**
 * Pure helpers for the "Flokkar" tool, the catalog's category filters and the
 * category picker input. No React, no network (unit tested in Node).
 *
 * Categories are flat documents with an optional `parent` reference (max two
 * levels: parent → subcategory). A category is hidden on the website when
 * `visible === false` (the shared field contract). `showInMenu === false` only
 * keeps it out of the menu and filters (its page still works).
 */
import { slugifyIs } from '../schemaTypes/helpers';
import {
  docTitle,
  firstImageRef,
  groupDocuments,
  latest,
  publicationState,
  updatedAt,
  type DocEntry,
  type PublicationState,
  type SanityDoc,
} from './content-health';

export interface CategoryInfo {
  /** Published id (what product references point to). */
  id: string;
  draftId?: string;
  title: string;
  slug?: string;
  parentId?: string;
  order: number;
  hidden: boolean;
  archived: boolean;
  publication: PublicationState;
  imageRef?: string;
  updatedAt: string;
  /** `showInMenu === false`: left out of the menu and filters, page still reachable. */
  notInMenu: boolean;
}

type CategoryDoc = SanityDoc & {
  slug?: { current?: string };
  parent?: { _ref?: string };
  order?: number;
  visible?: boolean;
  showInMenu?: boolean;
  archived?: boolean;
  image?: { asset?: { _ref?: string } };
};

export const isCategoryHidden = (doc: { visible?: unknown } | undefined): boolean => doc?.visible === false;

export function toCategoryInfo(entry: DocEntry): CategoryInfo {
  const doc = latest(entry) as CategoryDoc;
  const imageRef = doc.image?.asset?._ref ?? firstImageRef(doc);
  return {
    id: entry.id,
    ...(entry.draft ? { draftId: entry.draft._id } : {}),
    title: docTitle(doc),
    ...(doc.slug?.current ? { slug: doc.slug.current } : {}),
    ...(doc.parent?._ref ? { parentId: doc.parent._ref.replace(/^drafts\./, '') } : {}),
    order: typeof doc.order === 'number' ? doc.order : 0,
    hidden: isCategoryHidden(doc),
    archived: doc.archived === true,
    publication: publicationState(entry),
    ...(imageRef ? { imageRef } : {}),
    updatedAt: updatedAt(entry),
    notInMenu: doc.showInMenu === false,
  };
}

/** Every category (published and draft-only) from raw rows or grouped entries. */
export function buildCategoryInfos(rowsOrEntries: SanityDoc[] | DocEntry[]): CategoryInfo[] {
  const entries: DocEntry[] =
    rowsOrEntries.length && '_id' in (rowsOrEntries[0] as object) ? groupDocuments(rowsOrEntries as SanityDoc[]) : (rowsOrEntries as DocEntry[]);
  return entries.filter((e) => e.type === 'category').map(toCategoryInfo);
}

export const byOrderThenTitle = (a: CategoryInfo, b: CategoryInfo) => a.order - b.order || a.title.localeCompare(b.title, 'is');

export interface CategoryTreeNode {
  category: CategoryInfo;
  children: CategoryInfo[];
  /** Human warning when the stored parent cannot be shown as a two-level tree. */
  warning?: string;
}

/**
 * Two-level tree: roots (no parent, or a parent that is missing / itself a
 * subcategory / a cycle) with their subcategories, each level in editor order.
 */
export function buildCategoryTree(categories: CategoryInfo[]): CategoryTreeNode[] {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const isRootLike = (c: CategoryInfo) => !c.parentId || !byId.has(c.parentId) || c.parentId === c.id;
  const roots: CategoryTreeNode[] = [];
  const nodeOf = new Map<string, CategoryTreeNode>();
  const pendingChildren: CategoryInfo[] = [];
  for (const c of [...categories].sort(byOrderThenTitle)) {
    if (isRootLike(c)) {
      const warning = c.parentId === c.id ? 'Flokkurinn vísar á sjálfan sig sem yfirflokk' : c.parentId ? 'Yfirflokkur fannst ekki' : undefined;
      const node: CategoryTreeNode = { category: c, children: [], ...(warning ? { warning } : {}) };
      roots.push(node);
      nodeOf.set(c.id, node);
    } else pendingChildren.push(c);
  }
  for (const c of pendingChildren) {
    const parentNode = nodeOf.get(c.parentId!);
    if (parentNode) parentNode.children.push(c);
    else {
      // Parent is itself a subcategory (3 levels) or the parents form a cycle.
      const node: CategoryTreeNode = { category: c, children: [], warning: 'Of mörg stig – yfirflokkurinn er sjálfur undirflokkur' };
      roots.push(node);
      nodeOf.set(c.id, node);
    }
  }
  return roots;
}

/** The category and all its (direct) subcategories. */
export function withSubcategories(categories: CategoryInfo[], id: string): string[] {
  return [id, ...categories.filter((c) => c.parentId === id && c.id !== id).map((c) => c.id)];
}

/** Products per category: `direct` = in the category itself, `total` = incl. its subcategories (counted once). */
export function productCounts(
  categories: CategoryInfo[],
  products: { id: string; categoryIds: string[] }[],
): Map<string, { direct: number; total: number }> {
  const out = new Map<string, { direct: number; total: number }>();
  for (const c of categories) {
    const ids = new Set(withSubcategories(categories, c.id));
    let direct = 0;
    let total = 0;
    for (const p of products) {
      if (p.categoryIds.includes(c.id)) direct += 1;
      if (p.categoryIds.some((x) => ids.has(x))) total += 1;
    }
    out.set(c.id, { direct, total });
  }
  return out;
}

/**
 * Move a category one step up (-1) or down (+1) among its siblings. Returns the
 * `order` values to write (siblings renumbered 10, 20, 30 … so ties disappear);
 * only categories whose value changes are returned.
 */
export function reorderSiblings(siblings: CategoryInfo[], id: string, direction: -1 | 1): { id: string; order: number }[] {
  const list = [...siblings].sort(byOrderThenTitle);
  const i = list.findIndex((c) => c.id === id);
  const j = i + direction;
  if (i < 0 || j < 0 || j >= list.length) return [];
  [list[i], list[j]] = [list[j]!, list[i]!];
  return list.map((c, k) => ({ id: c.id, order: (k + 1) * 10, before: c.order })).filter((c) => c.order !== c.before).map(({ id: cid, order }) => ({ id: cid, order }));
}

/**
 * Can `parentId` be the parent of `childId`? Max two levels and no cycles:
 * the parent must be a top-level category, not the child itself, and the
 * child must not have subcategories of its own.
 */
export function canSetParent(categories: CategoryInfo[], childId: string | undefined, parentId: string): { ok: true } | { ok: false; reason: string } {
  const parent = categories.find((c) => c.id === parentId);
  if (!parent) return { ok: false, reason: 'Yfirflokkur fannst ekki' };
  if (childId && parentId === childId) return { ok: false, reason: 'Flokkur getur ekki verið eigin yfirflokkur' };
  if (parent.parentId) return { ok: false, reason: 'Aðeins tvö stig: veldu flokk sem er ekki sjálfur undirflokkur' };
  if (childId && categories.some((c) => c.parentId === childId)) return { ok: false, reason: 'Flokkurinn hefur undirflokka og getur því ekki orðið undirflokkur' };
  return { ok: true };
}

/** Next free `order` at the end of a sibling list. */
export const nextOrder = (siblings: CategoryInfo[]) => (siblings.length ? Math.max(...siblings.map((c) => c.order)) + 10 : 10);

/** A unique published-style id for a new category, e.g. "category-ilmkerti" or "category-ilmkerti-2". */
export function newCategoryId(title: string, existingIds: Iterable<string>): string {
  const taken = new Set([...existingIds].map((id) => id.replace(/^drafts\./, '')));
  const base = `category-${slugifyIs(title) || 'nyr-flokkur'}`;
  if (!taken.has(base)) return base;
  for (let n = 2; n < 1000; n++) if (!taken.has(`${base}-${n}`)) return `${base}-${n}`;
  return `${base}-${Date.now().toString(36)}`;
}

/**
 * A new category DRAFT (never published by the Studio tools). The parent is
 * referenced weakly when it is itself only a draft, so the draft can be saved.
 */
export function newCategoryDraft(opts: {
  title: string;
  existingIds: Iterable<string>;
  parent?: CategoryInfo;
  order: number;
}): SanityDoc {
  const id = newCategoryId(opts.title, opts.existingIds);
  const title = opts.title.trim();
  return {
    _id: `drafts.${id}`,
    _type: 'category',
    title: { _type: 'localeString', is: title },
    slug: { _type: 'slug', current: slugifyIs(title) || id.replace(/^category-/, '') },
    visible: true,
    order: opts.order,
    ...(opts.parent
      ? {
          parent:
            opts.parent.publication === 'draft'
              ? { _type: 'reference', _ref: opts.parent.id, _weak: true, _strengthenOnPublish: { type: 'category' } }
              : { _type: 'reference', _ref: opts.parent.id },
        }
      : {}),
  };
}

/** Patch body that shows / hides a category on the website. */
export const visibilityPatch = (visible: boolean): { visible: boolean } => ({ visible });

/** Human status words for a category row. */
export function categoryStatusLabels(c: CategoryInfo): string[] {
  const out: string[] = [];
  if (c.publication === 'draft') out.push('Drög');
  else if (c.publication === 'changed') out.push('Birt með óbirtum breytingum');
  else out.push('Birt');
  if (c.hidden) out.push('Falinn');
  else if (c.notInMenu) out.push('Ekki í valmynd');
  if (c.archived) out.push('Í geymslu');
  return out;
}

/* -------------------------------------------------------------------------- */
/* Category picker (product → categories)                                     */
/* -------------------------------------------------------------------------- */

/** Search a tree by title / slug (accent-insensitive). A matching subcategory keeps its parent visible. */
export function filterCategoryTree(tree: CategoryTreeNode[], query: string, fold: (s: string) => string): CategoryTreeNode[] {
  const q = query.trim() ? fold(query.trim()) : '';
  if (!q) return tree;
  const hit = (c: CategoryInfo) => fold(`${c.title} ${c.slug ?? ''}`).includes(q);
  return tree
    .map((n) => (hit(n.category) ? n : { ...n, children: n.children.filter(hit) }))
    .filter((n) => hit(n.category) || n.children.length > 0);
}

/** A reference to a category for a product's `categories` array (weak while the category is only a draft). */
export function categoryReference(cat: Pick<CategoryInfo, 'id' | 'publication'>, key?: string) {
  const base = { _type: 'reference', ...(key ? { _key: key } : {}), _ref: cat.id };
  return cat.publication === 'draft' ? { ...base, _weak: true, _strengthenOnPublish: { type: 'category' } } : base;
}

/** `_key`s of repeated references (2nd and later occurrence of the same category). */
export function duplicateRefKeys(value: { _key?: string; _ref?: string }[] | undefined): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value ?? []) {
    const ref = item?._ref?.replace(/^drafts\./, '');
    if (!ref) continue;
    if (seen.has(ref) && item._key) out.push(item._key);
    seen.add(ref);
  }
  return out;
}

/** Short status suffix for a category in a picker, e.g. "falinn, drög". */
export const categoryMarks = (c: CategoryInfo) =>
  [c.hidden ? 'falinn' : '', c.archived ? 'í geymslu' : '', c.publication === 'draft' ? 'drög' : ''].filter(Boolean).join(', ');
