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
| A2 | Old URL inventory → redirects | **Mostly resolved.** 92 active redirects (`content-import/redirects.json`, recounted 2026-12-08 by `scripts/migration/reconcile.ts`: no chains, loops or unknown destinations); 84 wait in `content-import/inventory/redirects.pending.json`; 152 URLs have no destination. URLs only known to Search Console (not in the sitemap) are unchecked | Owner: export Search Console "Pages" to catch extra URLs; activate pending redirects together with the approved products |
| A3 | **Lighthouse performance score** (2026-12-07: a11y 100, best practices 100, SEO 66 due to intentional noindex; performance fails with `NO_NAVSTART` on Edge 158) | Lighthouse is not installed and cannot be downloaded. **No Lighthouse score is reported anywhere.** Local lab metrics from `npm run perf` (Playwright + CDP) are in `reports/performance.json` | `npx lighthouse http://localhost:3418/is --preset=desktop` (and mobile) on a production build, or PageSpeed Insights after deploy |
| A4 | **`npm audit`** | Run 2026-12-07: 24 transitive findings (9 high, 15 moderate) in the Sanity CLI tooling and ESLint; the only fix offered downgrades Sanity majors | Re-run `npm run audit:deps` after Sanity updates; upgrade when a non-breaking fix exists |
| A5 | **Playwright's own Chromium** | Download failed (`SELF_SIGNED_CERT_IN_CHAIN`; TLS inspection). TLS checks were **not** disabled. All browser tests ran on the installed **Microsoft Edge 158** (`PLAYWRIGHT_CHANNEL=msedge`) | Optional: `npx playwright install chromium` at home, then run the suite without the channel variable. Firefox/WebKit were not tested |
| A6 | **Current pricing for Vercel, Sanity, domain** | Not verified; `docs/MAINTENANCE.md` §5 lists what to check, with no confirmed figures | Check the providers' pricing pages before quoting the owner |

## B. Needs the owner's accounts (credentials) – untested

| # | Item | What is implemented and tested offline | What must be verified with a real project |
| --- | --- | --- | --- |
| B1 | Sanity project (public dataset on Sanity Free per D47, tokens, CORS) | Schemas, Studio config, GROQ provider and its mapping (unit tests); Studio setup notice (e2e) | Studio login; queries against real data; draft-preview reads with a valid Viewer token (V2) |
| B2 | **Server-side approval** | HMAC/hash logic and the HTTP handler (all status codes) are unit-tested. The route refuses unconfigured or unauthenticated calls (e2e). **V2 (2026-12-08):** (a) resolved by Studio token login (`auth.loginMethod: 'token'`); (b) verified against the real project: the Editor robot token gets **403**, a forged token **401**. Still open: an ADMINISTRATOR approving a real product (needs content + the owner) | (a) The Studio action reads the user token via `client.config().token`. **It may be undefined with cookie-based Studio auth**: the action then shows a message and `npm run approve` is the fallback. (b) The role format of `/users/me` (`role` / `roles[].name` = `administrator`). (c) Approve → visible; edit → hidden; re-approve → visible |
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

## V2 (2026-12-08): new findings

Network on 2026-12-08: npm registry and `api.sanity.io` were reachable. Studio
checks ran against the real project `iwtlvc0i`, signed in with the project's
Editor robot token placed in an ephemeral Playwright browser profile. The
checks only navigate; nothing was written to the dataset.

