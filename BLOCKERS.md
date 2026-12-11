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
| V3-I1 | Hero images 01–03 (hot spring, midnight spa, lagoon) were requested but are not in HERO/ (only 04 sunset, 05 daylight, 06 aurora); re-checked 2026-12-09 23:00Z. Needs the files from the owner. Ready for them: `scripts/imagery/hero.ts` (desktop + 3:4 phone crop) then `scripts/sanity/import-hero-offers.ts`, or upload directly in Studio (Forsíða → Hero → scene → Mynd / Mynd í síma) |
| V3-I2 | Bento images are 488–756 px wide. Measured: sharp at DPR 1, but 2× / 3× screens need 1.5–2.9× more pixels than exist. Mitigation shipped 2026-12-09: 2× Lanczos3 derivatives + quality 85 (smoother, fewer artefacts; **interpolation cannot restore detail**). Higher-resolution originals (≥ 1600 px wide) from the artist can be swapped in per tile in the Studio |
| V3-I3 | Product cut-outs: catalog photos have white backgrounds, so tiles show them on a plate frame; true cut-outs need transparent PNG/WebP from the owner or supplier |
| C6 | Terms, privacy and cookie texts, reviewed by a qualified person and approved in the Studio. These are **drafts** (noindex) now |
| C7 | Decision on analytics (off by default; Plausible prepared) and on English content scope |
| C8 | Ownership of GitHub repo, Vercel team, Sanity project, domain/DNS (`docs/HANDOVER.md` §4) |

## D. Known technical limitations (accepted)

- CSP allows `'unsafe-inline'` scripts, because every page is static and cannot
  carry nonces (D10 in `DECISIONS.md`).
- Rich text supports headings, paragraphs, lists and notices, but no inline
  bold, italics or links.
- ~~`deliveryInfo` singleton is editable but not yet rendered~~ Removed 2026-12-09 (D55): delivery content lives only in the `delivery` page.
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
| V6 | **Revalidation webhook: secrets differ on Vercel** (re-checked 2026-12-09 23:00Z: live still 401/401; the route itself passes cms-acceptance C16–C18 locally) | The route now accepts two keys: `SANITY_REVALIDATE_SECRET`, and a key derived (HMAC) from the existing `APPROVAL_SIGNING_SECRET`, so no new secret is needed. `scripts/sanity/webhook-key.ts --check` returns **200 for both keys on a local production server** but **401 for both on the live site**. Vercel therefore has an `APPROVAL_SIGNING_SECRET` (the approval endpoint answers 401, not 503), but with a different value from `.env.local`, and the same holds for `SANITY_REVALIDATE_SECRET`. Vercel env cannot be read or changed without Vercel access, which is not authorized. **Mitigation in place:** pages refresh at most every 10 minutes (safety-net revalidation), so published Sanity changes now appear without a redeploy; only the *instant* update waits on this item | Set `SANITY_REVALIDATE_SECRET` in Vercel (Production) to the value in `.env.local` and redeploy (Vercel → Project → Settings → Environment Variables). Then run `node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/webhook-key.ts --check --base https://aroma-iceland.vercel.app`, which should return 200 |
| V7 | ~~Studio CORS origin for the Vercel URL~~ **Resolved** | `https://aroma-iceland.vercel.app` with credentials is in the project CORS origins (verified 2026-12-08) | – |

## V3 (2026-12-08, branch `feat/v3-imagery`): open items

