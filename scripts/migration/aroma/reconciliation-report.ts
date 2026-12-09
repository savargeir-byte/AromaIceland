/**
 * Category and content reconciliation report: every one of the 112 source
 * products and every original page/category, with its status on the new site
 * and the reason for each exclusion.
 *
 *   npx tsx scripts/migration/aroma/reconciliation-report.ts
 *
 * Inputs (all tracked): content-import/inventory/{source-register,catalog-review,
 * offers,old-site-categories,wix-collections}.json and the catalog-review module.
 * Output: reports/CATEGORY_CONTENT_RECONCILIATION.md (regenerate, never hand-edit
 * the tables).
 */
import { writeFileSync } from 'node:fs';
import register from '../../../content-import/inventory/source-register.json';
import review from '../../../content-import/inventory/catalog-review.json';
import offers from '../../../content-import/inventory/offers.json';
import oldCats from '../../../content-import/inventory/old-site-categories.json';
import wix from '../../../content-import/inventory/wix-collections.json';
import snapshot from '../../../reports/sanity-production-snapshot.json';
import draftLog from '../../../reports/sanity-old-catalog-drafts-log.json';
import { candidateProducts, excludedProducts } from './catalog-review';

const OUT = 'reports/CATEGORY_CONTENT_RECONCILIATION.md';
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const oldSlug = (url: string) => decodeURIComponent(url.split('/product-page/')[1] ?? '');
const cell = (s: string) => s.replace(/\|/g, '\\|').replace(/\s+/g, ' ').trim();

const excluded = new Map(excludedProducts.map((e) => [norm(e.slug), e]));
const candidates = new Map(candidateProducts.map((c) => [norm(c.oldSlug), c]));
const offerBySlug = new Map(offers.items.map((o) => [o.slug, o]));
const catLabel = new Map(oldCats.categories.map((c) => [c.path, c.label]));

/** Where each original category page lives now (or why it does not). */
const CATEGORY_DECISION: Record<string, { path?: { is: string; en: string }; decision: string }> = {
  '/services-8': { decision: 'Not published – alkyl-nitrite inhalants awaiting legal verification' },
  '/services-8-1': { path: { is: '/is/flokkar/kynlifstaeki', en: '/en/categories/kynlifstaeki' }, decision: 'Migrated as "Kynlífstæki / Sex Toys" (lawful items); the poppers accessories listed here stay excluded' },
  '/services-8-2': { decision: 'Excluded – prescription medicines; the one poppers product listed here is also excluded' },
  '/services-8-3': { path: { is: '/is/flokkar/sleipiefni', en: '/en/categories/sleipiefni' }, decision: 'Migrated in full as "Sleipiefni / Lubes"' },
  '/poppers-pack': { path: { is: '/is/flokkar/tilbod', en: '/en/categories/tilbod' }, decision: 'Restored as "Tilboð / Offers" with the lawful offers only (§4)' },
};

/** Old-site category pages that listed each product. */
const listedOn = new Map<string, string[]>();
for (const c of oldCats.categories) for (const s of c.products) listedOn.set(s, [...(listedOn.get(s) ?? []), c.path]);

type Group = 'lawful' | 'medicine' | 'poppers' | 'spray' | 'inhaler';
const groupOf = (reason: string | undefined, tier: string): Group => {
  if (tier === 'A') return 'lawful';
  if (tier === 'R') return 'medicine';
  if (/inhal/i.test(reason ?? '') && /accessory/i.test(reason ?? '')) return 'inhaler';
  if (/spray/i.test(reason ?? '')) return 'spray';
  return 'poppers';
};
const GROUP_LABEL: Record<Group, string> = {
  lawful: 'Lawful adult product / accessory',
  medicine: 'Prescription medicine (PDE5 inhibitor)',
  poppers: 'Alkyl-nitrite inhalant ("poppers")',
  spray: 'Delay / numbing spray',
  inhaler: 'Accessory made for inhaling poppers',
};