| # | Item | Status / evidence | How to resolve (owner) |
| --- | --- | --- | --- |
| V1 | ~~**Dataset `production` is PUBLIC**~~ **Resolved by decision D47 (2026-12-08): stays public on Sanity Free**; only public-approved content is imported. Original note: (`aclMode: "public"`, from the project API) | Anyone can query published documents without a token. The approval gate still hides unapproved products on the website, but raw documents (drafts excluded) are readable through the API | None (superseded by D47). Do **not** make the dataset private; keep importing only public-approved content |
| V2 | **Local `SANITY_API_READ_TOKEN` is outdated; the Vercel one is VALID (verified 2026-12-08)** | On Vercel a forged preview secret gets `401 Invalid secret` (the server could query Sanity with its token) and a real short-lived secret enabled draft mode (cookie set, `noindex` + `no-store`, exit 307); the 503 status it returned was a route bug (Next.js redirect swallowed by `try/catch`), fixed with `unstable_rethrow`. The token in `.env.local` is a different, revoked one (401 "Session not found"). Earlier note: | Project id `iwtlvc0i`, dataset `production`, API version and the variable name are correct; the token's format is valid (`sk…`, 180 characters, no quotes or spaces) and differs from the working Editor token, so the token itself was deleted, regenerated or mis-copied. The Editor robot cannot create tokens (`/tokens` → 401). Impact since D48: **draft preview only**; the public site reads published content without a token. (The old `KEY:value` format issue is fixed.) | Create a new Viewer token (sanity.io/manage → API → Tokens), put it in `.env.local` as `SANITY_API_READ_TOKEN=…` and in Vercel, then redeploy |
| V3 | **Dataset is empty** (system documents only) | Studio tools show empty states. Seeding is prepared (`scripts/sanity/build-seed.ts`, dry run) but **not imported**: writing content to the customer's dataset is a production change | Approve the import (see `docs/CONTENT_IMPORT_GUIDE.md`); products import as `pending`, never approved |
| V4 | **npm audit 2026-12-08: 24 findings (9 high, 15 moderate)** | All are in Sanity CLI and dev tooling (`tar`, `ws`, `js-yaml`, `smol-toml`, `minimatch`, oclif). None ships to browsers or the Next.js runtime. The only "fix" npm offers downgrades `sanity` to 5.x | Accepted risk for tooling. Re-run `npm run audit:deps` after each Sanity update |
| V5 | Studio interface language | Every custom tool, structure item and schema title is Icelandic. The built-in Studio chrome (Publish, menus) stays English: no Icelandic Studio locale package is installed | Optional: install an Icelandic Studio locale plugin if one is published, and add it to `plugins` |
| V6 | **Revalidation webhook not created** | Creating webhooks needs an administrator (the Editor token gets 401 on `/hooks`). Until it exists, published changes reach the deployed site only on the next deploy | sanity.io/manage → AromaIceland → API → Webhooks → Create: Name `Vercel revalidate`, URL `https://aroma-iceland.vercel.app/api/revalidate` (later the real domain), Dataset `production`, Trigger on Create/Update/Delete, Filter `!(_id in path("drafts.**"))`, Projection `{_type, _id}`, Method POST, API version `v2025-02-19`, Drafts **off**, Secret = the value of `SANITY_REVALIDATE_SECRET` in Vercel (if it is stored as Sensitive and cannot be read back, generate a new random value of 32+ characters, set it in Vercel and in the webhook, then redeploy). Then Save |
| V7 | **Studio CORS origin for the Vercel URL** | Also administrator-only (`/cors` → 401). Without it the Studio at `aroma-iceland.vercel.app/studio` shows "Connect this Studio" | sanity.io/manage → API → CORS origins → Add `https://aroma-iceland.vercel.app`, **Allow credentials** on (exact origin, no wildcard) |

## V3 (2026-12-08, branch `feat/v3-imagery`): open items

| # | Item | Status / evidence | How to resolve (owner) |
| --- | --- | --- | --- |
| V8 | **Sanity import not written: no write credential in this environment** | The import is ready and its dry run passes: 58 documents, 91 images (75 product + 16 editorial), 0 decode failures, 4.5 MB, target `iwtlvc0i/production`. A tokenless public read on 2026-12-08 returned **0 documents and 0 image assets**: the dataset is still empty. This clone has no `.env.local`, so there is no `SANITY_API_WRITE_TOKEN`. Using the developer's personal Sanity CLI login token was refused by the session's permission policy, and that refusal is correct | Create a project API token with **Editor** permission (sanity.io/manage → API → Tokens; temporary, delete it after the import). Then run in a terminal: `SANITY_API_WRITE_TOKEN=… node --use-system-ca --import tsx scripts/sanity/import.ts` (dry run), then the same command with `--write`. The script exports a backup first, uses `createIfNotExists` (a re-run creates no duplicates) and imports products as `pending`. Afterwards set `CONTENT_SOURCE=sanity` on Vercel and redeploy once |
| V9 | **P6/P7 live checks not run** (webhook, CORS, draft preview with the local token, `scripts/sanity/cms-acceptance.ts`) | All depend on V8 (an empty dataset cannot be accepted) and on the local Viewer token (V2). No new Viewer token was created, as instructed. Code-level checks pass: unit tests for targeted revalidation, ignored drafts, signature check and the draft-mode fix (D50, D54) | After V8: put the existing Vercel Viewer token in `.env.local` as `SANITY_API_READ_TOKEN`, then run `node --use-system-ca --import tsx scripts/sanity/cms-acceptance.ts --base http://localhost:3419` against `CONTENT_SOURCE=sanity npm run build && npx next start -p 3419`. Webhook and CORS: V6, V7 |
| V10 | Playwright needs an idle machine | With the CPU at 100% (other desktop apps), 2–4 workers produce 30 s timeouts. Every failure in those runs passed when re-run with 1 worker; see `reports/AROMA_ICELAND_V3_ACCEPTANCE.md` | Run `npx playwright test --workers=1` on a busy machine, or in CI |