| # | Item | Status / evidence | How to resolve (owner) |
| --- | --- | --- | --- |
| V8 | ~~Sanity import not written~~ **Resolved 2026-12-08** | Written with the owner's temporary local Editor token: 58 documents, 91 images, 0 approvals, backup in `reports/backups/`. Read-back: 0 dangling refs, 0 restricted slugs, 40 pending | Revoke the temporary token. Approve the 40 products in Studio before switching Vercel to `CONTENT_SOURCE=sanity` |
| V9 | ~~Draft preview checks blocked~~ **Resolved 2026-12-09** | `cms-acceptance.ts` against a local production build with CONTENT_SOURCE=sanity: **24 passed, 0 failed, 0 blocked** (C08 valid preview secret → draft mode, C09 forged → 401, C10–C11 draft tiles and image shown, C12 never indexed/cached, C13 English, C14 exit, C15 draft discarded and published revision unchanged). The existing Sanity token was passed only as a process environment variable for that local server; no token was created, printed or written to a file | – (owner: keep the Vercel Viewer token as `SANITY_API_READ_TOKEN` in Vercel, as now) |
| V11 | **Owner image review** | `office-retreat` (colleague in a towel; about page) and `highland-autumn` (old banner of an excluded category, no product shown; delivery tile, FAQ) are in use pending owner review | Replace either in Studio if unwanted (every image is replaceable) |
| V12 | **Delivery fees and payment details** | Fees are copied from the old site and marked as awaiting owner confirmation | Owner confirms fees, payment methods and phone number |
| V10 | Playwright needs an idle machine | With the CPU at 100% (other desktop apps), 2–4 workers produce 30 s timeouts. Every failure in those runs passed when re-run with 1 worker; see `reports/AROMA_ICELAND_V3_ACCEPTANCE.md` | Run `npx playwright test --workers=1` on a busy machine, or in CI |
| V13 | **Categories awaiting legal or regulatory verification** | All 13 original Wix collections exist in Sanity under their original names. The 9 whose products all await verification are **unpublished drafts**, never shown on the website: All Poppers, Big/Small Bottles, Mixed Poppers, Extra Strong, Everest Labels, SALE, Best Seller, Sex Boosters. The 72 restricted products (48 alkyl-nitrite products, 8 inhalation accessories, 2 delay sprays, 14 prescription medicines) are in the dataset as unpublished, unapproved drafts with full data and their original collection memberships (restored 2026-12-09). The migration flagged them for verification; the owner has not decided yet. Studio „Vörur“ shows the reason on each record. Per-record list: `reports/catalog-reconciliation.json`, `reports/CATEGORY_CONTENT_RECONCILIATION.md` | Owner obtains a written legal opinion (alkyl nitrites, sprays), then publishes the draft category and approves products. Prescription medicines stay excluded unless the business is a licensed pharmacy |
| V14 | **Imagery supply for the WOW polish (2026-12-09)** | Only 9 owner-authorized lifestyle photographs exist (`docs/IMAGE_INVENTORY.md` §1), and none is a pure Icelandic landscape: every one shows adult men, with landscape as background. The same photographs therefore recur across the hero, bento, bands and page headers. No stock, AI or unlicensed image was added. Meanwhile: (1) legal pages (terms, privacy, cookies) without a photograph get a drawn, non-photographic Icelandic landscape header (`src/components/content/landscape-art.tsx`); (2) every home section can take its own image and phone image in Studio (Forsíða → Hluti → Útlit; for list sections, choose Bakgrunnur „Mynd hlutans“); (3) the hero satellite frame reuses the next scene's photograph, so no extra file downloads | Owner uploads more authorized photographs in Studio, ideally: 3–5 pure Icelandic landscapes (highlands, coast, aurora, basalt; 2400 px wide plus a 1080 × 1350 phone crop) for page headers and bands, and 2–3 more adult-male lifestyle photographs with documented rights. Record each one in `docs/IMAGE_INVENTORY.md` |
| V15–V17 | ~~Cloudflare account, secrets, KV budget~~ | **Obsolete (owner decision 2026-12-09: Cloudflare stopped, the site stays on Vercel).** Work kept on branch `feat/cloudflare-migration` for possible later use | – |
| V18 | **Vercel Preview pages need the owner's Vercel session** (C0.3/C5.3) | Preview for 3e45e10 **built and deployed** (GitHub commit status "Vercel: Deployment has completed", 2026-12-09 23:02Z); the branch alias `aroma-iceland-git-feat-v3-imagery-sendowebmaster-4394s-projects.vercel.app` answers 302 → Vercel SSO (Vercel Authentication), so its pages can only be viewed in the owner's signed-in browser. The same build output was verified locally (Playwright, cms-acceptance) and live production checks (robots, sitemap, 94 redirects) pass; the footer credit reaches production with the merge to main. Vercel access (CLI or dashboard) is not authorized for the agent | Owner opens https://aroma-iceland-git-feat-v3-imagery-sendowebmaster-4394s-projects.vercel.app/is signed in, checks home (hero, 7 tiles, Offers → /is/tilbod), footer credit; or disables Vercel Authentication for Previews / shares a Preview bypass link |
| V19 | **P0: new bento images not on https://aroma-iceland.vercel.app (2026-12-10)** | Root cause: that URL is the Vercel **Production** deployment, built from `main` @ 2dbc82c (2026-12-09 13:41Z, deployment FeDjRFfJUxBMYmXwtdQUhidsV3PP). The images are on `feat/v3-imagery` (59a0148, 3e45e10, head 77d1ad8), which only builds Previews. Live HTML (/is and /en, `X-Vercel-Cache: HIT/STALE`) has no `/media/bento` and no hero-04; its tiles are main's `/media/original` photographs. Production runs in hybrid mode (homepage from the repository `content.ts`, categories from Sanity), so the Sanity upload alone cannot change the live homepage. Not a caching or fallback problem: the published Sanity homepage references all seven `*-2x.webp` assets (CDN 200). Verified: 77d1ad8 built locally in production mode (`CONTENT_SOURCE=local` + Sanity) renders exactly seven tiles with `/media/bento/0N-*-2x.webp` on /is and /en, all loaded at 1440/820/390, CLS ≤ 0.0006. `main` fast-forwards to 77d1ad8 (11 commits, incl. P0 catalog reconciliation, CMS tools, SEO rules; indexing stays off) | **Resolved 2026-12-10**: owner approved; `main` fast-forwarded 2dbc82c → 8621351, Vercel Production deployment 6cAmA76hVCUhmSKH4gw7MbhzEGWf. Verified on the live URL (browser, 1440/820/390): /is and /en show exactly seven tiles, each `/media/bento/0N-*-2x.webp` loaded, links correct; robots `Disallow: /` and `X-Robots-Tag: noindex` unchanged; key routes 200, Wix redirect 308 |
| V20 | **`main` update for the product-first homepage and Sanity site content (2026-12-10)** | Branch `feat/v3-imagery` is tested locally in production mode. Once on `main`, the live site reads its site content from Sanity. Visible differences that remain from that switch: (1) the About and Delivery pages lose the „drög“ badge and noindex, since in Sanity only legal pages carry approval (deliberate, unit-tested design); (2) the payment page has no header photo (it is a legal page in Sanity, which has no imagery); (3) videos are served from the Sanity CDN; (4) the announcement id is `announcement-ann-1`; (5) English category image alt texts differ in casing. 81 unrelated drafts in the dataset (V13) were not touched | Owner approves updating `main`; then verify /is and /en on the live URL |
| V21 | **Handover not ready: catalog in Sanity unsigned (2026-12-10)** | Re-verified: 112 / 13 accounted for, 0 technical defects (PROGRESS C1). Remaining: (1) the owner (Sanity administrator) approves the 40 tier A products in Studio (bulk „Samþykkja valdar“); (2) legal decision on the 72 restricted records (V13); (3) V6 webhook secret on Vercel; (4) live update measurement (H8); (5) `main` update (V20) | Owner actions; the agent cannot sign approvals or change Vercel env |
| B-A1 | **Local wrangler account cannot reach D1 `aromaiceland-db` (agent B, 2026-12-10)** | `wrangler d1 execute --remote` returns error 7404 and `cf:build` fails with code 10181 (D1 binding not found) from this machine's login. So `cf:build`/`cf:check` and the remote variant of `scripts/seo-completeness.ts` could not be run locally; the repo-data SEO report is the committed one | Run `cf:build`/`cf:check` where the right Cloudflare login exists (Workers Builds does this on push); then `npx tsx scripts/seo-completeness.ts --source d1-remote` |
| B-A2 | **GA4 id and legal text need the owner** | Analytics stays fully off and no banner appears until `NEXT_PUBLIC_GA4_ID` (G-XXXXXXXXXX) is set at build time (owner supplies it; no id was invented). Draft privacy/cookies text has placeholders: controller company details, retention periods (incl. GA retention setting), processors and transfer safeguards | Owner supplies the measurement id and has the text reviewed by a lawyer; then set the pages to approved |