const rows = register.products.map((p, i) => {
  const slug = norm(oldSlug(p.url));
  const ex = excluded.get(slug);
  const cand = candidates.get(slug);
  const group = groupOf(ex?.reason, p.tier);
  const newSlug = cand?.slug;
  const offer = newSlug ? offerBySlug.get(newSlug) : undefined;
  const draft = draftLog.created.find((d) => d.slug === oldSlug(p.url));
  const newCats = cand ? [...cand.categories, ...(offer ? [offers.category] : [])] : (draft?.categories ?? []).map((id) => id.replace(/^category-/, ''));
  return {
    n: i + 1,
    slug: oldSlug(p.url),
    name: p.name,
    tier: p.tier,
    group,
    old: (listedOn.get(slug) ?? []).map((path) => catLabel.get(path)!).join(', ') || '–',
    status: p.tier === 'A' ? (offer ? 'Published (preview) + Offer' : 'Published (preview)') : draft ? 'Not on site · Sanity draft (unpublished)' : 'Excluded',
    where: p.tier === 'A' ? `/is/vorur/${newSlug} · /en/products/${newSlug}` : '–',
    newCats: newCats.join(', ') || '–',
    reason:
      p.tier === 'A'
        ? `Lawful; owner approval in Sanity still pending${cand?.categorySource === 'inferred' ? '; category inferred from product type' : ''}${offer ? `; offer ${offer.salePriceIsk} kr. (was ${offer.regularPriceIsk} kr.)` : ''}`
        : `${(ex?.reason ?? p.reason ?? '').replace(/; not migrated( pending legal review)?\.$/, '.')}${draft ? ' Imported as an unpublished, unapproved draft at the owner’s request; publishing is the owner’s decision.' : ''}`,
  };
});

const missing = rows.filter((r) => r.tier !== 'A' && !excluded.has(norm(r.slug)));
if (missing.length) throw new Error(`Records without a review decision: ${missing.map((r) => r.slug).join(', ')}`);
if (rows.length !== 112) throw new Error(`Expected 112 source products, got ${rows.length}`);

const count = <T,>(xs: T[], key: (x: T) => string) => xs.reduce<Record<string, number>>((m, x) => ({ ...m, [key(x)]: (m[key(x)] ?? 0) + 1 }), {});
const byGroup = count(rows, (r) => r.group);

const catTable = oldCats.categories.map((c) => {
  const members = rows.filter((r) => (listedOn.get(norm(r.slug)) ?? []).includes(c.path));
  const t = count(members, (r) => r.tier);
  return `| ${c.label} | \`${c.path}\` | ${c.count}${c.truncated ? '+' : ''} | ${t.A ?? 0} | ${t.R ?? 0} | ${t.U ?? 0} | ${CATEGORY_DECISION[c.path]!.decision} |`;
});

const pageTable = register.pages
  .filter((p) => p.locale === 'en')
  .map((p) => {
    const old = new URL(p.url).pathname;
    const is = register.pages.find((q) => q.locale === 'is' && new URL(q.url).pathname === (old === '/' ? '/is' : `/is${old}`));
    const to = CATEGORY_DECISION[old]?.path ?? (p.newPath ? { en: p.newPath, is: is?.newPath ?? '–' } : undefined);
    return `| \`${old}\` | ${p.migrationStatus} | ${to ? `${to.en} · ${to.is}` : '–'} | ${cell(p.note ?? '')} |`;
  });

