# Progress checklist

## Status 2026-12-10 – product-first homepage; site content served from Sanity (branch `feat/v3-imagery`)

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| H1 | Homepage order: hero, 7 category tiles, Offers, Best Sellers, New Arrivals, delivery, service; lifestyle banner removed | [x] | `src/data/site/content.ts`, Sanity `homePage` synced; `tests/unit/home-products.test.ts`, `tests/e2e/home.spec.ts` |
| H2 | Owner picks products per product section in Studio (Forsíða → Hluti → „Valdar vörur“), drag to reorder; empty = automatic rule | [x] | `homeSection.products`, `src/lib/home-products.ts`; only published products, offers only on active sale |
| H3 | New Arrivals never empty: "new" products first, then the most recently published | [x] | unit test |
| H4 | Larger product cards, real catalog photo without vignette or overlay, price row with arrow | [x] | `product-card.tsx`, `globals.css` rail columns |
| S1 | Sanity site content in parity with the website (dry-run → backup → one guarded transaction) | [x] | `scripts/sanity/sync-site-content.ts`; backups `reports/backups/production-2026-12-10T07-14-01-182Z.ndjson`, `…07-20-18-932Z.ndjson`; re-run: „Nothing to change“ |
| S2 | Production hybrid mode reads settings, menu, footer, homepage, pages, FAQ and announcements from Sanity (repo fallback per call on error); catalog unchanged | [x] | `src/lib/content/index.ts` `SITE_METHODS`; `tests/unit/category-tree.test.ts` |
| C1 | Catalog re-verified (not ready for handover) | [!] | `catalog-reconcile.ts` (read only) 2026-12-10: 112 records, 13 collections. Live: 40 products, 4 categories (sitemap; category pages 28 / 14 / 2 / 7). 40 shown, 72 documented restriction (D24: 48 alkyl nitrites, 8 inhalation accessories, 2 delay sprays, 14 prescription medicines), **0 technical defects**, 0 missing in Sanity, 0 missing categories. The 9 unpublished categories contain only restricted products (0 tier A), so none is eligible to publish |
| C2 | Draft preview in a real browser on the live URL | [x] | Chrome (Playwright) 2026-12-10, https://aroma-iceland.vercel.app/is/flokkar/sleipiefni: temporary category draft shown only with a valid preview secret, banner „Forskoðun á drögum“, `X-Robots-Tag: noindex`, `Cache-Control: no-store`; forged secret refused; other visitors and exited preview see the published text; draft and secret deleted, published revision unchanged |
| C3 | Sanity authoritative for the catalog | [!] | All 40 tier A products are published in Sanity but unsigned (`approval: pending`); the website therefore still serves them from the repository. Approval needs a project **administrator** in Studio (Vörur → select → „Samþykkja valdar“); the agent's Editor token cannot and must not sign (safeguard) |
| C4 | Automatic updates without redeploy, live | [!] | Webhook still 401/401 on live (V6, re-checked 2026-12-10); safety net 10 min. Not measured on live: needs a published change (owner, MASTER_TODO H8) |
| R1 | Regression on the second machine (2026-12-10, head 3d8b76d) | [x] | tsc (both configs) + eslint clean, vitest 36 files / 450, `next build` OK, Playwright full suite `PLAYWRIGHT_CHANNEL=msedge --workers=1` (production :3418 + fixtures :3419): 102 passed, 0 failed, 13 skipped (device-specific). Clean-checkout build OK. Lighthouse: see S9 below |
| S3 | Live on https://aroma-iceland.vercel.app | [ ] | Needs owner approval to update `main` (BLOCKERS V20) |

## Status 2026-12-09 – premium imagery and bento tiles (branch `feat/v3-imagery`)

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| B1 | Seven owner-approved bento images (PIC/01–07) on the homepage, local + Sanity | [x] | MASTER_TODO_V2 I3–I6 |
| B2 | Gap-free desktop / tablet / phone bento composition | [x] | Screenshots 1440, 820, 390; CLS 0 |
| B3 | Regression | [x] | vitest 442/442, tsc + eslint clean, `npm run build`; Playwright `--workers=1` on the production server: 98 passed, 13 skipped (viewport skips), 3 failed on expectations the intended imagery change made stale (About hero is now the lodge, hero scene 1 is hero-04, tiles come from /media/bento). Those expectations were updated, no assertion removed; rerun content-pages + imagery 12/12 |
| B4 | Hero 01–03, higher-resolution bento sources | [!] | BLOCKERS V3-I1, V3-I2 |