## SEO domain (2026-12-10): aromaiceland.is live as the canonical, indexable site

Verified live (version e1eb8647): robots.txt `Allow` + `Sitemap: https://aromaiceland.is/sitemap.xml`;
sitemap.xml 200, valid XML, 60 URLs, all on aromaiceland.is with is/en/x-default alternates; no
X-Robots-Tag on the apex; workers.dev keeps `noindex` + `Disallow: /`; www → 301 to the apex
(path and query kept); Googlebot UA gets 200 (no Cloudflare challenge).

- **S1 (open): signed (d1-v1) products missing from prerendered lists.** With
  NEXT_PUBLIC_SITE_ENV=production the approval gate needs APPROVAL_SIGNING_SECRET, which the build
  does not have (by design: cf-check-bundle refuses secrets in the bundle). The 4 d1-v1 products
  (amsterdam-black-label, amsterdam-new-formula, amsterdam-xxx, amyl-double-black) therefore render
  on their own pages (runtime, 200) but are absent from category pages, lists and the sitemap.
  Fix to decide: re-sign them under the repository scheme, or a build-time verification key that
  is not the signing secret.
- **S2 (lesson, do not repeat): never revalidate the whole `d1` tag on Workers Free.** A full
  re-render at runtime exceeds the Free CPU limit (`exceededCpu` → 503 on most pages). Done once on
  2026-12-10 (~20 min outage); fixed by deleting the tag row `<buildId>/d1` from
  `aromaiceland-web-tags.revalidations` and re-running `cf-populate-d1-cache.mjs` with fresh file
  times. CMS publishes revalidate narrow tags only.