/** Lawful (tier A, approved) products per Wix collection, from the captured product pages. */
const LAWFUL_IN_COLLECTION: Record<string, number> = { 'Sex Toys': 24, Lubes: 12, 'Poppers Offers': 7, 'For Her': 2 };
const COLLECTION_NOTE: Record<string, string> = {
  'Sex Toys': 'the 6 others are poppers accessories (awaiting legal verification)',
  'Poppers Offers': 'shown as Tilboð / Offers; the 11 others are restricted',
  'For Her': 'the prescription medicine stays excluded',
};
const wixTable = wix.collections.map((c) => {
  const slug = c.sanity.replace(/^category-/, '');
  const where = c.status === 'published' ? `Published \`${slug}\`` : `Unpublished draft \`drafts.${c.sanity}\``;
  const origin =
    [c.menuLabel && `menu "${c.menuLabel}"`, 'homeTile' in c && c.homeTile && `home tile "${c.homeTile}"`].filter(Boolean).join(', ') || 'filter / hidden';
  const note = COLLECTION_NOTE[c.name] ?? (c.status === 'draft' ? 'all products await legal/regulatory verification' : '');
  return `| ${c.name} | ${origin} | ${c.productCount} | ${LAWFUL_IN_COLLECTION[c.name] ?? 0} | ${where} | ${note} |`;
});

const inferred = rows.filter((r) => r.tier === 'A' && candidates.get(norm(r.slug))?.categorySource === 'inferred');
const sanityCatTable = snapshot.categories.map(
  (c) =>
    `| \`${c.slug}\` | ${c.title.is ?? '–'} / ${c.title.en ?? '–'} | ${c.status === 'published' ? 'Published' : 'Unpublished draft'} | ${c.parent ?? '–'} | ${c.hidden ? 'hidden' : 'shown'} | ${c.products} | ${c.productDrafts} |`,
);

const offerExcluded = rows.filter((r) => r.tier !== 'A' && (listedOn.get(norm(r.slug)) ?? []).includes('/poppers-pack'));

