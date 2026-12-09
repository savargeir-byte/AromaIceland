# Aroma Iceland V2: master TODO

Branch `feat/v2-premium`, created from `feat/website-v1` at `22e7860` (same commit as owner `main`).
Started 2026-12-08. Nothing in this plan merges to `main`, deploys to production or touches DNS or billing without the owner's approval.

**Legend:**

- `[x]` done and verified (evidence linked)
- `[~]` done locally; the remainder needs credentials, the owner or the network (see `BLOCKERS.md`)
- `[ ]` open
- `[!]` blocked

Streams ran in parallel with separate file ownership:

- **WEB:** `src/components/**`, `src/app/[locale]/**`, `globals.css`, messages, e2e
- **STUDIO:** `sanity.config.ts`, `src/sanity/**`, `src/app/studio/**`, `sanity-provider.ts`, schema tests
- **CORE (lead):** content contract, local provider, migration, docs, QA, reports, commits

| ID | Task | Acceptance criteria | Status | Evidence |
| --- | --- | --- | --- | --- |
| **P00** | **Baseline audit** | | | |
| P00.1 | Repo, branch, working tree | Clean tree; V2 branch from the owner's `main` commit | [x] | `feat/v2-premium` @ `22e7860` |
| P00.2 | Baseline tests | tsc, eslint, unit and build all green before changes | [x] | tsc 0, eslint 0, unit 146/146, build 0 (119 pages) |
| P00.3 | Review of Sanity config, schemas, approvals and images | Findings recorded | [x] | `ARCHITECTURE.md` §V2, `DECISIONS.md` D29+ |
| P00.4 | BEFORE screenshots: site | 24 pages, desktop and mobile | [x] | `reports/screenshots/v2-before/` |
| P00.5 | BEFORE screenshots: Studio (real project, signed in) | 6 screens | [x] | `reports/screenshots/v2-before/studio/` |
| P00.6 | Regression protection checklist | Listed below | [x] | §Regression checklist |
| **P01** | **Purple visual identity** | Palette #08060F / #160B26 / #581C87 / #9333EA / #C084FC / #F5F3FF used site-wide; axe 0 violations | | WEB |
| **P02** | **Cinematic floating hero** | Scenes crossfade, floating layers by depth, parallax, reduced motion (static scene 0), pause control, separate mobile composition, no CLS or overflow, editable in Sanity | | WEB + STUDIO |
| **P03** | **Animated bento tiles** | Size presets, drift/zoom, tilt, lighting, reveal, keyboard, reduced motion, Sanity layouts | | WEB + STUDIO |
| **P04** | **All public pages** | Every template restyled; transparent → solid header; 404, loading, empty, error | | WEB |
| **P05** | **Custom Studio navigation** | Yfirlit, Vörur, Myndasafn, Efni, Þýðingar, SEO, Forskoðun, Hjálp; Vision only for admins; Icelandic | | STUDIO |
| **P06** | **Dashboard** | Real GROQ counts, attention list, real quick actions, loading, error and empty states | | STUDIO |
| **P07** | **Catalog management** | Search, filters, grid and table, paging, archive with confirmation, simplified editor, duplicate never copies approval | | STUDIO |
| **P08** | **Media library** | Upload by drag and drop, search, alt text, usage, delete only when unused | | STUDIO |
| **P09** | **Homepage builder** | Scenes, layers, presets, sections and tiles from closed lists; reorder, hide and duplicate | | STUDIO |
| **P10** | **Presentation preview** | IS/EN locations, draft mode, noindex, no secrets in the browser | | STUDIO |
| **P11** | **Pages, navigation, translations, SEO** | Icelandic schemas, missing-translation highlight, SEO snippet preview, legal pages stay drafts | | STUDIO |
| **P12** | **Migration reconciliation** | Numbers recomputed from the repository; 0 safety errors | [x] | `scripts/migration/reconcile.ts`, `reports/migration-reconciliation.json` |
| **P13** | **Sanity data architecture** | Schemas, references, private dataset, tokens, drafts, approvals, webhook, fallback, backup | | CORE + STUDIO |
| **P14** | **Mobile** | 360–1920 px with 0 overflow; Studio tools usable at 390 px | | WEB + STUDIO |
| **P15** | **Performance** | Lab LCP < 2.5 s, CLS < 0.1; Lighthouse when available | | CORE |
| **P16** | **SEO, security, privacy** | Headers, noindex, secret scan, npm audit triage | [~] | Secret scan passes; audit triaged in `BLOCKERS.md` |
| **P17** | **Vercel production readiness** | Vercel Pro docs, costs, retention, rollback, transfer | | CORE |
| **P18** | **Usability test** | 18 scenarios timed against targets, then improved and retested | | CORE |
| **P19** | **Visual QA** | BEFORE and AFTER screenshots plus recordings | | CORE + WEB |
| **P20** | **Automated tests** | All suites green; skipped or blocked tests listed | | CORE |
| **P21** | **Handover docs** | Icelandic quick start with screenshots plus 7 guides | | CORE |
| **P22** | **Final acceptance report** | `reports/AROMA_ICELAND_V2_FINAL_ACCEPTANCE.md` with a verdict | | CORE |

