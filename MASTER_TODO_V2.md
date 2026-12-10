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

- [x] Only tier A records are public; tiers R/U are never published (`npm run migrate:reconcile`). — verified 2026-12-09: catalog-reconciliation, site-visibility; cms-acceptance C21/C22 (0 R/U in dataset, URL 404)
- [x] Products are public only with a valid server-signed approval, and are not archived. — verified 2026-12-09: approval, catalog-visibility; cms-acceptance C20
- [x] Editing an approved product invalidates its approval (unit test `approval.test.ts`). — verified 2026-12-09: approval.test.ts
- [x] A duplicated product never carries approval. — verified 2026-12-09: studio-bulk, studio-tools
- [x] Legal pages stay drafts (noindex and a draft notice) until approved. — verified 2026-12-09: e2e seo.spec.ts
- [x] Contact details appear only when verified; the conflicting phone number is not shown. — verified 2026-12-09: content.test.ts
- [x] No ordering, payments or customer data collection; the bag is local-only and clearly not an order. — verified 2026-12-09: bag.test.ts, e2e bag/product-bag
- [x] Demo content is never indexable; previews send `X-Robots-Tag: noindex`. — verified 2026-12-09: seo-indexing, e2e seo/fixtures ("never indexable"); live: robots `Disallow: /`, `X-Robots-Tag: noindex, nofollow, noarchive`
- [x] Security headers (CSP, HSTS in production, frame denial, nosniff, Permissions-Policy) are unchanged or stricter. — verified 2026-12-09: e2e security.spec.ts
- [x] `productionContentProblems()` still blocks a production build that lacks a read token or secrets. — verified 2026-12-09: format-env-seo.test.ts
- [x] 92 active redirects, with no loops or chains. — verified 2026-12-09: now 94: redirects.test.ts, e2e redirects.spec.ts; live 94/94 (2026-12-09 23:00Z)
- [x] IS/EN message parity; localized paths unchanged. — verified 2026-12-09: content.test.ts, e2e i18n.spec.ts
- [x] No horizontal overflow at 360–1920 px. — verified 2026-12-09: e2e responsive.spec.ts (360–1920 px)
- [x] axe: 0 violations. — verified 2026-12-09: e2e a11y.spec.ts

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
| C0.3 | Verify on the deployed Vercel Preview | [!] | Preview for 3e45e10 **built and deployed** (GitHub commit status "Vercel: Deployment has completed", 2026-12-09 23:02Z); the branch alias `aroma-iceland-git-feat-v3-imagery-sendowebmaster-4394s-projects.vercel.app` answers 302 → Vercel SSO (Vercel Authentication), so its pages can only be viewed in the owner's signed-in browser. The same build output was verified locally (Playwright, cms-acceptance) and live production checks (robots, sitemap, 94 redirects) pass; the footer credit reaches production with the merge to main. Owner: open the alias while signed in to Vercel (BLOCKERS V18) |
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
| C2.1 | Webhook verified live | [!] | Route verified 2026-12-09 on a local production build (cms-acceptance C16–C18: signed webhook revalidates only `homePage`, forged → 401, drafts do not revalidate). Live still 401 for both keys (`webhook-key.ts --check`, 23:00Z): BLOCKERS V6 (owner sets the Vercel secret). 10-min safety net keeps live updates automatic meanwhile |
| C2.2 | Local signed webhook test | [x] | `tests/unit/revalidate-route.test.ts`: real handler, locally signed payload → 200 + tags; draft ignored; wrong secret / forged → 401; bad _type → 400; no secret → 503 |
| C2.3 | Draft-mode fail-closed test (no secret → no draft mode) | [x] | e2e `security.spec.ts`: no secret / forged secret → 401/503, no bypass cookie; draft responses noindex + no-store |
| C2.4 | Neutral fixture catalog behind `e2e-fixtures-guard.ts`; close the 13 skipped e2e | [x] | `src/lib/content/e2e-fixtures.ts` behind `e2eFixturesEnabled()`; Playwright project `fixtures` (dev server :3419, E2E_FIXTURES=1). The content-dependent skips in offers.spec are covered deterministically there |
| **C3** | **Visual polish (Midnight Steel, UI/UX Pro Max)** | | |
| C3.1 | Continue polish; keep animations and customer-editable visual settings | [x] | 2026-12-09: Offers tile → dynamic offers page, title-based tile dedupe, retina bento derivatives (I5, I8), hero 04–06 in Sanity (I10); animations and Studio visual settings unchanged (e2e motion/imagery/home pass) |
| C3.2 | Replace temporary landscape illustrations with authorised photography | [!] | Waiting for authorised photos from the owner |
| C3.3 | Keep clickable "Powered by Iceveflausnir.is" footer credit | [x] | e2e `footer-credit.spec.ts` |
| **C4** | **Cloudflare assessment** | | |
| C4.1 | OpenNext / vinext compatibility (Next 16.5, Studio, auth, images, revalidation, redirects, webhooks) | [x] | `docs/CLOUDFLARE_MIGRATION_ASSESSMENT.md` on branch `feat/cloudflare-migration` |
| C4.2 | Free vs Paid comparison, cost | [x] | Same document, sources quoted 2026-12-09: Workers Free 10 ms CPU, 100k req/day; Paid USD 5/mo; Worker size 64 MiB on both (the earlier 3 MB/10 MB figure was outdated). Vercel Hobby is "personal or non-commercial use" only, Pro USD 20/seat/mo → cost question for the owner |
| C4.3 | Migration + rollback plan on a separate branch | [x] | Same document: plan + rollback; nothing purchased, no DNS change |
| **C5** | **Final acceptance** | | |
| C5.1 | All tests, clean-checkout production build | [x] | 2026-12-09: `tsc` (both configs) 0 errors, ESLint 0, Vitest 35 files / 443 tests, `next build` OK (126 pages; also with CONTENT_SOURCE=sanity), Playwright full suite `PLAYWRIGHT_CHANNEL=msedge --workers=1`: 101 passed, 0 failed, 13 skipped by design (device-specific + sold-out on real content, covered by fixtures). cms-acceptance 24/24 (0 blocked) |
| C5.2 | Lighthouse | [x] | Lighthouse 13 (Edge headless, local production build of 3d8b76d, 2026-12-10), perf/a11y/BP/SEO mobile | desktop: home 99/100/100/69 | 99/100/100/69 (LCP 1.9 s / 1.0 s); catalog 97/100/100/69 | 100/100/100/69; offers 100/100/100/69 | 100/100/100/69; product 100/100/100/69 | 100/100/100/69; CLS 0 everywhere, TBT ≤ 80 ms. SEO 69 = only `is-crawlable` (intentional noindex). Raw JSON in `reports/lighthouse/raw/final-*.json` (git-ignored) |
| C5.3 | Verify the actual Vercel Preview deployment | [!] | Preview for 3e45e10 **built and deployed** (GitHub commit status "Vercel: Deployment has completed", 2026-12-09 23:02Z); the branch alias `aroma-iceland-git-feat-v3-imagery-sendowebmaster-4394s-projects.vercel.app` answers 302 → Vercel SSO (Vercel Authentication), so its pages can only be viewed in the owner's signed-in browser. The same build output was verified locally (Playwright, cms-acceptance) and live production checks (robots, sitemap, 94 redirects) pass; the footer credit reaches production with the merge to main. Owner: open the alias while signed in to Vercel (BLOCKERS V18) |
| C5.4 | Document every remaining blocker | [x] | `BLOCKERS.md` updated 2026-12-09 (V3-I1, V3-I2, V6, V9, C0.3/C5.3) |