- **S3 (lesson, 2026-12-11): two broad `products` revalidations within minutes exhaust the Free CPU
  burst.** Cold-cache test of the final hardening: `products` makes ~270 pages cold (menus and
  announcements depend on `productLinks`, so a publish must refresh every page). A cold product page
  costs 200-530 ms CPU, which Free tolerates as a burst: a single targeted save (4-5 cold pages) and
  the first broad sweep passed (one at a time), but a paced 4-way sweep returned 19 % 503, and a second
  broad revalidation 7 min later put the Worker on the strict 10 ms limit (ISR hits cost 10-15 ms):
  503 on most /is pages 07:53-08:01 UTC. Fixed by deleting the three test rows
  (`<buildId>/product|productLinks|productPage`, same `revalidatedAt`) from
  `aromaiceland-web-tags.revalidations` and warming the edge cache gently (1 request per 0.5 s); 0
  errors from 08:02. Since CMS 2c2b680, approve and publish send only `product:<slug>`; only removals
  (revoke, unpublish, archive, restriction), bulk actions and offers stay broad. Never run broad
  revalidations back to back; after one, let real traffic or a gentle 1-at-a-time warm-up refill the
  edge cache.
- Build: prerender now retries failed pages (`experimental.staticGenerationRetryCount`), because
  wrangler's remote D1 proxy drops connections (ECONNRESET/timeouts) and failed 3 builds in a row.