## Regression checklist (must stay true after V2)

- [ ] Only tier A records are public; tiers R/U are never published (`npm run migrate:reconcile`).
- [ ] Products are public only with a valid server-signed approval, and are not archived.
- [ ] Editing an approved product invalidates its approval (unit test `approval.test.ts`).
- [ ] A duplicated product never carries approval.
- [ ] Legal pages stay drafts (noindex and a draft notice) until approved.
- [ ] Contact details appear only when verified; the conflicting phone number is not shown.
- [ ] No ordering, payments or customer data collection; the bag is local-only and clearly not an order.
- [ ] Demo content is never indexable; previews send `X-Robots-Tag: noindex`.
- [ ] Security headers (CSP, HSTS in production, frame denial, nosniff, Permissions-Policy) are unchanged or stricter.
- [ ] `productionContentProblems()` still blocks a production build that lacks a read token or secrets.
- [ ] 92 active redirects, with no loops or chains.
- [ ] IS/EN message parity; localized paths unchanged.
- [ ] No horizontal overflow at 360–1920 px.
- [ ] axe: 0 violations.

## High priority added 2026-12-09 (owner requests)

| # | Task | Owner of work | Status |
|---|------|---------------|--------|
| H1 | Bulk management toolbar in Vörur (grid + table): select one / page / all matching filters, clear, count; Birta valdar, Samþykkja valdar (admins, server-signed), Taka úr birtingu, Setja í geymslu, Endurheimta, Breyta flokki, uppseld/til á lager, fela/sýna; per-record eligibility reasons; confirmation, progress, per-record results; refresh; revalidation via `/api/studio-revalidate` | Studio | **done** (unit `studio-bulk.test.ts` 31/31; 20 Studio screenshots in `reports/screenshots/studio-bulk/`, offline mock session; not yet tried against real data) |
| H2 | Category management: full inventory (drafts, published, hidden, archived), tree (parent/sub), counts, create/edit/reorder/hide, images, IS/EN; Sanity is the only category source | Studio + schema | **done** (Flokkar tool; tree/cycle/depth validation; unit + screenshots) |
| H3 | Product editor: 7 tabs, searchable category picker with primary category and "Nýr flokkur", pricing preview, one-click Uppseld | Schema + Studio | **done** (7 tabs in the required order; CategoryPickerInput, PricingPreview, AvailabilityInput wired; unit `catalog-model.test.ts`) |
| H4 | Availability labels (Til á lager, Uppseld, Ný vara, Á tilboði, Valin á forsíðu, Falin á vefnum), kept separate from publication and approval | Schema + site | **done** (operational fields, not in approval hash; unit `catalog-visibility.test.ts`) |
| H5 | Sale management: onSale, salePrice, start/end dates, automatic expiry, discount %, strikethrough, sale badge, Offers section = active sales, filter | Schema + site | **done** (`src/lib/content/pricing.ts`, `/is/tilbod` + `/en/offers`; approval hash covers primaryCategory/onSale/saleStart/saleEnd; e2e `offers.spec.ts`) |
| H6 | Developer credit "Powered by Iceveflausnir.is" (new tab, noopener noreferrer) in the global footer, IS + EN | Site | **done** (e2e `footer-credit.spec.ts` 2/2) |
| H7 | `/api/studio-revalidate` (signed-in project members only, known tags only) | API | **done** (unit 2/2; local probe 401/401/200) |
| H8 | Live CMS update without redeploy measured on Vercel | Owner publishes in Studio, `cms-live-update.ts --watch` measures | waiting for owner (auto-mode blocks agent writes to published content) |

## P0 – Complete catalog reconciliation (2026-12-09, owner: CRITICAL)

