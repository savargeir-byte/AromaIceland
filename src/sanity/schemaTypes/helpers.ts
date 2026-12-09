/**
 * Pure schema helpers (validation, slugify, permission checks).
 * Kept free of React / Studio UI imports so they can be unit tested in Node.
 */
import { getPublishedId, type SlugIsUniqueValidator, type ValidationContext } from 'sanity';
import { LEGAL_PAGE_KEYS, STUDIO_API_VERSION } from './constants';

const ICELANDIC_MAP: Record<string, string> = {
  á: 'a',
  ð: 'd',
  é: 'e',
  í: 'i',
  ó: 'o',
  ú: 'u',
  ý: 'y',
  þ: 'th',
  æ: 'ae',
  ö: 'o',
};

/** URL-safe slug with Icelandic transliteration (þ → th, æ → ae, ð → d …). */
export function slugifyIs(input: string, maxLength = 96): string {
  return input
    .toLowerCase()
    .replace(/[áðéíóúýþæö]/g, (ch) => ICELANDIC_MAP[ch] ?? ch)
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLength)
    .replace(/-+$/g, '');
}

/** Ids of the current document (published + draft) so it does not collide with itself. */
function selfIds(documentId: string): { published: string; draft: string } {
  const published = getPublishedId(documentId);
  return { published, draft: `drafts.${published}` };
}

/**
 * Slug must be unique across documents of the SAME type (a product and a
 * category may share a slug because their URLs differ).
 */
export const isUniqueAcrossType: SlugIsUniqueValidator = async (slug, context) => {
  const { document, getClient } = context;
  if (!document?._id || !document._type) return true;
  const { published, draft } = selfIds(document._id);
  const client = getClient({ apiVersion: STUDIO_API_VERSION });
  const query =
    'count(*[_type == $type && slug.current == $slug && !(_id in [$published, $draft]) && !(_id in path("versions.**"))])';
  const count = await client.fetch<number>(query, { type: document._type, slug, published, draft });
  return count === 0;
};

/** Each page key (about, terms …) may only be used by one page document. */
export async function validateUniquePageKey(
  key: string | undefined,
  context: ValidationContext,
): Promise<true | string> {
  const { document, getClient } = context;
  if (!key || !document?._id) return true;
  const { published, draft } = selfIds(document._id);
  const client = getClient({ apiVersion: STUDIO_API_VERSION });
  const count = await client.fetch<number>(
    'count(*[_type == "page" && key == $key && !(_id in [$published, $draft]) && !(_id in path("versions.**"))])',
    { key, published, draft },
  );
  return count === 0 ? true : 'Önnur síða notar þegar þennan lykil (another page already uses this page key).';
}

/**
 * Sale price: a whole number above 0 and lower than the regular price. Optional,
 * except when the product is switched on sale ("Á tilboði") – then it is required.
 */
export function validateSalePrice(salePrice: unknown, price: unknown, onSale?: unknown): true | string {
  if (salePrice === undefined || salePrice === null) {
    return onSale === true
      ? 'Settu inn tilboðsverð eða slökktu á „Á tilboði“ (a sale price is required while the product is on sale).'
      : true;
  }
  if (typeof salePrice !== 'number' || !Number.isInteger(salePrice) || salePrice <= 0) {
    return 'Tilboðsverð þarf að vera heil tala í krónum, hærri en 0 (sale price must be a whole ISK amount above 0).';
  }
  if (typeof price !== 'number') return 'Settu fyrst inn verð (set the regular price first).';
  if (salePrice >= price) {
    return 'Tilboðsverð þarf að vera lægra en verðið (sale price must be lower than the regular price).';
  }
  return true;
}

/** Warning (not an error): a sale price is entered but the "Á tilboði" switch is off, so the offer is not shown. */
export function saleSwitchWarning(salePrice: unknown, onSale: unknown): true | string {
  return onSale === false && typeof salePrice === 'number'
    ? 'Tilboðsverð er skráð en slökkt er á „Á tilboði“ – vefurinn sýnir venjulegt verð.'
    : true;
}

/** The primary category must be one of the product's categories. */
export function validatePrimaryCategory(
  primary: { _ref?: string } | null | undefined,
  categories: readonly ({ _ref?: string } | null | undefined)[] | null | undefined,
): true | string {
  if (!primary?._ref) return true;
  const chosen = new Set((categories ?? []).flatMap((c) => (c?._ref ? [getPublishedId(c._ref)] : [])));
  return chosen.has(getPublishedId(primary._ref))
    ? true
    : 'Aðalflokkurinn þarf að vera einn af flokkum vörunnar – bættu honum við í „Flokkar“ eða veldu annan.';
}