## Status 2026-12-09 – P0 catalog reconciliation; Cloudflare stopped, Vercel finalization (branch `feat/v3-imagery`)

Owner decision 2026-12-09: Cloudflare migration **stopped**; the site stays on Vercel. The Cloudflare work stays on branch `feat/cloudflare-migration` (b380b14). Its catalog, CMS and test changes were carried over to `feat/v3-imagery`; Cloudflare-only parts (wrangler/OpenNext config, image loader, DEPLOY_ENV, static OG cards, safety-net variable) were not.

Handover is **not** ready. Not done: merge to `main`, DNS, indexing, Vercel cancellation.

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| P0-a | 112 products / 13 collections reconciled source → Sanity → website | [x] | `reports/catalog-reconciliation.json`: 40 shown, 72 documented restriction, 0 technical, 0 missing |
| P0-b | Lost category memberships restored in Sanity (45 drafts, refs only, backup first) | [x] | `scripts/sanity/catalog-reconcile.ts --write` |
| P0-c | Studio shows why each record is not on the website | [x] | `src/sanity/lib/site-visibility.ts` + test |
| P0-d | Acceptance tests (reconciliation + category navigation) | [x] | `tests/unit/catalog-reconciliation.test.ts`, `tests/e2e/catalog.spec.ts` |
| P0-e | Owner/legal decision on 72 restricted records | [!] | BLOCKERS V13 (MASTER_TODO_V2 P0.8) |
| CF-1 | OpenNext build, bundle 2,032 KiB gzip, no secrets in bundle check, CONTENT_SOURCE guard | [x] | branch `feat/cloudflare-migration`, `docs/CLOUDFLARE_MIGRATION_ASSESSMENT.md` |
| CF-2 | Local Worker e2e (serial): catalog 16, a11y 12, responsive+bag 10 passed | [x] | same (CF branch) |
| CF-4 | Vercel path regression (`npm run build`, `next start`, full Playwright `--workers=1`) | [x] | 101 passed, 13 skipped (viewport skips), 0 failed; vitest 441/441, tsc + eslint clean, secret scan passed |
| CF-3 | Deploy to workers.dev, CPU and KV measurements | – | Stopped by owner decision |

## Status 2026-12-09 – preview approval, SEO, Cloudflare readiness (branch `feat/v3-imagery`)

