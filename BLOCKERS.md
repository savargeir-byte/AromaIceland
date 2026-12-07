# Blockers and open items

Phase 1 ran in **strict offline mode** on a work network (Phase 2, the content
migration, used normal internet access for public, read-only requests):

- no external requests
- no package, font, image or browser downloads
- no requests to aromaiceland.com
- no attempts to bypass network filtering or certificates
- localhost only

Everything below was skipped or left untested for that reason, or because it
needs the owner's accounts or content. Each item says how to resolve it.

Last updated: 2026-12-07.

## A. Needs a normal (home) network

| # | Item | Status | How to resolve |
| --- | --- | --- | --- |
| A1 | ~~Content from the current site~~ | **Resolved in Phase 2.** Public content inventoried and migrated; see `reports/CONTENT_MIGRATION_REPORT.md` | – |
| A2 | Old URL inventory → redirects | **Mostly resolved.** 8 active redirects; 84 category/product redirects wait in `content-import/inventory/redirects.pending.json` for approval; 152 URLs have no destination. URLs only known to Search Console (not in the sitemap) are unchecked | Owner: export Search Console "Pages" to catch extra URLs; activate pending redirects together with the approved products |
| A3 | **Lighthouse performance score** (2026-12-07: a11y 100, best practices 100, SEO 66 due to intentional noindex; performance fails with `NO_NAVSTART` on Edge 158) | Lighthouse is not installed and cannot be downloaded. **No Lighthouse score is reported anywhere.** Local lab metrics from `npm run perf` (Playwright + CDP) are in `reports/performance.json` | `npx lighthouse http://localhost:3418/is --preset=desktop` (and mobile) on a production build, or PageSpeed Insights after deploy |
| A4 | **`npm audit`** | Run 2026-12-07: 24 transitive findings (9 high, 15 moderate) in the Sanity CLI tooling and ESLint; the only fix offered downgrades Sanity majors | Re-run `npm run audit:deps` after Sanity updates; upgrade when a non-breaking fix exists |
| A5 | **Playwright's own Chromium** | Download failed (`SELF_SIGNED_CERT_IN_CHAIN`; TLS inspection). TLS checks were **not** disabled. All browser tests ran on the installed **Microsoft Edge 158** (`PLAYWRIGHT_CHANNEL=msedge`) | Optional: `npx playwright install chromium` at home, then run the suite without the channel variable. Firefox/WebKit were not tested |
| A6 | **Current pricing for Vercel, Sanity, domain** | Not verified; `docs/MAINTENANCE.md` §5 lists what to check, with no confirmed figures | Check the providers' pricing pages before quoting the owner |

## B. Needs the owner's accounts (credentials) – untested

| # | Item | What is implemented and tested offline | What must be verified with a real project |
| --- | --- | --- | --- |
| B1 | Sanity project (private dataset, tokens, CORS) | Schemas, Studio config, GROQ provider and its mapping (unit tests); Studio setup notice (e2e) | Studio login; queries against real data; private-dataset reads with the Viewer token |
| B2 | **Server-side approval** | HMAC/hash logic and the HTTP handler (all status codes) are unit-tested. The route refuses unconfigured or unauthenticated calls (e2e) | (a) The Studio action reads the user token via `client.config().token`. **It may be undefined with cookie-based Studio auth**: the action then shows a message and `npm run approve` is the fallback. (b) The role format of `/users/me` (`role` / `roles[].name` = `administrator`). (c) Approve → visible; edit → hidden; re-approve → visible |
| B3 | Draft preview (Presentation tool) | Routes exist; disable only redirects to same-site paths (e2e) | Enable via Presentation, drafts render, banner shows, exit works |
| B4 | Webhook revalidation | Signature check via `next-sanity/webhook` | Publish → page updates on reload; Attempts log 200 |
| B5 | Vercel deployment | Offline production build passes; env-guard tested | Import, env vars, preview noindex, production headers/HSTS, domain, rollback (`docs/DEPLOYMENT_VERCEL.md`) |
| B6 | Production-mode behaviour on a real domain | Local builds with `NEXT_PUBLIC_SITE_ENV=production` were checked against a placeholder domain: HSTS, canonical and sitemap URLs on that domain, demo content noindex, and a build with incomplete Sanity config refused (exit 1, no network). The *indexable* branch (production + real Sanity content) needs Sanity and was only verified before the demo-noindex rule was added; that rule is unit-tested | Same checks on the real domain after DNS |

## C. Needs content or decisions from the owner

| # | Item |
| --- | --- |
| C1 | Logo: the old raster logo (blue on white) is stored locally; a vector or transparent version for the dark header is still needed, plus any brand fonts with licence |
| C2 | **Legal and owner review of the 40 pending products** (`content-import/inbox/`, git-ignored; regenerate with `npx tsx scripts/migration/aroma/build-inbox.ts`). Confirm the 72 excluded R/U products stay off the site |
| C3 | Confirm rights for the downloaded product photos (supplier images) before publishing |
| C4 | Email `iceland.aroma@gmail.com` is shown. Still missing: company name, kennitala, VAT number, address. **Phone conflict**: +354 777-2010 (shown) vs +354 624-5752 (linked), so no phone is published |
| C5 | Delivery page (draft): confirm prices; the old meta description says "free delivery above 12.000 kr" while the page lists a flat 2.500 kr. Payment methods conflict between pages. Typos "withiin" / "thru" are kept verbatim pending the owner's decision |
| C9 | "NO RETURN" policy in the old text needs consumer-law review (moved into the Terms draft) |
| C10 | Icelandic copy is a draft translation (the old `/is` pages are English); needs native review |
| C11 | Old footer "©2023 by Poppers Aroma" and poppers wording on the about page: owner decision (about page is a draft) |
| C6 | Terms, privacy and cookie texts, reviewed by a qualified person and approved in the Studio. These are **drafts** (noindex) now |
| C7 | Decision on analytics (off by default; Plausible prepared) and on English content scope |
| C8 | Ownership of GitHub repo, Vercel team, Sanity project, domain/DNS (`docs/HANDOVER.md` §4) |

## D. Known technical limitations (accepted)

- CSP allows `'unsafe-inline'` scripts, because every page is static and cannot
  carry nonces (D10 in `DECISIONS.md`).
- Rich text supports headings, paragraphs, lists and notices, but no inline
  bold, italics or links.
- `deliveryInfo` singleton is editable but not yet rendered. The delivery page
  uses the `delivery` page document.
- Search is client-side over the catalog loaded with the page. That is fine
  for hundreds of products, but revisit it for thousands.
- e2e catalog assertions use the demo catalog, so adapt them once approved
  products replace it.
- Branches: `main` exists locally and on `origin`. v1 is on `feat/website-v1`;
  Phase 2 is on `feat/real-content-migration` (not merged). `origin` is
  `github.com/sendowebmaster-creator/AromaIceland`; the Phase 2 brief names
  `savargeir-byte/AromaIceland`, so confirm the canonical repository.
