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

/** Sale price is optional, but when set it must be a whole number lower than the regular price. */
export function validateSalePrice(salePrice: unknown, price: unknown): true | string {
  if (salePrice === undefined || salePrice === null) return true;
  if (typeof salePrice !== 'number' || !Number.isInteger(salePrice) || salePrice < 0) {
    return 'Tilboðsverð þarf að vera heil tala í krónum (sale price must be a whole ISK amount).';
  }
  if (typeof price !== 'number') return 'Settu fyrst inn verð (set the regular price first).';
  if (salePrice >= price) {
    return 'Tilboðsverð þarf að vera lægra en verðið (sale price must be lower than the regular price).';
  }
  return true;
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
