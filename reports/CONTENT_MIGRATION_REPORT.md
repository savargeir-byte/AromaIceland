# Content migration report – Aroma Iceland, Phase 2

Date: 2026-12-07 · Branch: `feat/real-content-migration` · Source:
<https://www.aromaiceland.com/> (+ `/is`) · Local site: <http://localhost:3417>

The owner authorized the migration and reuse of the public website content and
assets. Only public pages were read: the sitemaps, the page HTML and each
product's JSON-LD. robots.txt allows `/` and disallows `*?lightbox=`, and that
was respected. No Wix API, admin endpoint, customer account or private data was
accessed, and the Wix site was not modified. Nothing was imported into Sanity
and nothing was deployed.

## 1. Repository check

- `origin` = `https://github.com/sendowebmaster-creator/AromaIceland.git`. The
  brief names `savargeir-byte/AromaIceland`. **Confirm which repository is
  canonical** before anything is merged.
- `main` exists locally and on `origin`. The claims in the docs that `main` did
  not exist are corrected (`BLOCKERS.md`, `MASTER_PLAN.md`).
- Work is on `feat/real-content-migration`, branched from `main` (3b2ecff).
  Existing changes were preserved.
- **Push status:** the branch exists on `origin` at commit 8a4aab9, pushed
  2026-12-07 16:21 UTC. That push did not come from this session: no
  `git push` was run here, and the branch config points to VS Code's GitHub
  integration. The later commits (tests, screenshots, docs, this report) are
  **local only**. Nothing has been merged.

## 2. Inventory of the old site

| Type | Count | Source |
| --- | --- | --- |
| Page URLs | 22 (11 en + 11 is) | `sitemap.xml` → page sitemaps |
| Products | 112 (each available under en and is) | store sitemap + product JSON-LD |
| Images referenced | 78 kept in the register (A-tier products + site images) | page HTML / JSON-LD |

Register: `content-import/inventory/source-register.json`. It records title,
meta description, canonical, hreflang and HTTP status per page, and tier,
status and new slug per product.

The old `/is` pages hold **untranslated English**. The `is-is` hreflang points
at English text, so the old site has no Icelandic content.

## 3. Catalog legal review (`content-import/inventory/catalog-review.json`)

| Tier | Count | Content | Handling |
| --- | --- | --- | --- |
| A | 40 | Sex toys, lubricants, condoms, accessories | **Published** on the owner's instruction (2026-12-07), see §8 |
| R | 14 | Prescription medicines (sildenafil/tadalafil brands etc.) | **Excluded.** URL and status only; no text or images stored |
| U | 58 | 48 nitrite inhalants ("poppers"), 2 sprays, 8 poppers accessories | **Excluded.** URL and status only; legal status in Iceland uncertain |

All 112 products are classified exactly once (the generator checks this).

## 4. Content migrated

- Home: hero, about, customer service, delivery summary, contact CTA. Source
  wording, with the poppers promotion removed.
- Navigation and footer.
- Pages:
  - about (draft, because the source mentions poppers)
  - contact (email only)
  - delivery (draft)
  - payment
  - FAQ, built from source statements
  - terms, privacy and cookies (drafts)
- `src/data/demo/site.ts` is removed. The demo catalog is no longer shown:
  the real catalog is active (see §8).

## 5. Original wording and flagged inconsistencies

The text is kept verbatim. Nothing was silently corrected.

| Finding | Where | Handling |
| --- | --- | --- |
| Typos "withiin", "thru" | Delivery page | Kept, flagged |
| Phone +354 777-2010 shown, +354 624-5752 linked | Contact | No phone published |
| Payment methods differ between pages | Delivery / payment | Draft, owner to confirm |
| Meta "Free delivery when ordering above 12.000 kr" vs flat 2.500 kr fee | Delivery | Meta held back; page is a draft |
| "©2023 by Poppers Aroma" | Footer | Not migrated; owner decision |
| "NO RETURN" | Delivery | Moved to the Terms draft; consumer-law review |
| cenforce/viagra slugs and titles swapped | R-tier products | Recorded (excluded) |
| rush-brut-premium titled "TURBO PENTYL", rush-imperial-gold "TURBO AMYL" | U-tier | Recorded (excluded) |
| black-thrusting-dildo: 28 cm in the title, 22 cm in the text | A-tier | Kept, flagged |
| Condom and Swiss Navy listed in two categories | A-tier | Kept in both |
| Duplicate titles/descriptions | Several A-tier products | Validator warnings |