Not approved and not done: merge to `main`, DNS, production indexing (`SITE_INDEXING_APPROVED` unset). Push goes to `origin` only.

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| S1 | Draft preview showed empty categories | [x] | 83b9691: draft mode listed only approved products; pending products now visible to editors only |
| S2 | Acceptance: sold out, sales, category assignments, hidden/archived categories | [x] | Neutral fixture catalog `src/lib/content/e2e-fixtures.ts` (guarded, never on Vercel/production); `tests/e2e/fixtures.spec.ts` 9/9, `tests/unit/e2e-fixtures.test.ts` 8/8 |
| S3 | Acceptance: bulk publication, category management | [x] | `tests/unit/studio-bulk.test.ts`, `bulk-approval.test.ts` (neutral data) |
| S4 | SEO: robots, sitemap, canonical, hreflang, OG, JSON-LD, GSC verification, single indexing rule | [x] | `docs/SEO.md`; `tests/unit/seo-indexing.test.ts` 16, `sitemap.test.ts`, `seo.test.ts` |
| S5 | 94 Wix redirects | [x] | `tests/unit/redirects.test.ts` 4, `tests/e2e/redirects.spec.ts` (308 → 200, one hop) |
| S6 | Webhook signed locally, draft mode fails closed | [x] | `tests/unit/revalidate-route.test.ts` 5; `tests/e2e/security.spec.ts` |
| S7 | Cloudflare assessment | [x] | `docs/CLOUDFLARE_MIGRATION_ASSESSMENT.md` on branch `feat/cloudflare-migration` (owner decided 2026-12-09 to migrate to Workers Free) |
| S8 | Regression | [x] | vitest 425/425, tsc + eslint clean. Playwright on the rebuilt production server (2 workers): 95 passed, 13 skipped (mobile-only/viewport skips and content-dependent offers skips now covered by `fixtures.spec.ts`), 4 failed on the 30 s test timeout only (no assertion failed). Those tests load 12 pages or wait for every photo on a cold image cache; their time budget was raised (90–120 s), assertions unchanged; rerun 13/13 and imagery 18/18 (`--repeat-each=3`). Live: 94/94 Wix redirects on aroma-iceland.vercel.app |
| S9 | Visual polish (P3), Lighthouse, clean-checkout build (P5) | [x] | 2026-12-10 on 3d8b76d: clean worktree (no .env.local, no ignored files): npm ci, tsc, eslint, vitest 450/450, `next build` 126 pages OK. Lighthouse 13 (Edge headless, local production build of 3d8b76d, 2026-12-10), perf/a11y/BP/SEO mobile | desktop: home 99/100/100/69 | 99/100/100/69 (LCP 1.9 s / 1.0 s); catalog 97/100/100/69 | 100/100/100/69; offers 100/100/100/69 | 100/100/100/69; product 100/100/100/69 | 100/100/100/69; CLS 0 everywhere, TBT ≤ 80 ms. SEO 69 = only `is-crawlable` (intentional noindex). Raw JSON in `reports/lighthouse/raw/final-*.json` (git-ignored) |

## Category and content audit (2026-12-08, branch `feat/v3-imagery`)

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| K1 | Audit the original navigation and categories (live, 2026-12-08) | [x] | `content-import/inventory/old-site-categories.json`; report §2–§3 |
| K2 | Reconcile all 112 source records, a reason for every exclusion | [x] | `reports/CATEGORY_CONTENT_RECONCILIATION.md` §9 (generated; fails if any record lacks a decision) |
| K3 | Restore Offers for lawful products with verified offer prices | [x] | 7 products, category `tilbod`, menu item, homepage rail, redirects; Sanity production patched (backup `reports/backups/production-2026-12-08T19-33-48-229Z.ndjson`, log `reports/sanity-offers-log.json`) |
| K4 | Document categories awaiting legal verification | [x] | Report §3; `BLOCKERS.md` V13 |
| K5 | IS/EN parity, tests | [x] | `tests/unit/offers.test.ts`, `tests/e2e/catalog.spec.ts` (offers pages in both languages) |

## Phase 2 – real content migration

Status on 2026-12-07, branch `feat/real-content-migration` (local commits; see
the report for the push status of the branch).

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| P1 | Verify remote, branches, docs; fix stale "no `main`" claims | [x] | `main` exists locally and on `origin`; `MASTER_PLAN.md`, `BLOCKERS.md` updated. Origin is `sendowebmaster-creator/AromaIceland` (brief says `savargeir-byte`) |
| P2 | Read-only inventory of aromaiceland.com | [x] | `content-import/inventory/source-register.json`: 22 page URLs, 112 products, robots.txt, hreflang |
| P3 | Download authorized content; keep restricted content out | [x] | `catalog-review.json`: A 40 pending, R 14 + U 58 excluded (status only) |
| P4 | Images: originals, integrity, hashes, dedup, optimised local copies | [x] | 75/75 product + 20 site images ok, 1 duplicate; `image-register.json`; logo at `public/media/site/` |
| P5 | Structured migration (inbox, templates, redirects) | [x] | `npx tsx scripts/migration/aroma/build-inbox.ts`; `migrate:validate` / `migrate:dry-run` 0 errors, 72 warnings, 0 importable, nothing imported |
| P6 | Replace demo site copy (IS/EN) | [x] | `src/data/site/content.ts`; `src/data/demo/site.ts` deleted; legal, delivery and about pages are drafts (noindex) |
| P7 | Redirects and SEO | [x] / [~] | 8 active, 84 pending, 152 no destination; no chains, loops or homepage redirects |
| P8 | Visual QA desktop + mobile | [x] | `reports/screenshots/migration/` (25), 0 px overflow |
| P9 | Tests | [x] | See `reports/CONTENT_MIGRATION_REPORT.md` §15 |
| P10 | Production preparation (no Sanity credentials needed locally) | [x] | Local provider default; no Supabase, payments, ordering or other-project dependencies |
| P11 | Report + docs | [x] | `reports/CONTENT_MIGRATION_REPORT.md`, `DECISIONS.md` D22–D28 |

