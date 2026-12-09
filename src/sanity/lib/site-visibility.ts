/**
 * Why a product is (or is not) on the public website, as the Studio can tell from the
 * document itself. Mirrors APPROVED_PRODUCT_FILTER and the signature check in
 * src/lib/content/sanity-provider.ts; the website server stays the authority.
 *
 * Three kinds of situation are kept apart so the owner can tell them from each other:
 *  - `restriction`: a documented publication restriction (BLOCKERS V13), not a fault;
 *  - `draft` / `unapproved` / `unsigned` / `hidden` / `archived` / `changed`: an editorial state the
 *    owner can change in the Studio;
 *  - a technical fault (e.g. a reference to a category that does not exist) is reported in
 *    `categoryNotes`, whatever the product's own state.
 */
import type { CatalogItem } from './content-health';
import type { CategoryInfo } from './category-admin';
import { LEGAL_TIER_REASONS, legalExclusionTier } from './legal-exclusions';

export type SiteVisibilityKind = 'shown' | 'restriction' | 'archived' | 'hidden' | 'draft' | 'unapproved' | 'unsigned' | 'changed';

export interface SiteVisibility {
  kind: SiteVisibilityKind;
  shown: boolean;
  /** Short Icelandic reason. */
  reason: string;
  /** Problems with the product's categories (shown even when the product itself is on the website). */
  categoryNotes: string[];
}

type Item = Pick<CatalogItem, 'id' | 'slug' | 'archived' | 'hidden' | 'publication' | 'approval' | 'needsReview' | 'categoryIds'>;

export function siteVisibility(item: Item, categories: Pick<CategoryInfo, 'id' | 'title' | 'publication' | 'hidden' | 'archived'>[]): SiteVisibility {
  const byId = new Map(categories.map((c) => [c.id, c]));
  const categoryNotes: string[] = [];
  const missing = item.categoryIds.filter((id) => !byId.has(id));
  const unpublished = item.categoryIds.map((id) => byId.get(id)).filter((c) => c && (c.publication === 'draft' || c.hidden || c.archived));
  if (unpublished.length) categoryNotes.push(`Flokkur ekki á vefnum: ${unpublished.map((c) => c!.title).join(', ')}`);

  const result = (kind: SiteVisibilityKind, reason: string): SiteVisibility => ({ kind, shown: kind === 'shown' || kind === 'changed', reason, categoryNotes });
  if (missing.length)
    categoryNotes.unshift(`Tæknileg villa: vísar í flokk sem er ekki til (${missing.join(', ')})`);

  const tier = legalExclusionTier(item);
  if (tier)
    return result(
      'restriction',
      `Skráð birtingartakmörkun (BLOCKERS V13, flokkur ${tier}): ${LEGAL_TIER_REASONS[tier]}. Bíður ákvörðunar eiganda og lögfræðings; ekki tæknileg villa.`,
    );
  if (item.archived) return result('archived', 'Í geymslu.');
  if (item.hidden) return result('hidden', 'Falin á vefnum (stillt í vörunni).');
  if (item.publication === 'draft') return result('draft', 'Óbirt drög: birta þarf vöruna.');
  // The draft's approval is what the editor shows; the website keeps the published version meanwhile.
  if (item.publication === 'changed') return result('changed', 'Óbirtar breytingar: vefurinn sýnir áfram birtu útgáfuna (ef hún er samþykkt) þar til þær eru birtar og samþykktar.');
  if (item.approval !== 'approved') return result('unapproved', `Ekki samþykkt (${item.approval === 'rejected' ? 'hafnað' : 'bíður samþykkis'}).`);
  if (item.needsReview) return result('unsigned', 'Samþykki vantar undirritun eða er eldra en síðasta breyting: samþykkja aftur.');
  return result('shown', 'Á vefnum.');
}