const md = `# Category and content reconciliation

Generated by \`scripts/migration/aroma/reconciliation-report.ts\` from the tracked inventories
(\`content-import/inventory/\`). Original site checked live on ${oldCats.fetchedAt}: https://www.aromaiceland.com/is.
New site: https://aroma-iceland.vercel.app/is and /en (preview, \`noindex\`).

Nothing from the original website is silently dropped: every page, menu item, category and all
${rows.length} product records are listed below with their new location or the reason they are not shown.

## 1. Summary

| Group | Records | On the new site |
| --- | ---: | --- |
${(Object.keys(GROUP_LABEL) as Group[]).map((g) => `| ${GROUP_LABEL[g]} | ${byGroup[g] ?? 0} | ${g === 'lawful' ? 'Published on the preview (owner approval pending in Sanity)' : 'Not published – unpublished draft in Sanity, awaiting the owner’s decision'} |`).join('\n')}
| **Total** | **${rows.length}** | ${review.counts.A} published · ${review.counts.R + review.counts.U} excluded |

Tiers: **A** lawful (${review.counts.A}) · **R** regulated medicine (${review.counts.R}) · **U** legally uncertain (${review.counts.U}).

**Ordinary lawful accessories vs. restricted products.** Condoms, lubricants, toys, plugs,
cock rings and similar accessories are ordinary lawful goods (tier A) and are all published.
The ${byGroup.inhaler ?? 0} "inhaler" accessories are not treated as ordinary accessories: they are
sold only for inhaling poppers and therefore follow the poppers decision.

### Check against Sanity production (${snapshot.takenAt})

Read-only snapshot written by \`scripts/sanity/production-snapshot.ts\` (\`reports/sanity-production-snapshot.json\`).

| Check | Result |
| --- | --- |
| Product documents in Sanity | ${snapshot.products.total} published documents, ${snapshot.products.drafts} drafts |
| Lawful records (tier A) missing from Sanity | ${snapshot.inventory.lawfulMissingFromSanity.length ? snapshot.inventory.lawfulMissingFromSanity.join(', ') : `**none** (all ${snapshot.inventory.lawful} present)`} |
| Restricted records (tier R/U) published in Sanity | ${snapshot.inventory.restrictedPublished.length ? snapshot.inventory.restrictedPublished.join(', ') : '**none** (safeguard intact)'} |
| Restricted records (tier R/U) as unpublished drafts | ${snapshot.inventory.restrictedDrafts} of ${review.counts.R + review.counts.U}${snapshot.inventory.restrictedMissingFromSanity.length ? ` (missing: ${snapshot.inventory.restrictedMissingFromSanity.join(', ')})` : ''}. Imported from the old site at the owner's request (\`scripts/sanity/import-old-catalog-drafts.ts\`); pending, unsigned and private, so they appear nowhere on the website. Publishing and approving them is the owner's decision in the Studio. |
| Products without a category | ${snapshot.products.withoutCategory.length || 'none'} |
| Owner approval | ${Object.entries(snapshot.products.byApproval).map(([k, v]) => `${v} ${k}`).join(', ')}; ${snapshot.products.signed} signed |

**Why the website still shows the ${snapshot.inventory.lawful} lawful products:** the preview reads products from the
repository until a Sanity product is approved and signed by the owner in the Studio (publication safeguard).
Approving a product in the Studio makes Sanity its source without a redeploy. The deployment runs with
\`CONTENT_SOURCE=local\` plus Sanity (hybrid): **categories** (names, descriptions, images, order, parents, menu
visibility, archive) are read from Sanity, and the menu links, filters and home tiles follow them. Homepage text,
general pages and the menu's fixed entries are still read from the repository until the owner approves the 40
products and Vercel is switched to \`CONTENT_SOURCE=sanity\` (BLOCKERS V8).

| Sanity category | Title IS / EN | Status | Parent | Menu | Published products | Draft products (old catalog) |
| --- | --- | --- | --- | --- | ---: | ---: |
${sanityCatTable.join('\n')}

The Sanity counts are higher than the lawful products the old category pages listed (Kynlífstæki 28 vs 24,
Sleipiefni 14 vs 12) because ${inferred.length} lawful products were **not listed on the old Sextoys or Lubes pages**. They
were placed by product type so that no lawful product is left without a category (§9).

## 2. Original navigation → new site

| Original menu item (www.aromaiceland.com) | New site | Status |
| --- | --- | --- |
| Home \`/\` · \`/is\` | \`/en\` · \`/is\` | Migrated (welcome text, delivery summary, service notes; poppers promotion not migrated) |
| Shop \`/shop\` | Vörur \`/is/vorur\` · Products \`/en/products\` | Migrated – approved products only |
| All Poppers \`/services-8\` | – | **Awaiting legal verification** (alkyl nitrites) |
| Sextoys \`/services-8-1\` | Kynlífstæki \`/is/flokkar/kynlifstaeki\` · Sex Toys \`/en/categories/kynlifstaeki\` | Migrated |
| Lubes \`/services-8-3\` | Sleipiefni \`/is/flokkar/sleipiefni\` · Lubes \`/en/categories/sleipiefni\` | Migrated |
| Sex Boosters \`/services-8-2\` | – | **Excluded** – prescription medicines (Medicinal Products Act) |
| Offers \`/poppers-pack\` | Tilboð \`/is/flokkar/tilbod\` · Offers \`/en/categories/tilbod\` | **Restored** – lawful offers only (§4) |
| About Us \`/about-us\` | Um okkur · About | Migrated as draft (text mentions poppers; owner review) |
| Contact Us \`/contact-us\` | Hafa samband · Contact | Migrated (no phone: conflicting numbers; no form: no data collection) |
| Delivery Information \`/delivery\` | Afhending · Delivery | Migrated as draft (owner confirms prices) |
| Homepage "Popular Categories": SMALL BOTTLES / BIG BOTTLES | – | **Awaiting legal verification** (poppers bottle-size filters) |
| Footer: Instagram, Facebook | Footer | Migrated |
| Footer: "We Accept: Cash on Delivery, AUR, Bank Transfer, Paypal" | – | Not published – conflicts with the delivery page (cash, AUR, REVOLUT); owner must confirm (BLOCKERS V12) |
| Footer: "STAY IN THE KNOW" newsletter | – | Not migrated – no customer data collection in this phase |
| Footer: phone +354 777-2010 | – | Not published – conflicts with the linked number +354 624-5752 |
| \`/inquiry-services-page\` | – | Not migrated – empty Wix page |

## 3. Original category pages

Counts are products listed on each page (${oldCats.categories.some((c) => c.truncated) ? '"+" = first gallery page only, Wix shows 24 before "Load more"' : 'complete'}). A product can appear in several categories.

| Category | Old path | Listed | A | R | U | Decision |
| --- | --- | ---: | ---: | ---: | ---: | --- |
${catTable.join('\n')}

### Wix store collections (product \`categoryIds\` on the captured product pages)

The Wix store had ${wix.collections.length} flat collections (no sub-collections: every \`childIds\` list is empty).
**Every collection exists in Sanity under its original name** (\`content-import/inventory/wix-collections.json\`,
written by \`scripts/sanity/restore-wix-categories.ts\`). Each document carries a read-only "source" record with
the old name, path and product count. Collections with lawful products are published. Collections whose products
all await verification are **unpublished drafts**: the owner sees them in the Studio, but they never appear on
the website. Publishing, renaming or nesting them under a parent is the owner's decision.

| Wix collection | Original placement | Products | Lawful (approved) | In Sanity | Note |
| --- | --- | ---: | ---: | --- | --- |
${wixTable.join('\n')}

### Categories awaiting legal or regulatory verification

| Category | Records | What is needed before it can be published |
| --- | ---: | --- |
| All Poppers, Small Bottles, Big Bottles (alkyl-nitrite inhalants) | ${byGroup.poppers ?? 0} | Written legal opinion on retail sale of alkyl nitrites in Iceland (Lyfjastofnun / chemicals rules), labelling requirements |
| Poppers inhalation accessories | ${byGroup.inhaler ?? 0} | Follows the poppers decision |
| Delay / numbing sprays | ${byGroup.spray ?? 0} | Confirmation from Lyfjastofnun whether the products are medicinal products |
| Sex Boosters (PDE5 inhibitors) | ${byGroup.medicine ?? 0} | Prescription medicines – cannot be sold by a general web shop; excluded unless the business becomes a licensed pharmacy |

Their categories already exist in Sanity as unpublished drafts. Drafts are private and never reach the website.
The 72 restricted product records are in the dataset as unpublished, unapproved drafts with their original
category memberships (scripts/sanity/catalog-reconcile.ts, reports/catalog-reconciliation.json). If verification is
obtained, the owner publishes the category and approves the products one by one (§6). No code change is needed.

## 4. Offers (restored)

The original "Offers" page (\`/poppers-pack\`) listed 18 products: ${18 - offerExcluded.length} lawful products and
${offerExcluded.length} restricted ones. The lawful offers are restored with the verified regular and offer prices
from the original page (\`content-import/inventory/offers.json\`, checked ${offers.verifiedAt}):

| Product | Regular price | Offer price |
| --- | ---: | ---: |
${offers.items.map((o) => `| ${o.slug} | ${o.regularPriceIsk.toLocaleString('de-DE')} kr. | ${o.salePriceIsk.toLocaleString('de-DE')} kr. |`).join('\n')}

New: a "Tilboð / Offers" menu item, an Offers rail on the homepage, the category page, and 301 redirects
from \`/poppers-pack\` and \`/is/poppers-pack\`. All are editable in Sanity (section type "Tilboð", category "tilbod",
\`salePrice\` per product). Excluded from Offers: ${offerExcluded.map((r) => `${r.slug} (${r.tier})`).join(', ')}.

## 5. General website content

| Original page | Status | New path (en · is) | Notes |
| --- | --- | --- | --- |
${pageTable.join('\n')}

Imagery: the owner's non-explicit lifestyle photographs from the original site are kept (\`public/media/original/\`,
provenance in \`content-import/inventory/image-register.json\`); product photos come from the original product pages.

## 6. Category management in Sanity

- **Category** documents: title (is/en), slug, description, card image, hero image (desktop and mobile), featured flag, order, SEO.
- **Hierarchy:** optional parent category (two levels).
  - Subcategories appear indented under their parent in the desktop menu, the mobile menu and the catalogue filters, and as chips on the parent page.
  - A product in a subcategory is automatically listed on the parent page.
- **Visibility:**
  - "Sýna í valmynd" hides a category from menus and filters; its page stays reachable.
  - "Í geymslu" archives it, removing it from the website without deleting it.
  - Unpublished drafts never appear.
- **No redeploy:** published category and product changes reach the live site within seconds through the Sanity webhook (\`/api/revalidate\`, tag-based).
- **Products** reference any number of categories; a product appears in every category it references.
- **Navigation** items can link to any category; homepage sections (category bento, offers, featured) are added, reordered or hidden in the Studio.
- Offers are driven by \`salePrice\` (lower than \`price\`) plus the "tilbod" category.
- Safeguard: a product is shown only when its \`approvalStatus\` is approved; restricted records are unpublished, unapproved drafts and are never published or approved by the bulk tools.

## 7. Icelandic / English parity

Every published page, category, product and menu item has both an Icelandic and an English version (checked
by \`tests/unit/offers.test.ts\`, \`tests/unit/content.test.ts\` and the e2e locale tests). Original English text is
kept verbatim; Icelandic translations are drafts for the owner's review. The original \`/is\` pages contained
untranslated English, which the new site does not repeat.

## 8. Source data inconsistencies (for the owner)

${review.inconsistencies.map((x) => `- \`${x.slug}\`: ${x.note}`).join('\n')}