## 6. Icelandic text

The Icelandic copy is a **draft translation** of the English original. Two
products whose source is Icelandic are kept as written. 90 rows in
`translation-map.csv` are marked as drafts and need native review.

## 7. Images

- 75 A-tier product images and 20 site images were downloaded at the original
  resolution (`scripts/migration/fetch-assets.ts`):
  - every file was decoded with sharp
  - SHA-256 hashes were computed and duplicates removed (0 among the product
    images, 1 among the site images)
  - source URLs are recorded in `image-register.json`
- Originals live in the git-ignored `content-import/raw/media/`.
- The optimised logo is at `public/media/site/aroma-iceland-logo.jpg`
  (812×472, 21 KB).
- **No runtime dependency on Wix.** `next.config.ts` only allows the Sanity
  image CDN. Wix is mentioned only in comments.
- "Customer service" image: suggestive, so pending and not active.
- Delivery image: pending owner confirmation.
- Product photo rights (supplier images) must be confirmed by the owner.

## 8. Structured migration

- Generator: `npx tsx scripts/migration/aroma/build-inbox.ts`. It runs offline
  from the raw files and writes `content-import/inbox/` (git-ignored) plus the
  committed `content-import/inventory/`.
- Inbox contents:
  - 40 products and 2 categories (kynlifstaeki, sleipiefni)
  - pages and FAQ
  - `image-map.csv` (78 rows)
  - `translation-map.csv` (90 rows)
  - `slug-map.csv`
  - `seo-map.csv` (poppers and contradictory meta descriptions held back)
  - `redirects.json`
- Active catalog: on 2026-12-07 the owner instructed that the old-site
  products be published. `npx tsx scripts/migration/aroma/publish-catalog.ts`
  converts the 40 tier-A products and their 75 images (WebP, max edge 1600 px,
  4.3 MB in `public/media/catalog/`) into the generated
  `src/data/catalog/migrated.ts`, which `approved.ts` re-exports. Tier R/U are
  never in the inbox and cannot be published; a unit test guards this. The
  demo catalog is only a fallback when the list is empty.

## 9. Validation (`npm run migrate:validate` / `migrate:dry-run`)

- **0 errors, 72 warnings.**
- Warnings:
  - 40 × legal review pending
  - duplicate titles and descriptions inherited from the source
  - Icelandic SEO text missing
- 78/78 images found. Redirect checks: no loop, chain, conflict or shadowed
  route.
- Nothing imported into Sanity. The 40 tier-A products are published locally (§8).

## 10. URL migration and redirects

| Set | Count | File |
| --- | --- | --- |
| Active (destination exists) | 92 | `content-import/redirects.json` |
| Pending → activated with the published catalog | 84 (included above) | `content-import/inventory/redirects.pending.json` |
| No valid destination | 152 | same file, `noDestination` |

- Active redirects: `/about-us`, `/contact-us`, `/delivery`, `/shop` (+ `/is/…`
  twins) and the 84 old product/category URLs, e.g.
  `/product-page/prostate-stimulator` → `/en/products/prostate-stimulator`
  (308, checked on the dev server).
- URLs with no valid destination:
  - All Poppers, Sex Boosters, Offers
  - the empty inquiry page
  - every R/U product URL, en + is
- Policy:
  - All redirects are permanent.
  - No chains, no loops and no redirect to the homepage.
  - URLs without an equivalent return 404.
- Gap: URLs that appear only in Search Console were not checked. The owner can
  export them.

## 11. SEO

- Canonical and hreflang (is, en, x-default) on every page, checked by e2e
  `seo.spec.ts`.