Original Wix store: 112 products in 13 collections; public site: 40 products in 4 categories. Done on `feat/cloudflare-migration` (b380b14) and carried over to the Vercel branch `feat/v3-imagery`; Cloudflare itself was stopped by the owner. Handover is **not** ready until the owner has decided on the restricted records (P0.8).

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| P0.1 | Every source record accounted for | [x] | `scripts/sanity/catalog-reconcile.ts` → `reports/catalog-reconciliation.json`. 112/112 in Sanity (40 published, 72 drafts). 0 missing. 13/13 collections exist. Page counts equal the Wix counts |
| P0.2 | Category assignments match the source (Wix `categoryIds`) | [x] | Root cause: `import-old-catalog-drafts.ts` took categories from the 5 menu pages only. 45 drafts lacked original memberships, e.g. Best Seller 0→10, Big Bottles 0→26, Small Bottles 0→15. Restored with `--write`: added refs only (weak refs for draft categories), backup `reports/backups/production-2026-12-09T18-54-02-560Z.ndjson` (git-ignored), no published document changed, no text/price/image/approval touched. Re-run: 0 missing |
| P0.3 | No broken references | [x] | Drafts perspective: 0 products with an unresolved category reference |
| P0.4 | GROQ/visibility filters audited, no hidden technical exclusion | [x] | Public: `APPROVED_PRODUCT_FILTER` + signed approval. Draft preview: `PREVIEW_PRODUCT_FILTER` (83b9691). The only hardcoded exclusion is the per-product legal list `src/sanity/lib/legal-exclusions.ts` (BLOCKERS V13). It is not a category rule |
| P0.5 | Authenticated draft preview shows the whole inventory | [x] | Drafts perspective with the preview filters: 112 products in 13 categories (All Poppers 49, Kynlífstæki 34, Tilboð 18, Small Bottles 15, Sex Boosters 15, Sleipiefni 14, Best Seller 10, Extra Strong 8, Fyrir hana 3, Everest 1, SALE 1, Mixed 0 = 0 in source). Live browser check on Vercel Preview still needs the owner session (C0.3) |
| P0.6 | Admin inventory with the exact reason a record is not public | [x] | Studio „Vörur“: every card/row shows „Ekki á vefnum: …“. It tells apart a documented restriction (BLOCKERS V13, tier R/U), an editorial state (draft / not approved / unsigned / hidden / archived / unpublished changes) and a technical fault (red: reference to a missing category). `src/sanity/lib/site-visibility.ts`, `tests/unit/site-visibility.test.ts` |
| P0.7 | Publish all eligible records | [x] | All 40 tier A records are on the site, and the 4 categories holding them are published. The 9 unpublished categories hold only tier R/U records (checked per collection), so nothing eligible is unpublished. Acceptance: `tests/unit/catalog-reconciliation.test.ts`, e2e `catalog.spec.ts` „every published category…“ (passed desktop + mobile) |
| P0.8 | Records under documented restriction | [!] | 72 records (14 R prescription PDE5; 58 U poppers, numbing sprays, inhaling accessories). The migration flagged them for legal verification; this is **not** an owner decision yet (BLOCKERS V13). They stay unpublished, unapproved drafts with full data. Publishing them is the owner's decision after legal advice |
| P0.9 | CMS functions (create/edit product + category, multiple/primary/subcategories, bulk, publication, sold out, sale, visibility, automatic updates) | [x] | C0.4–C0.8 (neutral fixtures, unit + e2e), webhook C2.2. Live Studio click-through needs the owner session |
| P0.10 | Production build + working deployment | [~] | Vercel (Cloudflare stopped by the owner 2026-12-09). See „Vercel finalization“ below |

## MASTER NON-STOP CONTINUATION (2026-12-09, from handoff 9e0c4ec)