## Premium imagery and bento tiles (2026-12-09, owner requests)

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| I1 | Hero images 04 sunset / 05 daylight / 06 aurora, desktop + mobile crops | [x] | 1ecbfe2 + `public/media/editorial/hero-0{4,5,6}-*-mobile.webp`, `hero-manifest.json`, `scripts/imagery/hero.ts` |
| I2 | Hero images 01–03 | [!] | Re-checked 2026-12-09 23:00Z: HERO/ still holds only 04, 05, 06 (+ lodge); not found elsewhere on this machine. BLOCKERS V3-I1. When the files arrive: drop them in HERO/, run `npx tsx scripts/imagery/hero.ts`, then `scripts/sanity/import-hero-offers.ts` |
| I3 | Replace all seven bento tile images (PIC/01–07) | [x] | `public/media/bento/` (byte-identical copies), per-image hotspots, IS/EN alt texts marked "Myndskreyting:/Illustration:" (illustrative, not specific products) |
| I4 | Bento layout without gaps: desktop 2 + 3 + 2, tablet 2 + 2 + 1 + 2, phone one landscape tile per row | [x] | `desktopSpans` (wide pairs), `tabletHalf`, `phoneFullRow`; `tests/unit/bento-layout.test.ts`; screenshots 1440/820/390 checked, CLS 0 |
| I5 | Offers tile opens the dynamic offers page (every product on an active sale), no duplicate tile | [x] | 2026-12-09: tile → `/offers` (IS `/tilbod`), locally and in Sanity (`link.route = /offers`). No hardcoded exclusion: `liveCategoryTiles` skips an automatic featured-category tile when a tile already links to the category **or carries its title** (case/accents/spacing ignored). Tests: `category-tree.test.ts` (title dedupe), `content.test.ts` (exactly seven tiles). Browser check 1440/1280/390 px: 7 tiles, 0 duplicate links |
| I6 | Images in Sanity, each replaceable in Studio, Sanity wins over local defaults | [x] | `scripts/sanity/import-bento-images.ts --write` (backup `reports/backups/production-2026-12-09T20-25-11-806Z.ndjson`, log `reports/sanity-bento-images-log.json`); Offers link patch (backup `production-2026-12-09T20-29-08-891Z.ndjson`); verified via `sanityProvider.getHomePage` |
| I7 | Product layer on tiles (catalog photo on a CSS stage), CMS-editable | [x] | `productShot` field, `TileProduct`; hidden/archived/pending products render nothing (`catalog-visibility.test.ts`) |
| I8 | Higher-resolution bento originals | [!] | Measured 2026-12-09 (production build, Edge): at DPR 1 the tiles need 0.86–1.09× the source (sharp); at DPR 2–3 they need 1.5–2.9× (1440 px DPR 2: 1330 × 490 device px from a 756 px source). Done: 2× Lanczos3 derivatives `public/media/bento/NN-*-2x.webp` (`scripts/imagery/bento.ts`, originals kept byte for byte, `bento-manifest.json`) and tile quality 85 (was 75, re-encoding lossy art): smoother edges and fewer compression blocks on retina, **no added detail** (interpolation only). Sanity tiles updated to the 2× files (backup `production-2026-12-09T22-52-35-188Z.ndjson`). Real fix still needs ≥ 1600 px originals: BLOCKERS V3-I2 |
| I9 | Site imagery varied, lodge image used | [x] | About and payment heroes = lodge; fewer repeated hot-spring scenes |
| I10 | Every hero image individually manageable in Sanity | [x] | 2026-12-09: the live Sanity hero scenes (welcome, delivery, contact) now hold hero-04 sunset / 05 daylight / 06 aurora with their phone crops and focal points (replacing the migration-era hot-spring images). `scripts/sanity/import-hero-offers.ts` (dry run by default; refuses when an image was chosen in Studio or a draft is open; `ifRevisionId`); backup `reports/backups/production-2026-12-09T22-48-55-899Z.ndjson`, log `reports/sanity-hero-offers-log.json` |