/**
 * Category parent rules (pure): not itself, no cycle, and at most two levels –
 * the parent must be a top-level category and a category with subcategories
 * cannot become a subcategory. `parentOf` maps published category id → its
 * parent's published id (or undefined), as currently stored.
 */
export function checkCategoryParent(
  selfId: string,
  parentId: string | undefined,
  parentOf: ReadonlyMap<string, string | undefined>,
): true | string {
  if (!parentId) return true;
  const self = getPublishedId(selfId);
  const parent = getPublishedId(parentId);
  if (parent === self) return 'Flokkur getur ekki verið sinn eigin yfirflokkur.';
  const seen = new Set<string>();
  for (let cur: string | undefined = parent; cur; cur = parentOf.get(cur)) {
    if (cur === self || seen.has(cur)) return 'Hringtilvísun: yfirflokkurinn er undir þessum flokki. Veldu annan yfirflokk.';
    seen.add(cur);
  }
  if (parentOf.get(parent)) {
    return 'Yfirflokkurinn er sjálfur undirflokkur. Aðeins tvö þrep eru leyfð (yfirflokkur › undirflokkur).';
  }
  for (const [id, p] of parentOf) {
    if (p === self && id !== self) {
      return 'Þessi flokkur hefur undirflokka og getur því ekki orðið undirflokkur (aðeins tvö þrep eru leyfð).';
    }
  }
  return true;
}

/** Studio validator for `category.parent`: reads the stored tree (drafts override published) and applies checkCategoryParent. */
export async function validateCategoryParent(
  value: { _ref?: string } | undefined,
  context: ValidationContext,
): Promise<true | string> {
  const { document, getClient } = context;
  if (!value?._ref || !document?._id) return true;
  const client = getClient({ apiVersion: STUDIO_API_VERSION });
  const rows = await client.fetch<{ _id: string; parent?: string | null }[]>(
    '*[_type == "category" && !(_id in path("versions.**"))]{ _id, "parent": parent._ref }',
  );
  const parentOf = new Map<string, string | undefined>();
  // Published first, then drafts, so the editor's unpublished changes win.
  for (const row of [...rows].sort((a, b) => Number(a._id.startsWith('drafts.')) - Number(b._id.startsWith('drafts.')))) {
    parentOf.set(getPublishedId(row._id), row.parent ? getPublishedId(row.parent) : undefined);
  }
  return checkCategoryParent(document._id, value._ref, parentOf);
}

export interface LegalApprovalFields {
  isLegal?: boolean;
  status?: 'draft' | 'approved';
  approvedBy?: string;
  approvedAt?: string;
}

/**
 * A legal / policy page can only be marked "approved" when the owner who
 * approved it AND the approval time are recorded explicitly.
 */
export function validateLegalApproval(doc: LegalApprovalFields | undefined): true | string {
  if (!doc?.isLegal || doc.status !== 'approved') return true;
  if (!doc.approvedBy?.trim()) {
    return 'Samþykktar lagasíður þurfa nafn þess sem samþykkti (approved legal pages must name the owner who approved them).';
  }
  if (!doc.approvedAt) {
    return 'Samþykktar lagasíður þurfa dagsetningu samþykkis (must record when they were approved).';
  }
  return true;
}

/** Warn when a page key that is a legal text is not flagged as legal. */
export function validateLegalKey(key: string | undefined, isLegal: boolean | undefined): true | string {
  if (key && (LEGAL_PAGE_KEYS as readonly string[]).includes(key) && !isLegal) {
    return 'Skilmálar, persónuvernd og vafrakökur ættu að vera merktar sem lagasíður svo þær þurfi samþykki eiganda.';
  }
  return true;
}

/** End date must come after start date when both are set. */
export function validateDateRange(startsAt: unknown, endsAt: unknown): true | string {
  if (typeof startsAt !== 'string' || typeof endsAt !== 'string') return true;
  return Date.parse(endsAt) > Date.parse(startsAt)
    ? true
    : 'Lokadagsetning þarf að vera á eftir upphafsdagsetningu (end date must be after the start date).';
}

/** Only Studio administrators may approve products or legal pages. */
export function isAdministrator(user: { roles?: { name: string }[] } | null | undefined): boolean {
  return Boolean(user?.roles?.some((role) => role.name === 'administrator'));
}
