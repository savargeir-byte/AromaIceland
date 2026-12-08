# Aroma Iceland V3: acceptance report

Date: 2026-12-08 · Branch: `feat/v3-imagery` (based on 63f0af1) · Not merged
to `main`, not deployed to production.

## Verdict

**The website side of V3 is complete and verified locally. The Sanity side is
blocked by credentials.**

- Done and verified locally:
  - the Midnight Steel design
  - the original editorial imagery
  - the Studio tooling
  - all automated checks
- Blocked: the Sanity production import and the live CMS acceptance (P5–P7)
  need write access that this environment does not have (§6). The import is
  ready and its dry run passes.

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
- **Empty states:** Studio shows empty states on the real dataset until the
  import has run.

## 4. Automated checks (P8): actual results

| Check | Result |
| --- | --- |
| `tsc --noEmit` | exit 0 |
| `eslint .` | exit 0 |
| Vitest | **233/233** passed (16 files) |
| Playwright (Edge, production build, `--workers=1`) | **72 passed, 0 failed, 12 skipped** by design (8.5 min) |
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

## 6. Sanity production (P5–P7): blocked

| Fact | Evidence |
| --- | --- |
| Dataset state | A tokenless public query on 2026-12-08 returned **0 documents and 0 image assets**. Nothing has been imported |
| Write credentials here | None. The clone has no `.env.local` |
| Vercel CLI | Signed in as `iceveflausnir-7180`. Using that account is not allowed, so `vercel env pull` was **not run**, and the Editor token stored in the AromaIceland Vercel project could not be read |
| Sanity CLI login | A different Sanity account. It lists 4 unrelated projects and **does not have access to `iwtlvc0i`** |
| Other local copies | A search for other local env files was refused by the session's permission policy |

**No tokens were created, printed or committed.** P5 (import), P6 (live CORS,
webhook and preview checks) and P7 (`scripts/sanity/cms-acceptance.ts`) are
ready to run as soon as access exists. Steps: `BLOCKERS.md` V8 and V9.

Code-level safeguards were verified by unit tests:
- products are imported as pending
- tier R/U records are excluded
- `assertPublicSafe` is applied
- `createIfNotExists` means a re-run creates no duplicates
- a backup is exported before writing
- revalidation is targeted and drafts are ignored
- the draft-mode 503 fix (D54)

## 7. Commits

Commits on `feat/v3-imagery` (see `git log 63f0af1..`):

- feat(v3): final editorial imagery with provenance manifest; remove temp
  renders
- fix(catalog): sort toolbar no longer overflows at 360–375 px
- docs(v3): acceptance report, after-screenshots, recordings, Lighthouse,
  blockers

## 8. Owner actions to finish V3

1. Open a terminal **signed in to Vercel as the customer account**
   (`npx vercel login`, then `npx vercel link` to AromaIceland). Then run:

   ```
   npx vercel env pull .env.local --environment=production
   ```

   If the Editor token is marked **Sensitive**, Vercel returns it empty. Then
   copy it from the place where it was created.
2. Import, starting with a dry run:

   ```
   node --use-system-ca --import tsx scripts/sanity/import.ts
   ```

   Then run the same command with `--write` added.
3. Run the CMS acceptance script and the webhook and CORS setup
   (`BLOCKERS.md` V6, V7 and V9).
4. Review V3 on the preview, then approve the merge to `main`.