## Product-first homepage and Sanity site content (2026-12-10, owner requests)

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| H1 | Remove the "Enjoy our exceptional shopping experience" banner; order hero, categories, offers, best sellers, new arrivals, delivery, service | [x] | PROGRESS H1 |
| H2 | Sections switchable, reorderable, headings and product count editable, products pickable in Studio | [x] | `homeSection.products` + existing visible/order/title/limit fields |
| H3 | Larger product cards with real catalog photos, no decorative overlays | [x] | PROGRESS H4 |
| S1 | Sanity authoritative for site content in production (no commit or redeploy needed; refresh ≤ 10 min, instant once V6 is fixed) | [~] | Code done on the branch; reaches the live URL with the `main` update (BLOCKERS V20) |
| S2 | Owner approves the 40 products in Studio, then `CONTENT_SOURCE=sanity` can serve the catalog from Sanity too | [!] | BLOCKERS V8 / V13 |

## M10.9 – Mobile admin experience, Sanity Studio part (2026-12-10, owner request)

The owner's M10.9 list (MASTER_TODO.md does not exist in this repo; it is tracked here). Per the CMS repo's
MASTER_TODO (AromeIce_CMS d66df21), M10.9 is mainly the customer CMS app at cms.aromaiceland.is. This row
covers only the embedded Sanity Studio at `/studio`, which stays in use on this repo.

| # | Requirement | Status | Evidence / remaining |
|---|-------------|--------|----------------------|
| M1 | Orders button at the top of the dashboard; red badge = unfulfilled orders; opens the orders list | [x] | Count from the CMS `GET /api/orders/summary` (`open`), opens cms.aromaiceland.is/orders. Orders are never Sanity documents (D56) |
| M2 | Count refreshes without excessive requests | [x] | 60 s poll only while the tab is visible, plus a refetch on return to the tab after 15 s; one shared request (D57) |
| M3 | Count in the mobile navigation | [x] | Header basket and bottom-nav "Pantanir" badge |
| M4 | Compact header; language and sign-out in the user menu | [x] | Phone header 52 px, avatar menu (D58) |
| M5 | Two-column stats; bottom nav Yfirlit / Pantanir / Vörur / Meira | [x] | `reports/screenshots/m10.9/` |
| M6 | Product cards instead of tables; bulk actions in a bottom bar + sheet; filters folded | [x] | m-catalog-* shots |
| M7 | Product editor and settings usable; Sanity's own sticky Publish bar stays above the bottom nav | [x] | m-editor-*, m-settings-* |
| M8 | 16 px inputs (no iOS zoom), 44 px targets, no horizontal overflow at 360 / 390 / 430 | [x] | overflow 0 px on all 51 Chromium (Android emulation) shots and 18 WebKit shots |
| M9 | Icelandic and English | [~] | Header, nav, dashboard, Pantanir, Vörur and bulk toolbar in IS/EN; Flokkar, Myndasafn, Þýðingar, SEO, Hjálp, the bulk confirm dialog and Sanity's field labels stay Icelandic |
| M10 | Badge shows a number on the live Studio | [!] | Needs the CMS to answer `GET /api/orders/summary` with CORS for `https://aromaiceland.is` (credentials). Until then the button shows no number and opens the CMS |
