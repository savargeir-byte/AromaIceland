# Aroma Iceland V3: acceptance report

Date: 2026-12-08 · Branch: `feat/v3-imagery` (based on 63f0af1) · Not merged
to `main`, not deployed to production.

## Verdict

**V3 is complete locally and the content is in Sanity production. Draft preview
is the only CMS check still blocked, by the missing local Viewer token.**

- Done and verified locally:
  - the Midnight Steel design
  - the original editorial imagery
  - the Studio tooling
  - all automated checks
- Done in Sanity: the import into `iwtlvc0i/production` (58 documents, 91
  images) and the live CMS acceptance, with 18 checks passed, 0 failed and 6
  blocked (§6).

## 1. Design (P2)

- **Palette and contrast:** the Midnight Steel palette (ink #06080d, steel
  #1f3a5f, midnight #10263f, accent #3b82f6) replaces deep purple. A code audit
  finds no purple classes or colours; only the comments of the legacy lighting
  mapping mention them.
- **Hero:** a cinematic hero over full-bleed photographs, with a floating
  flacon and orb in the foreground, crossfading scenes, and a pause control.
- **Bento:** image-led tiles that lift on hover and focus, with scroll reveals.
- **Reduced motion:** the hero and bento are static under reduced motion
  (e2e `motion.spec.ts`, `imagery.spec.ts`).
- **Fix:** horizontal overflow on `/en/products` at 360 and 375 px. The sort
  select did not shrink (`src/components/catalog/catalog.tsx`).

## 2. Imagery (P3)

- **Files:** 16 original, non-explicit editorial images in
  `public/media/editorial/` (about 420 KB, WebP), rendered by the procedural
  renderer in `scripts/imagery/`.
- **Provenance and rights:** the SHA-256, source, rights and content of each
  file are in `manifest.json`, and the image inventory is in
  `docs/IMAGE_INVENTORY.md`. They contain no third-party photographs, models
  or textures.
- **Cleanup:** the temporary `public/media/_v3tmp/` and the scratch scripts
  are removed.
- **Sanity:** the images are part of the import, so the owner can replace
  them in Studio.

## 3. Studio (P4)

- **Signed-in screenshots:** taken earlier this V3 session against the real
  project, in `reports/screenshots/v3-after/studio/`:
  - dashboard
  - homepage editor and sections
  - home images
  - media
  - catalog
- **Mock-data walkthrough:** screenshots of tile sorting, tile image
  replacement, hero image replacement and tile links, in
  `reports/screenshots/v3-after/studio-mock/`.
- **Labels:** Icelandic in every custom tool and schema title. The built-in
  Studio chrome stays English (BLOCKERS V5).
- **CMS:** no other CMS was introduced.
- **Live Studio after the import:** signed-in screenshots of the real dataset
  are in `reports/screenshots/v3-after/studio-live/` (11 views, with
  `index.json`). Every view is signed in and none overflows. Three views log
  two console errors each, from Studio's own upgrade notice.

## 4. Automated checks (P8): actual results

| Check | Result |
| --- | --- |
| `tsc --noEmit` | exit 0 |
| `eslint .` | exit 0 |
| Vitest | **240/240** passed (17 files); earlier: 233/233 (16) |
| Playwright (Edge, production build, `--workers=1`) | **78 passed, 0 failed, 12 skipped** by design (10.1 min, after §9); earlier: 72/0/12 |
| `migrate:validate` | 0 errors, 72 warnings (legal review pending, inherited duplicates) |
| `sanity schema validate` | 0 errors, 0 warnings |
| Sanity import, dry run | Target `iwtlvc0i/production`: 58 documents (siteSettings 1, navigation 1, footer 1, contactInfo 1, homePage 1, category 2, product 40, page 8, faqItem 3), 91 images (75 product + 16 editorial), 0 decode failures |
| Secret scan | passed |
| `next build` | exit 0 |
| Horizontal overflow | 0 px on all 26 screenshot pages and at every width from 360 to 1920 px (e2e) |

### Playwright runs

Two earlier runs with 4 and 2 workers had 21 and 10 failures.

- **Cause:** the machine's CPU was at 100% from other desktop applications.
  Most failures were 30 s timeouts or interactions before hydration.
- **Real bug found:** the `/en/products` overflow, which is fixed.
- **Confirmation:** every other failure passed when re-run alone. The full
  suite then passed with one worker (BLOCKERS V10).
- **Tests:** none was removed or weakened.

### Lighthouse (13.7.0, Chrome 158, local production build, `/is`)

| | Performance | Accessibility | Best practices | SEO | LCP | CLS | TBT |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Desktop V3 | **98** | 100 | 100 | 69 | 0.3 s | 0 | 40 ms |
| Mobile V3 | 72 | 100 | 100 | 69 | 1.3 s | 0 | 1,280 ms |
| Mobile V2 baseline (live) | 97 | 100 | 100 | 69 | | | 90 ms |

- **Mobile performance:** the mobile performance score is **not comparable**
  with the baseline.
  - CPU benchmark: the Lighthouse CPU benchmark index was **780** during the V3
    run and **3100** during the baseline, so the machine was about four times
    slower.
  - Main-thread work: it grew in the same proportion, from 1.1 s to 5.0 s.
- **Page weight:** 465 KiB, against 380 KiB in V2.
- **Re-measure:** mobile should be measured again with PageSpeed Insights on
  the Vercel preview before launch.
- **SEO 69:** only `is-crawlable` lowers the score. Previews stay noindex
  until launch approval.
- **Edge:** Lighthouse fails with `NO_NAVSTART` on Edge, so Chrome was used.
- **Raw reports:** `reports/lighthouse/v3-local-home-{desktop,mobile}.json`.

## 5. Visual QA (P9)

- **Screenshots:** 26 after-screenshots matching the 26 V3-before pages are in
  `reports/screenshots/v3-after/`, with `index.json`. All pages return status
  200 except the intentional 404, and none overflows horizontally.
- **Extra viewport shots:**
  - `is-home-hero-desktop.jpg`
  - `is-home-hero-mobile.jpg`
  - `is-home-bento-mobile.jpg`
- **Full-page captures:** full-page captures can show the hero headline or
  tiles between crossfade or reveal states. The viewport shots show their
  final state.
- **Recordings** in `reports/recordings/`:
  - `hero-desktop.webm`
  - `hero-mobile.webm`
  - `bento-hover-scroll.webm`

## 6. Sanity production (P5–P7)

### Import (P5)

| Fact | Evidence |
| --- | --- |
| Credential | The temporary Editor-level token the owner placed in `.env.local` (`SANITY_API_WRITE_TOKEN`). Its identity is the robot `Write_WEBMaster` with a custom role. The value was never printed or committed |
| Backup before writing | `reports/backups/production-2026-12-08T17-25-29-215Z.ndjson` (git-ignored) |
| Written | 58 documents: siteSettings 1, navigation 1, footer 1, contactInfo 1, homePage 1, category 2, product 40, page 8, faqItem 3 |
| Images | 91 uploaded, 0 missing |
| Approvals written | 0. All 40 products are `pending` |
| Read-back | 0 dangling references, 0 restricted (tier R/U) slugs, 40 pending products |
| Log | `reports/sanity-import-log.json` (no secrets; scanned) |

### Live CMS acceptance (P7): 18 passed, 0 failed, 6 blocked

`scripts/sanity/cms-acceptance.ts` was run against a local production build
with `CONTENT_SOURCE=sanity`. Results are in `reports/cms-acceptance.json`.

- **Passed:**
  - homepage document and tiles in Sanity (C01–C02)
  - the website renders the Sanity order and Sanity CDN images (C03–C04)
  - an anonymous reader cannot see drafts, and the public site keeps the
    published order while a draft exists (C05–C07)
  - a forged preview secret is refused (C09)
  - the draft is discarded and the published revision is unchanged (C15)
  - a signed webhook revalidates only `homePage`, a forged signature returns
    401, and draft changes trigger nothing (C16–C18)
  - an Editor cannot approve (403) (C19)
  - unapproved products return 404 (C20)
  - no tier R/U product is in the dataset, and their URLs return 404
    (C21–C22)
- **Blocked:** C08 and C10–C14 (draft preview). The local
  `SANITY_API_READ_TOKEN` is empty, so preview cannot be enabled. No new
  Viewer token was created, as instructed (BLOCKERS V9).
- **Temporary draft:** the test draft was deleted afterwards. No published
  customer content was changed.

### Important consequence

With `CONTENT_SOURCE=sanity`, the catalog is **empty** until an administrator
approves the 40 pending products in Studio. Vercel still uses the local
provider, which is why the preview keeps showing the catalog.

## 7. Commits

Commits on `feat/v3-imagery` (see `git log 63f0af1..`):

- feat(v3): final editorial imagery with provenance manifest; remove temp
  renders
- fix(catalog): sort toolbar no longer overflows at 360–375 px
- docs(v3): acceptance report, after-screenshots, recordings, Lighthouse,
  blockers

## 8. Owner actions to finish V3

(Updated in §9.5.)

1. **Revoke the temporary write token** that was pasted into the chat
   (sanity.io/manage → API → Tokens).
2. Copy the **existing** Vercel Viewer token into `.env.local` as
   `SANITY_API_READ_TOKEN`, then re-run the six preview checks:

   ```
   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/cms-acceptance.ts --base http://localhost:3419
   ```
3. Check the webhook and the CORS origins in sanity.io/manage (`BLOCKERS.md`
   V6, V7).
4. Approve the 40 pending products in Studio. Then set
   `CONTENT_SOURCE=sanity` on Vercel.
5. Review V3 on the preview, then approve the merge to `main`.

## 9. Original imagery restoration and content enrichment

Briefs: Content completeness and visual enrichment, Male-focused visual
upgrade, Original imagery restoration, and Preserve original male lifestyle
imagery.

### 9.1 What changed

- **Original photographs:** the owner's non-explicit photographs from
  aromaiceland.com (authorized for reuse on 2026-12-08) are the primary
  imagery again. There are 9 stills and 2 animations (GIF converted to a
  silent MP4 with a poster), in `public/media/original/` (1.9 MB).
  - They are used in the hero (3 scenes), the bento tiles, the edge-to-edge
    aurora band, page headers, category headers and the delivery band on
    category pages.
  - The inventory, the exclusions and the reasons for them are in
    `docs/IMAGE_INVENTORY.md`.
- **Abstract renders:** the abstract editorial renders are kept only as
  fallback art.
- **Content pages:** non-legal pages now have an image header and structured
  sections, all editable and replaceable in Studio (Síður → Myndir og hlutar):
  - image feature
  - info cards
  - image band
  - animated media
  - gallery
- **Delivery page:** the delivery page shows six option cards with the
  old-site fees (2.500 kr., 4.000 kr., Frítt, +1.590 kr.). An owner note says
  the fees await confirmation.
- **Legal pages:** they stay text-only drafts.
- **Animations:** they load only in view and only when motion is allowed. With
  reduced motion or without JavaScript, the still poster is shown.

### 9.2 Sanity production

The live dataset was updated by `scripts/sanity/import-visuals.ts`. It runs
as a dry run by default; `--write` takes a backup first.

- **Scope:**
  - It fills only empty fields.
  - It replaces only its own migration placeholders.
  - It never touches images the owner chose.
  - It skips documents that have drafts.
- **Writes:**
  - First run: 7 documents patched, 13 assets uploaded.
  - Second run: unused placeholder layers removed and the contact scene added.
  - A repeat dry run plans 0 changes.
- **Aurora band:** its title duplicated the hero heading (axe
  `landmark-unique`). The text was corrected in code and in the dataset with
  one guarded patch, made with a revision check and only because the value
  was still the migration text.
- **Backups (git-ignored):**
  - `reports/backups/production-2026-12-08T18-10-52-639Z.ndjson`
  - `…T18-12-03-072Z.ndjson`
  - `…T18-43-39-197Z.ndjson`
- **Log:** `reports/sanity-visuals-log.json`.
- **Product approvals:** none changed. All 40 products remain `pending`.

### 9.3 Verification (actual results, 2026-12-08)

| Check | Result |
| --- | --- |
| `tsc --noEmit`, `eslint . --max-warnings=0` | exit 0 |
| Vitest | 240/240. One earlier run timed out under machine load in `migration.test.ts`; it passed alone and in the full re-run |
| Playwright (Edge, `--workers=1`) | **78 passed, 0 failed, 12 skipped** |
| `next build` (local and `CONTENT_SOURCE=sanity`) | exit 0 |
| Secret scan, `migrate:validate` (0 errors), `sanity schema validate` (0 warnings) | passed |
| Sanity mode (local production build) | Homepage, delivery, about, contact, FAQ and both category pages load every image and video from the Sanity CDN (0 local `/media` references); 3 hero scenes; legal pages without imagery |
| CMS change reaches the site | The aurora title patched in Sanity is rendered on `/is` in Sanity mode; the signed webhook revalidates `homePage` (C16) |
| Live CMS acceptance (`cms-acceptance.ts`) | **18 passed, 0 failed, 6 blocked** (draft preview, no local Viewer token, V9) |
| Screenshots | 20 (10 pages × desktop and mobile) in `reports/screenshots/v3-originals/`, 0 px overflow, 0 page errors |

**Test changes (none removed):**

- `imagery.spec.ts`: the "one crop per tile" test was replaced by "original
  photographs download once, at one size". It allows for the hero photograph
  also appearing on a tile.
- `motion.spec.ts`: it reads the photo push-in animation, because the
  abstract float layers were removed, and expects three scenes.
- New `content-pages.spec.ts`: 6 tests.
- New unit tests: `sanity-visuals.test.ts` (4) and the seed and import tests
  for videos and page sections.

## 10. Product/category management, bulk tools, sales and WOW polish (2026-12-09)

Branch `feat/v3-imagery`, not pushed or deployed. Nothing was written to Sanity by agents or tests.

### 10.1 Delivered
- **Product editor**: 7 tabs in order (Almennar upplýsingar, Vöruflokkar, Verð og lagerstaða, Myndir, Íslenska og enska, SEO, Birting og yfirferð). New fields: `primaryCategory`, `onSale`, `saleStart`, `saleEnd`, `hidden`. Category picker with ★ primary and "Nýr flokkur", pricing preview, one-click "Uppseld".
- **Categories**: `visible` field, parent validation (no self/cycles, max 2 levels), new **Flokkar** Studio tool (tree, counts, reorder, hide/show, new draft category/subcategory).
- **Bulk toolbar** in Vörur: select one / page / all matching filters; Birta valdar, Samþykkja valdar (admins), Taka úr birtingu, Fela/Sýna, Setja í geymslu/Endurheimta, Merkja uppselda/til á lager, Breyta flokki. Confirmation with skip reasons and approval-loss warnings, per-product results, revalidation via `/api/studio-revalidate`. The 72 legally pending old-catalog products can only be unpublished, archived or hidden.
- **Sales**: shared rules in `src/lib/content/pricing.ts` (start inclusive, end exclusive), sale badge with %, strikethrough, "Tilboðið gildir til …", automatic `/is/tilbod` + `/en/offers` listing active sales; expiry visible within ≤10 min (ISR safety net). Approval hash now also covers `primaryCategory`, `onSale`, `saleStart`, `saleEnd`; existing approvals remain valid.
- **Developer credit** "Powered by Iceveflausnir.is" in the footer (new tab, `noopener noreferrer`).
- **WOW polish**: layered hero with parallax and animated light, bento tilt/spotlight/zoom/stagger, section backdrops, photographic content/delivery headers (SVG landscape fallback), mobile-specific compositions, no new animation libraries. Sanity fields on hero and home sections: Útlitssnið, Hreyfing, Bakgrunnur (safe defaults). Evidence: `design-system/aroma-iceland/evidence/WOW_POLISH.md`.

### 10.2 Verification (actual results)
| Check | Result |
| --- | --- |
| `tsc --noEmit` (all code) and `-p tsconfig.build.json` (app) | 0 errors |
| ESLint (whole repo) | 0 errors |
| Vitest | 27 files, 388/388 passed |
| `npm run build` | passed (126 pages) |
| Playwright, full suite, production server, Edge, desktop + mobile | 89 passed, 0 failed, 13 skipped (sold-out and other data-dependent checks: the real catalog has no sold-out products) |
| Lighthouse home (dev server) mobile before/after | Perf 90/89, A11y 100/100, BP 100/100, SEO 69/69 (noindex), CLS 0 |
| Lighthouse home (dev server) desktop before/after | Perf 96/96, A11y 100/100, BP 100/100, SEO 69/69, CLS 0 |

Notes: the imagery e2e check was updated to accept tile images the owner uploaded in Sanity (this project's CDN via `/_next/image`) besides bundled originals. Screenshots: `reports/screenshots/wow-{before,after}/`, `reports/screenshots/studio-bulk/`, `reports/screenshots/catalog-v3/`; recordings `reports/recordings/wow/`.

### 10.3 Production build fix (P0, deployed)
Vercel builds of `main` failed with TS2307 because a migration script imported git-ignored raw data. Fixed in `2dbc82c` (pushed to `main` on request): `next build` type-checks only the app via `tsconfig.build.json`; the script reads the raw file at run time. Verified in a clean checkout (before: TS2307 reproduced; after: tsc, eslint, 265 unit tests, build all pass). After the push the live site served a new build (200, noindex kept).

### 10.4 Open owner items
1. Studio: point the nav "Tilboð" item and the home Offers button at the route "Tilboð (allar vörur á virku tilboði)" (they still point at the `tilbod` category).
2. Try one bulk action on a test product against real data before launch (only tested with fakes).
3. Upload licensed Icelandic landscape/lifestyle photos for page heroes and section images (BLOCKERS V14).
4. Webhook (V6), local preview token, and the live-update measurement (H8) as before.