Branch `feat/v3-imagery`. No merge to `main`, DNS change, production indexing (`SITE_INDEXING_APPROVED` stays unset) or purchase without the owner's approval.

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| **C0** | **CMS and draft preview** | | |
| C0.1 | Explain why authenticated draft preview shows categories but 0 products | [x] | Root cause: `PRODUCTS_QUERY` kept `approvalStatus == "approved"` in draft mode (only the JS signature gate was skipped). All 112 Sanity products are `pending` (40 lawful + 72 old-catalog drafts), so Sanity returned 0. On the hybrid preview the 40 repository products only fill the 4 published categories; the draft-only categories (All Poppers, Sex Boosters + 7 poppers subcategories) hold only pending Sanity products and showed 0. Verified on the real dataset (drafts perspective: 112 products, 0 with the approved filter). |
| C0.2 | Fix with safeguards intact | [x] | `PREVIEW_PRODUCT_FILTER` used only when draft mode is on (authenticated, uncached, noindex); archived/hidden still excluded; pending products labelled "Ósamþykkt – aðeins í forskoðun"; sitemap ignores them; public queries unchanged. Unit `tests/unit/draft-preview.test.ts` (neutral fixtures, groq-js) |
| C0.3 | Verify on the deployed Vercel Preview | [!] | Preview is behind Vercel Authentication; needs the owner's signed-in browser (no Vercel CLI by rule) |
| C0.4 | Acceptance: bulk publication of eligible records | [x] | Unit-tested on neutral data: `studio-bulk.test.ts` (eligibility: draft with title/slug/image+alt/category/price; legal-excluded never published; per-record succeeded/skipped/failed; Actions API publish with draft revision; revalidation) and `bulk-approval.test.ts` (admin only, server-verified). Live Studio click-through needs the owner session |
| C0.5 | Acceptance: category management (create/hide/archive/reorder/parent) | [x] | `studio-bulk.test.ts` (tree incl. drafts/hidden, max 2 levels, no cycles, reorder, counts) + site side on the fixture catalog: hidden category resolves but is out of the menu, archived category 404s (`tests/e2e/fixtures.spec.ts`, `tests/unit/e2e-fixtures.test.ts`) |
| C0.6 | Acceptance: sold-out status | [x] | Fixture `prof-uppseld`: "Uppseld" badge, disabled bag button, sold-out filter (`fixtures.spec.ts`, 9/9 passed) |
| C0.7 | Acceptance: sale management (active/scheduled/ended) | [x] | Fixtures active / scheduled / ended sale: only the active one shows discount, struck price and is on /tilbod (`fixtures.spec.ts`, `e2e-fixtures.test.ts`) |
| C0.8 | Acceptance: category assignments (primary, hidden category removed) | [x] | Subcategory product listed under parent, primary category kept, product in archived category loses it (`fixtures.spec.ts`, `e2e-fixtures.test.ts`) |
| **C1** | **SEO** | | |
| C1.1 | robots.txt (environment-aware, disallow private/admin) | [x] | `robots.ts` uses `isIndexable()` (seo-indexing rule); disallows /studio, /api/, search, bag |
| C1.2 | Dynamic sitemap.xml (public only, hreflang, lastModified) | [x] | Public only, hreflang + x-default, hidden-from-menu categories and unapproved products excluded; `tests/unit/sitemap.test.ts` |
| C1.3 | Canonical URLs + hreflang + x-default | [x] | `alternatesFor` / `languageAlternates` (canonical self, is/en/x-default); `tests/unit/seo.test.ts` |
| C1.4 | Open Graph (1200×630) + JSON-LD (Organization/WebSite, BreadcrumbList, Product+Offer) | [x] | `ogImageFor` 1200×630 Sanity crop around hotspot + generated per-locale card; JSON-LD WebSite/Organization, BreadcrumbList, Product+Offer, FAQPage |
| C1.5 | Existing Wix redirects (92, no chains/loops) test | [x] | 94 redirects: `tests/unit/redirects.test.ts` (unique, permanent, no chains/loops, destinations exist), `tests/e2e/redirects.spec.ts` (one 308 hop → 200) and **live check on https://aroma-iceland.vercel.app 2026-12-09: 94/94 ok** |
| C1.6 | Search Console readiness (`GOOGLE_SITE_VERIFICATION` via metadata) | [x] | `GOOGLE_SITE_VERIFICATION` → `metadata.verification.google` in the locale layout (only when well-formed); steps in docs/SEO.md |
| C1.7 | Environment-aware indexing; `SITE_INDEXING_APPROVED` unset | [x] | `tests/unit/seo-indexing.test.ts` (full matrix, request host); docs/SEO.md. `SITE_INDEXING_APPROVED` unset |
| **C2** | **Sanity** | | |
| C2.1 | Webhook verified live | [!] | BLOCKERS V6: Vercel `SANITY_REVALIDATE_SECRET` differs from `.env.local`; 10-min safety net active |
| C2.2 | Local signed webhook test | [x] | `tests/unit/revalidate-route.test.ts`: real handler, locally signed payload → 200 + tags; draft ignored; wrong secret / forged → 401; bad _type → 400; no secret → 503 |
| C2.3 | Draft-mode fail-closed test (no secret → no draft mode) | [x] | e2e `security.spec.ts`: no secret / forged secret → 401/503, no bypass cookie; draft responses noindex + no-store |
| C2.4 | Neutral fixture catalog behind `e2e-fixtures-guard.ts`; close the 13 skipped e2e | [x] | `src/lib/content/e2e-fixtures.ts` behind `e2eFixturesEnabled()`; Playwright project `fixtures` (dev server :3419, E2E_FIXTURES=1). The content-dependent skips in offers.spec are covered deterministically there |
| **C3** | **Visual polish (Midnight Steel, UI/UX Pro Max)** | | |
| C3.1 | Continue polish; keep animations and customer-editable visual settings | [ ] | |
| C3.2 | Replace temporary landscape illustrations with authorised photography | [!] | Waiting for authorised photos from the owner |
| C3.3 | Keep clickable "Powered by Iceveflausnir.is" footer credit | [x] | e2e `footer-credit.spec.ts` |
| **C4** | **Cloudflare assessment** | | |
| C4.1 | OpenNext / vinext compatibility (Next 16.5, Studio, auth, images, revalidation, redirects, webhooks) | [x] | `docs/CLOUDFLARE_MIGRATION_ASSESSMENT.md` on branch `feat/cloudflare-migration` |
| C4.2 | Free vs Paid comparison, cost | [x] | Same document, sources quoted 2026-12-09: Workers Free 10 ms CPU, 100k req/day; Paid USD 5/mo; Worker size 64 MiB on both (the earlier 3 MB/10 MB figure was outdated). Vercel Hobby is "personal or non-commercial use" only, Pro USD 20/seat/mo → cost question for the owner |
| C4.3 | Migration + rollback plan on a separate branch | [x] | Same document: plan + rollback; nothing purchased, no DNS change |
| **C5** | **Final acceptance** | | |
| C5.1 | All tests, clean-checkout production build | [ ] | |
| C5.2 | Lighthouse | [ ] | |
| C5.3 | Verify the actual Vercel Preview deployment | [!] | Vercel Authentication; owner session needed |
| C5.4 | Document every remaining blocker | [ ] | `BLOCKERS.md` |