- Draft pages are noindex. Draft and demo content is excluded from the sitemap.
- Non-production builds are noindex everywhere (e2e).
- Organization JSON-LD gets the logo, but it is only emitted once a company
  name is verified.

## 12. Visual QA

- 25 screenshots in `reports/screenshots/migration/` (IS/EN, desktop 1440 and
  mobile 390), taken against the dev server.
- Every page returned 200, except the intentional 404.
- 0 px horizontal overflow.
- The dark premium design is unchanged, and the draft badges and demo notice
  are visible.

## 13. Privacy and commerce

- No contact form, newsletter or ordering was migrated.
- No payment provider, Supabase, analytics or customer data collection.
- The bag stays a local demonstration without checkout.

## 14. Running without Sanity

The local provider is the default. The site builds and runs without any Sanity
variables; all tests ran that way.

## 15. Test results (actual)

| Check | Result |
| --- | --- |
| `tsc --noEmit` | exit 0 |
| `eslint .` | exit 0 |
| Vitest | **146/146 passed** (after publishing the catalog; includes the tier R/U guard) |
| Playwright (Edge 158, production build on :3418) | **58 passed, 10 skipped by design, 0 failed** with the real catalog (specs moved from demo slugs to real products; the sold-out check was replaced because no migrated product is sold out) |
| `migrate:validate` / `migrate:dry-run` | 0 errors, 72 warnings, 0 importable |
| `next build` | exit 0 |
| `npm audit` | **24 vulnerabilities (9 high, 15 moderate), all transitive**: js-yaml, tar, smol-toml, ws and minimatch, through the Sanity CLI tooling (`@sanity/cli`, `@vercel/frameworks`, module federation) and ESLint. npm's only fix downgrades `sanity`, `next-sanity` and `@sanity/vision` to older majors, so it was not applied. `npm audit fix` without `--force` changed nothing; the lockfile was restored. The vulnerable code runs in build and CLI tooling, not in pages served to visitors. Re-check after the next Sanity release |
| Lighthouse desktop (13.6.0, Edge 158, production build) | Accessibility **100**, Best practices **100**, SEO **66**. The SEO score is lowered only by `is-crawlable`: non-production builds are noindex on purpose. **Performance: not measured.** Lighthouse 12.8 and 13.6 both fail with `NO_NAVSTART` (trace recording) on Edge 158 |
| Lighthouse mobile | Same as desktop: Accessibility 100, Best practices 100, SEO 66; performance not measured (`NO_NAVSTART`). Measure with PageSpeed Insights on the preview URL |

## 16. Production preparation

- The customer owns the Vercel and Sanity accounts.
- No paid service was created, nothing was deployed and DNS was not touched.
- No dependency on Supabase, Iceveflausnir or any other project.

## 17. Moving the content into Sanity (later)

Once the owner's Sanity project exists:

1. Build a separate import step. There is no import script yet; see
   `docs/CONTENT_IMPORT_GUIDE.md` §10.
2. The content enters as **drafts**.
3. The owner approves each record through the server-verified approval.

Approved products can also be added to `approved.ts` for a local-only launch.

## 18. Owner decisions needed

1. Canonical GitHub repository (§1).
2. Legal review of the 40 A-tier products; confirm that the R/U exclusions
   stand.
3. Current delivery prices and payment methods; the conflicting phone numbers;
   the typos.
4. Company name, kennitala, VAT number, address.
5. Photo rights; a vector logo.
6. Native review of the Icelandic text.
7. Approval of the legal pages (terms, privacy, cookies) and the "NO RETURN"
   wording.

## 19. Risks

- The tier-A products are published locally and on the Vercel preview before a
  formal legal review; the owner should still confirm them before production.
- Prices and stock come from the old site and may be out of date.
- Ordering is still disabled; the bag is local only.

## 20. Verdict

**CONDITIONAL GO**: the migration is complete as a reviewable local build, and
the technical checks pass. **Production launch: NO-GO** until the owner
decisions in §18 are made: legal review, verified company details, approved
legal pages, Sanity/Vercel accounts, and redirects activated with the approved
products.