## Phase 1 – offline session (Option 1)

Status on 2026-12-07, branch `feat/website-v1` (local, not pushed).

**Legend:**

- [x] done and verified locally
- [~] done as far as possible offline; remainder listed in `BLOCKERS.md`

| # | Task | Status | Evidence |
| --- | --- | --- | --- |
| 1 | Replace Google Fonts with local or system fonts | [x] | `src/fonts/geist/` (OFL) + system serif display stack; no external font request (CSP `font-src 'self' data:`) |
| 2 | Fix the 4px mobile bag overflow | [x] | `bag-view` controls wrap; responsive e2e at 375/390/768/1024/1440/1920 = 0 px; `is-bag-mobile.jpg` overflow 0 |
| 3 | Complete homepage and page designs | [x] | All templates; screenshots in `reports/screenshots/` |
| 4 | Improve desktop and mobile visual quality | [x] | Hero still-life above overlays, stacked FAQ heading, gallery/info `min-w-0` at 1024 px, card typography |
| 5 | Verify IS/EN translations | [x] | Message-key parity unit test; e2e "no English UI strings leak into Icelandic pages"; localized paths |
| 6 | Sanity schemas + local fallback | [x] / [~] | 60 schema/provider unit tests; fallback outside production only. Real project untested (B1) |
| 7 | Substantive changes require renewed approval | [x] / [~] | Content-hash-bound HMAC approvals; unit tests cover edit → invalid (`approval.test.ts`). Live Studio flow untested (B2) |
| 8 | Approval permissions enforced server-side | [x] / [~] | `/api/approval` verifies the administrator via Sanity `/users/me`; read-time verification in the provider; handler unit-tested (401/403/404/422/200) |
| 9 | Private dataset config + server-side tokens | [x] | `productionContentProblems()` blocks production without read token/secrets. Verified: build fails with exit 1 and makes no network call |
| 10 | Sanity draft preview | [x] / [~] | Presentation tool, `defineEnableDraftMode`, preview banner. Untested with a project (B3) |
| 11 | Migration validation tools | [x] | `npm run migrate:validate` / `migrate:dry-run`; 28 unit tests |
| 12 | Git-ignore raw imports, normalized content, sensitive reports | [x] | `git check-ignore` confirms `content-import/raw/`, `normalized/`, `inbox/**`, `reports/migration/` |
| 13 | Technical SEO | [x] | Canonical, hreflang, sitemap, robots, JSON-LD, OG, 404 status; **demo content never indexable** (verified on a production-env build) |
| 14 | Security headers | [x] | CSP, HSTS (production), nosniff, frame denial, Permissions-Policy, COOP; e2e `security.spec.ts` |
| 15 | Accessibility checks | [x] | axe WCAG 2.2 A/AA + best-practice: **0 violations** on 11 pages × desktop/mobile. Colour contrast over gradients is "needs review" (manual check advised) |
| 16 | Offline unit tests | [x] | **145/145 passed** (8 files) |
| 17 | Playwright on local Edge | [x] | Edge 158.0.4370.61: **58 passed, 10 skipped by design, 0 failed, 0 flaky** |
| 18 | TypeScript + ESLint | [x] | `tsc --noEmit` exit 0; `eslint .` exit 0 |
| 19 | Offline production build | [x] | `next build` exit 0; 71 static pages generated |
| 20 | Desktop and mobile screenshots | [x] | 16 JPEGs + `index.json`, all 0 px overflow |
| 21 | Vercel deployment preparation | [x] / [~] | `docs/DEPLOYMENT_VERCEL.md`, env guards, `.nvmrc`; never deployed, by rule (B5) |
| 22 | Owner handover documentation | [x] | `docs/HANDOVER.md`, `MAINTENANCE.md`, `DOMAIN_MIGRATION.md`, `ENVIRONMENT_VARIABLES.md`, updated owner manual and Sanity guide, README |
| 23 | Update MASTER_PLAN, progress, BLOCKERS | [x] | This file, `MASTER_PLAN.md`, `BLOCKERS.md` |
| 24 | Final acceptance report | [x] | `reports/FINAL_ACCEPTANCE_REPORT.md` |