## Premium imagery and bento tiles (2026-12-09, owner requests)

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| I1 | Hero images 04 sunset / 05 daylight / 06 aurora, desktop + mobile crops | [x] | 1ecbfe2 + `public/media/editorial/hero-0{4,5,6}-*-mobile.webp`, `hero-manifest.json`, `scripts/imagery/hero.ts` |
| I2 | Hero images 01–03 | [!] | Not in HERO/; BLOCKERS V3-I1 |
| I3 | Replace all seven bento tile images (PIC/01–07) | [x] | `public/media/bento/` (byte-identical copies), per-image hotspots, IS/EN alt texts marked "Myndskreyting:/Illustration:" (illustrative, not specific products) |
| I4 | Bento layout without gaps: desktop 2 + 3 + 2, tablet 2 + 2 + 1 + 2, phone one landscape tile per row | [x] | `desktopSpans` (wide pairs), `tabletHalf`, `phoneFullRow`; `tests/unit/bento-layout.test.ts`; screenshots 1440/820/390 checked, CLS 0 |
| I5 | Offers tile covers the featured "Tilboð" category (no duplicate automatic tile) | [x] | Tile links to category `tilbod`; `tests/unit/content.test.ts` (exactly seven tiles after the category rules) |
| I6 | Images in Sanity, each replaceable in Studio, Sanity wins over local defaults | [x] | `scripts/sanity/import-bento-images.ts --write` (backup `reports/backups/production-2026-12-09T20-25-11-806Z.ndjson`, log `reports/sanity-bento-images-log.json`); Offers link patch (backup `production-2026-12-09T20-29-08-891Z.ndjson`); verified via `sanityProvider.getHomePage` |
| I7 | Product layer on tiles (catalog photo on a CSS stage), CMS-editable | [x] | `productShot` field, `TileProduct`; hidden/archived/pending products render nothing (`catalog-visibility.test.ts`) |
| I8 | Higher-resolution bento originals | [!] | Sources are 488–756 px wide; largest tiles show ~650 px (soft on retina). BLOCKERS V3-I2 |
| I9 | Site imagery varied, lodge image used | [x] | About and payment heroes = lodge; fewer repeated hot-spring scenes |