## 9. Remaining differences from the original site

| Difference | Why | Owner action |
| --- | --- | --- |
| Poppers collections (All Poppers, bottle sizes, Mixed, Extra Strong, Everest Labels, SALE) are not on the website | ${byGroup.poppers ?? 0} alkyl-nitrite products await legal verification | Obtain a legal opinion, then publish the drafts |
| Sex Boosters and Best Seller are not on the website | Prescription medicines / poppers only | Regulatory confirmation (§3) |
| Homepage tiles "SMALL BOTTLES / BIG BOTTLES" | Poppers bottle-size filters | Follows the poppers decision |
| ${byGroup.inhaler ?? 0} inhaler accessories and ${byGroup.spray ?? 0} delay sprays are not listed | They follow the poppers / medicinal-product decisions | As above |
| No newsletter sign-up or contact form | No customer data collection in this phase | Choose a provider later |
| No online ordering or checkout | No live ordering in this phase | Later phase |
| Footer phone number and payment methods are not shown | The old site had conflicting values | Confirm them (BLOCKERS V12) |
| ${inferred.length} lawful products had no Sextoys/Lubes category on the old site | Category inferred from the product type (old category pages in brackets): ${inferred.map((r) => `\`${r.slug}\` (${r.old}) → ${r.newCats}`).join('; ')} | Confirm or change the category in the Studio |
| About, Delivery and legal pages are drafts | The text needs owner review | Review and publish in the Studio |

## 10. All ${rows.length} product records

"Original categories" lists the category pages where the product appeared (all gallery pages, including
"Load more"); "–" means it was not listed on any old category page.

| # | Old slug | Name | Tier | Type | Original categories | Status | New categories | Reason / note |
| ---: | --- | --- | --- | --- | --- | --- | --- | --- |
${rows.map((r) => `| ${r.n} | \`${r.slug}\` | ${cell(r.name)} | ${r.tier} | ${GROUP_LABEL[r.group]} | ${r.old} | ${r.status} | ${r.newCats} | ${cell(r.reason)} |`).join('\n')}
`;

writeFileSync(OUT, md);
console.log(`Wrote ${OUT}: ${rows.length} records (${JSON.stringify(byGroup)})`);