**Extra work this session:**

- `npm run audit:secrets` (offline credential scan, passes)
- `npm run perf` (local lab metrics, not Lighthouse)
- Security fix: JSON-LD escaping (`ce7a5a6`)
- Safeguard: demo content is never indexable (`6dc16f1`)

## V3 – Midnight Steel + real Sanity (WIP handoff, 2026-12-08)

Branch `feat/v3-imagery` (not merged, not deployed; V3 needs the owner's review before main).

Done:
- Contract: `LightingPreset` = steel/midnight/graphite/cobalt (`src/lib/content/presets.ts`, legacy values mapped); `BentoTile` + `mobileImage`, `foreground`, `overlay`, `textPlacement`, `aspect`; hidden tiles filtered in providers.
- Sanity: published reads are tokenless (D48); no fallback to repo content on deployments (D49); targeted webhook revalidation ignoring drafts (D50, `src/lib/revalidate.ts`); draft-mode redirect bug fixed (D54).
- Import (`scripts/sanity/import.ts`): public-dataset safe (`assertPublicSafe`), reference check, backup export before write, read-back verification. Dry run: 58 docs, 75 images (before editorial images). **Not yet written to Sanity.**
- Studio (Midnight Steel theme, readable dashboard with real counts, "Forsíðuflísar og myndir" view, tile hide/show/reorder/replace image): complete, screenshots in `reports/screenshots/v3-after/studio*`.
- Docs updated for Sanity Free / public dataset (D47–D54), BLOCKERS V1–V7.
- Verified: Vercel Viewer token valid (preview works on Vercel); CORS ok for vercel.app + localhost:3417; Vercel accepts the webhook secret from `.env.local`. Webhook existence not verifiable with the Editor token (V6).
- Lighthouse baseline (live V2, mobile home): 97 / 100 / 100 / SEO 69 (noindex preview).

In progress when stopped (resume these):
1. Imagery: `scripts/imagery/` (procedural renderer: `generate.ts`, `jobs.ts`, `worker.ts`, `scenes/`, `lib/`); final files must land in `public/media/editorial/` with `manifest.json` + `docs/IMAGE_INVENTORY.md`. `public/media/_v3tmp/` holds temporary placeholders used by the front end meanwhile; `_dbg*.ts` are scratch. The unit test `sanity-seed` "every image exists" fails until the editorial files exist.
2. Public site Midnight Steel restyle (components, hero, bento V3, store pages, header/footer) was mostly done; finish QA, then `tests/e2e/imagery.spec.ts`. `scripts/.v3-shots.tmp.ts` is a scratch QA helper (delete when done).
3. Then: full tsc/eslint/vitest/e2e, production build, run the import with `--write`, `CONTENT_SOURCE=sanity` locally, `scripts/sanity/cms-acceptance.ts` against a production build, Lighthouse, after-screenshots, `reports/AROMA_ICELAND_V3_ACCEPTANCE.md`.

Owner items: confirm/create the webhook (BLOCKERS V6); local `.env.local` has an old revoked read token – copy the valid Vercel Viewer token into it (or allow local preview with the Editor token).

### V3 status update (2026-12-08, later)

Completed:
- Final editorial imagery in `public/media/editorial/` (16 WebP files, plus `manifest.json` and `docs/IMAGE_INVENTORY.md`). `_v3tmp` and the scratch scripts are removed.
- `/en/products` overflow fixed.
- tsc, ESLint, Vitest 233/233, Playwright 72/0/12 (1 worker), schema validation, secret scan and build are green.
- Lighthouse: desktop 98/100/100. The mobile run is not comparable because of machine load.
- 26 after-screenshots and the motion recordings are captured.

Report: `reports/AROMA_ICELAND_V3_ACCEPTANCE.md`.

Still open:
- The Sanity import, write mode (BLOCKERS V8).
- The live CMS acceptance (V9).
- The webhook and CORS setup (V6, V7).

All of these need the customer's Vercel or Sanity access. The local Vercel CLI is signed in to an account that must not be used.

### V3 status update (2026-12-08, Sanity)

- Import written to `iwtlvc0i/production`: 58 documents and 91 images, products pending (BLOCKERS V8 resolved).
- Live CMS acceptance: 18 passed, 0 failed, 6 blocked by the empty local Viewer token (V9).
- Live Studio screenshots: `reports/screenshots/v3-after/studio-live/`.
- Next: content completeness and original-imagery restoration (see the acceptance report, §9 once written).

### V3 status update (2026-12-08, original imagery and enrichment)

- Original lifestyle imagery restored as the primary imagery.
- Visual page sections and category headers added.
- Sanity updated with `import-visuals.ts`; backups were taken first.
- Checks:
  - tsc and ESLint pass; Vitest 240/240; Playwright 78/0/12.
  - CMS acceptance: 18 passed, 0 failed, 6 blocked.
- See `reports/AROMA_ICELAND_V3_ACCEPTANCE.md` §9.

### Agent B batch (Cloudflare line): M10.7, M10.2, M10.5, M10.3/M10.4, M10.1

Evidence (all local; nothing deployed or pushed, per the lead's hold):

- Gates: `npx tsc --noEmit` clean; `npx eslint src scripts tests` 0 errors (10 pre-existing warnings); `npx vitest run` 53 files, 582 tests passed; `npx next build` compiled; `npm run audit:secrets` passed. `cf:build` could not run here: remote D1 binding rejected by the local wrangler account (code 10181), see BLOCKERS B-A1.
- Playwright (production build on 3418, dev fixtures server on 3419 with NEXT_PUBLIC_GA4_ID=G-E2ETEST01): first full desktop+fixtures run had 33 failures: 11 a11y (a real regression: the floating WhatsApp button sat outside any landmark, fixed by wrapping it in a labelled `aside`), 1 seo (the product OG fallback I added broke the default-card test, reverted), the rest 30 s timeouts under CPU load / cold dev compile. Re-run with 2 workers of the affected specs plus consent and whatsapp: 66 passed, 1 failed (seo, fixed and re-run: seo + whatsapp 12 passed; whatsapp 8/8 with one worker). Consent spec (fixtures project) proves zero googletagmanager/google-analytics requests before consent and after reject, and the tag + consent update after accept.
- M10.7 contact: phone 777 2010, tel and wa.me links, floating WhatsApp button, data from D1 settings.
- M10.2 scroll lag: `reports/MOBILE_SCROLL_PERFORMANCE.md` (home long tasks 106 to 65, frames over 25 ms 271 to 163, blocking 3833 to 1378 ms; product frames over 25 ms 45 to 16). Home still drops frames at 4x CPU throttle; visual lightening is an owner decision.
- M10.5 SEO: `scripts/seo-completeness.ts`, `reports/SEO_COMPLETENESS.md` (repo data), meta description fallbacks and 160 character cut.
- M10.3/M10.4: IS/EN draft privacy and cookies text (`src/data/legal/drafts.ts`, placeholders, no invented company facts), consent banner with equal Accept/Reject, footer "cookie settings", GA4 Consent Mode v2 Basic via `NEXT_PUBLIC_GA4_ID` (unset = off, no banner), CSP Google sources only when the id is set.
- M10.1: availability derived only from `products.availability` / `product_variants.available`; importer no longer deletes or writes inventory; no stock numbers shown.
- M10.10 (website half, D-023): `/is/pontun` and `/en/checkout` (static shell, noindex, not in sitemap/robots-allowed/edge cache). Browser reads `GET /api/public/order-config` and posts `POST /api/public/orders` to the CMS Worker (`src/lib/orders/client.ts`, base `NEXT_PUBLIC_CMS_ORDER_API`, default https://cms.aromaiceland.is; CSP connect-src allows only that origin). Bag shows "Proceed to order" only when config.enabled and all lines are eligible. No payment taken online; payment terms text is key `checkout.paymentTerms` (owner to edit). Not deployed; pending CMS API.
