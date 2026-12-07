# Blockers and open items

Development ran in **strict offline mode** on a work network:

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
| A1 | **Content from the current site (aromaiceland.com)** | Blocked by the network filter; no content collected, and no request was retried or bypassed | At home, or from owner exports: follow `docs/CONTENT_IMPORT_GUIDE.md`, then `npm run migrate:validate` |
| A2 | **Old URL inventory → redirects** | `content-import/redirects.json` is `[]` | Collect the Wix sitemap or Search Console URLs; review `reports/migration/proposed-redirects.json`; see `docs/DOMAIN_MIGRATION.md` §1 |
| A3 | **Lighthouse scores** | Lighthouse is not installed and cannot be downloaded. **No Lighthouse score is reported anywhere.** Local lab metrics from `npm run perf` (Playwright + CDP) are in `reports/performance.json` | `npx lighthouse http://localhost:3418/is --preset=desktop` (and mobile) on a production build, or PageSpeed Insights after deploy |
| A4 | **`npm audit`** (dependency vulnerabilities) | Needs the npm registry; not run | `npm run audit:deps`; fix high/critical findings |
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
| C1 | Logo (vector) and any brand fonts, with licence. The current wordmark is typographic and the fonts are Geist plus a system serif |
| C2 | Real products: names, IS/EN texts, prices, categories, stock. The demo has 14 neutral products |
| C3 | Product photography with usage rights. The site currently uses generated SVG artwork |
| C4 | **Verified** contact details, company ID, VAT number, opening hours. None are shown until verified |
| C5 | Delivery and payment information texts |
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
- e2e assertions use demo content, so adapt them once real content replaces it.
- The `main` branch does not exist locally. All work is on `feat/website-v1`
  and has **not been pushed**.
