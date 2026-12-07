# Final acceptance report – Aroma Iceland website v1

| | |
| --- | --- |
| Date | 2026-12-07 |
| Branch | `feat/website-v1` (local only; **not pushed**; no `main` branch exists locally yet) |
| Mode | Strict offline development: localhost only, no downloads, no requests to aromaiceland.com |
| Environment | Windows 11, Node 24.22.0, npm 11.19.1, Microsoft Edge 158.0.4370.61 |
| Stack | Next.js 16.5.0 · React 19.3.1 · TypeScript 6.0.3 (strict) · Tailwind 4.3.5 · next-intl 4.16.4 · Sanity 6.27.0 / next-sanity 13.5.2 · Vitest 5.1.2 · Playwright 1.65.2 · axe-core/playwright 4.14.1 |

All numbers below were **measured in this session**. Anything that was not
measured says so explicitly.

---

## 1. Completed phases

Phase 0 to Phase 15 were all carried out as far as is possible offline. See
`MASTER_PLAN.md`, which shows each phase's status, and `PROGRESS.md`, which
shows the 24 tasks of the offline session with evidence. Phases 5, 6, 9, 10
and 11 each have an external remainder; it is listed in §14 and in
`BLOCKERS.md`.

## 2. Implemented features

**Website (IS default, EN)**

- Localized URLs such as `/is/vorur` ↔ `/en/products`; `/` → `/is`.
- A language switcher that keeps you on the same page.
- A premium dark design system:
  - tokens
  - local Geist font plus a system serif
  - generated SVG artwork instead of photos
- The homepage has 10 sections, including:
  - hero
  - categories
  - featured
  - announcement
  - new arrivals
  - about
  - service
  - delivery
  - FAQ
  - contact CTA
- Catalog:
  - category filter, stock filter, sale filter and price range
  - 5 sort orders
  - pagination
  - URL-driven state
  - mobile filter dialog
- Category pages, product pages and accent-insensitive search (`hordukur`
  finds "Hördúkur").
- Product pages:
  - gallery
  - details
  - related products
  - BreadcrumbList JSON-LD
  - Product JSON-LD, only for real (non-demo) products
- A **demonstration** shopping bag in `localStorage`. It takes no orders and
  collects no data.
- Content pages: about, contact, FAQ, delivery and payment.
- Legal pages (terms, privacy, cookies) are drafts with a visible notice and
  `noindex`.
- A demonstration banner on every page.
- A localized 404 page with a real 404 status.
- Open Graph images, generated per locale.

**CMS (Sanity, embedded at `/studio`)**

- Schemas for products, categories, pages, homepage sections, navigation,
  footer, settings, contact, delivery and announcements, all with localized
  fields.
- Desk structure with an approval workflow.
- **Server-verified approvals:**
  - HMAC-signed and bound to a hash of the content.
  - Any substantive edit hides the item again until it is re-approved.
  - Only a Sanity **administrator**, verified on the server, can approve.
- A **private dataset** is mandatory for production. The build refuses an
  incomplete configuration.
- Draft preview through the Presentation tool and Next draft mode.
- A publish webhook triggers tag revalidation.
- A CLI fallback for approvals: `npm run approve`.

**Tooling**

- Migration validator, dry-run and redirect proposals
  (`npm run migrate:*`).
- Offline secret scan.
- A local performance measurement script.
- A screenshot script.

## 3. Git branch and commit references

Branch: `feat/website-v1`. All commits are local.

| Commit | Summary |
| --- | --- |
| `fbd9b86` | chore: scaffold Next.js 16 project (TypeScript strict, Tailwind 4, ESLint, Vitest) |
| `2d5842e` | feat(content): i18n routing, typed content model, local demo provider and catalog logic |
| `b09eb25` | feat(web): premium dark design system, homepage, catalog, product, legal and bag pages |
| `6b1a011` | feat(cms): Sanity schemas, Studio, provider, server-verified approvals and draft preview |
| `5212989` | feat(migration): owner content templates and dry-run validation tooling |
| `ec2ebcc` | test: unit tests for catalog, bag, env, SEO, approvals, content and translations |
| `c7a0174` | fix(web): deterministic ISK formatting, accessible names, OG images, gallery overflow at 1024px |
| `043f409` | fix(studio): load Studio assets client-side only; setup notice requests nothing external |
| `9081711` | test(e2e): Playwright suites for i18n, catalog, bag, SEO, security, responsive and axe a11y |
| `2027b05` | fix(web): brighter hero still-life above overlays; stacked FAQ heading |
| `bdf76d9` | chore(qa): offline secret scan and Playwright/CDP performance measurement |
| `6069038` | docs(reports): desktop/mobile screenshots and local performance measurements |
| `6dc16f1` | feat(seo): never index demonstration content, even on production |
| `df88071` | docs: handover, Vercel deployment, env reference, domain migration, maintenance |
| `fa726a6` | fix(a11y): demo notice inside a labelled region; catalog heading order |
| `ce7a5a6` | fix(security): JSON-LD escaping was a no-op; escape <, >, & and line separators |
| *(next)* | docs: master plan, progress, final acceptance report and test results (the commit that adds this file; see `git log`) |

## 4. File structure

```text
src/app/[locale]/        localized SSG pages, opengraph-image, not-found, error
src/app/api/             approval · draft-mode/enable|disable · revalidate
src/app/studio/          embedded Sanity Studio (client-only loader + setup notice)
src/components/          ui · layout · home · catalog · bag · content
src/lib/                 env · content (local + sanity providers) · catalog · bag · seo · approval · format
src/sanity/              schemaTypes · structure · actions · clients · env
src/i18n/, messages/     routing (localized pathnames), is.json / en.json
src/data/demo/           neutral demonstration catalog and site content
content-import/          owner templates, redirects.json (raw imports git-ignored)
scripts/                 migration · approve · screenshots · perf · secret-scan
tests/unit, tests/e2e    Vitest (8 files) · Playwright (11 spec files)
docs/                    HANDOVER · CMS_OWNER_MANUAL · SANITY_GUIDE · DEPLOYMENT_VERCEL ·
                         ENVIRONMENT_VARIABLES · DOMAIN_MIGRATION · MAINTENANCE ·
                         CONTENT_IMPORT_GUIDE · OWNER_CONTENT_CHECKLIST
reports/                 screenshots · performance.json · test-runs (raw JSON) · this report
```

## 5. Local development URL

- Dev server: **<http://localhost:3417>** (`npm run dev`). It was left running
  for owner review.
- Production build used for the tests: <http://localhost:3418>
  (`npx next start -p 3418`).
- Studio: <http://localhost:3417/studio>. It shows a setup notice, because no
  Sanity project is configured.

## 6. Desktop and mobile screenshots

These come from the production build at 3418, captured with Edge. All 16 have
**0 px horizontal overflow** (`screenshots/index.json`).

| Page | Desktop (1440) | Mobile (390) |
| --- | --- | --- |
| Homepage IS | [is-home-desktop](screenshots/is-home-desktop.jpg) | [is-home-mobile](screenshots/is-home-mobile.jpg) |
| Homepage EN | [en-home-desktop](screenshots/en-home-desktop.jpg) | – |
| Catalog | [is-catalog-desktop](screenshots/is-catalog-desktop.jpg) | [is-catalog-mobile](screenshots/is-catalog-mobile.jpg) |
| Category | [is-category-desktop](screenshots/is-category-desktop.jpg) | – |
| Product | [is-product-desktop](screenshots/is-product-desktop.jpg) | [is-product-mobile](screenshots/is-product-mobile.jpg) |
| Contact | [is-contact-desktop](screenshots/is-contact-desktop.jpg) | – |
| Terms (draft) | [is-terms-desktop](screenshots/is-terms-desktop.jpg) | – |
| Search | [is-search-desktop](screenshots/is-search-desktop.jpg) | – |
| Bag (demo) | [is-bag-desktop](screenshots/is-bag-desktop.jpg) | [is-bag-mobile](screenshots/is-bag-mobile.jpg) |
| Mobile navigation | – | [is-mobile-navigation](screenshots/is-mobile-navigation.jpg) |
| 404 | [is-404-desktop](screenshots/is-404-desktop.jpg) | – |
| Studio (setup notice) | [studio](screenshots/studio.jpg) | – |

The screenshots were taken at `2027b05`. Later commits changed no visible
layout: only landmark semantics, a visually hidden heading and indexing
headers.

## 7. Test counts and actual results

| Suite | Result | Raw output |
| --- | --- | --- |
| Unit (Vitest) | **145 / 145 passed**, 0 failed (8 files) | `test-runs/unit-results.json` |
| E2E (Playwright on Edge 158) | **68 tests: 58 passed, 10 skipped, 0 failed, 0 flaky** (21 s) | `test-runs/e2e-results.json` |
| TypeScript | `tsc --noEmit`, exit 0 | – |
| ESLint | `eslint .`, exit 0, 0 warnings | – |
| Secret scan | `npm run audit:secrets`, passed. A fake planted token was correctly detected, then removed | – |
| axe (WCAG 2.2 A/AA + best-practice) | **0 violations of any impact** on 11 pages × desktop and mobile. The one "incomplete" item per page is colour contrast over gradients, which needs a manual check | – |

**Unit tests by file:**

| File | Tests |
| --- | --- |
| `sanity-schema` | 60 |
| `migration` | 28 |
| `approval` | 17 |
| `content` (translation parity included) | 13 |
| `catalog` | 10 |
| `format-env-seo` | 6 |
| `seo` (JSON-LD escaping included) | 6 |
| `bag` | 5 |

**E2E projects:** desktop at 1440×900 runs 49 tests; mobile on Pixel 7 runs 19.

**The 10 skips are deliberate** and declared in the specs:

- 6 × responsive widths in the mobile project. Those widths are already
  covered by the desktop project, which resizes.
- Desktop-only and mobile-only navigation tests running in the other project.
- The sale-filter test on mobile, where the filter panel is covered by the
  mobile filter test.

Playwright's bundled Chromium could not be downloaded (TLS inspection), so
every browser test ran on the installed Edge. Firefox and WebKit were **not
tested**.

## 8. Production build result

- `next build` with Next.js 16.5.0, run offline: **exit 0**. It generated 71
  static pages: every public page is SSG in both locales, plus `robots.txt`,
  `sitemap.xml`, `icon.svg` and the OG images.
- Dynamic routes: `/api/approval`, `/api/draft-mode/enable|disable`,
  `/api/revalidate` and `/studio/[[...tool]]`.
- **Production-environment checks**, with `NEXT_PUBLIC_SITE_ENV=production`
  and the placeholder domain `https://www.example.is`:
  - **Demo content:** `robots.txt` returns `Disallow: /`, with
    `X-Robots-Tag: noindex` and `<meta robots noindex>`. HSTS is present and
    canonical URLs use the domain. Demo content is never indexable.
  - **Before the demo rule was added, the same build showed:**
    - `Allow: /` and the sitemap URL on the domain
    - no `X-Robots-Tag`
    - canonical and hreflang (is/en/x-default) on the domain
    - drafts as `noindex`
    - `upgrade-insecure-requests`
    - no `unsafe-eval`
  - **`CONTENT_SOURCE=sanity` without secrets:** the build fails with
    **exit 1**, listing the missing read token, signing secret and webhook
    secret. No network request was made.

## 9. Lighthouse results

**Not measured.** Lighthouse is not installed, and it could not be downloaded
in offline mode. No Lighthouse score is claimed anywhere.

As a substitute, local lab metrics were measured with Playwright + CDP on Edge
against the production build, at `2027b05`. This is **not Lighthouse** and the
numbers are not comparable to Lighthouse scores. Each value is the median of 3
runs (`performance.json`).

| Page | Mobile* FCP / LCP | Mobile CLS | Mobile TBT≈ | Desktop LCP | JS transferred |
| --- | --- | --- | --- | --- | --- |
| `/is` | 1264 / 1348 ms | 0 | 112 ms | 844 ms | 201 KB |
| `/is/vorur` | 1328 / 1328 ms | 0 | 89 ms | 636 ms | 211 KB |
| `/is/vorur/keramikvasi-hekla` | 1156 / 1156 ms | 0 | 100 ms | 656 ms | 211 KB |
| `/en/categories/kerti` | 1220 / 1220 ms | 0 | 99 ms | 616 ms | 211 KB |
| `/is/skilmalar` | 1036 / 1036 ms | 0 | 108 ms | 472 ms | 195 KB |

\* Mobile profile: 390×844, 4× CPU slowdown, 1.6 Mbps and 150 ms RTT, served
from localhost (no real CDN latency). TBT is approximated from long tasks after
FCP.

## 10. Security findings

| Area | Finding |
| --- | --- |
| Headers | CSP, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, COOP; HSTS on production only. Verified by e2e and on the production build |
| CSP trade-off (accepted, D10) | `script-src 'unsafe-inline'` is required because every page is static and Next.js emits inline bootstrap scripts without nonces. This is mitigated by: no user-generated HTML, all content rendered as text (React escaping, no `dangerouslySetInnerHTML` except escaped JSON-LD), and `object-src 'none'`, `base-uri 'self'`, `form-action 'self'`, `frame-ancestors 'none'` |
| **Fixed this session** | The JSON-LD serializer's `<` escaping was a no-op (`'<'` *is* `<` in JS), so CMS text containing `</script>` could have broken out of the structured-data element. Because the CSP allows inline scripts, this was a real XSS risk once CMS content is live. Fixed in `ce7a5a6` with hostile-input unit tests |
| Studio | Separate, scoped CSP (needs `unsafe-eval` and Sanity origins); `noindex`; loaded client-only |
| Secrets | Server-only via `serverEnv()`; `server-only` guard on the Sanity clients; nothing secret is `NEXT_PUBLIC_`; secret scan passes; `.env*` ignored |
| Approvals | HMAC-SHA256 with a timing-safe compare; the content hash covers substantive fields; administrator verified server-side; fails closed in production |
| Unapproved content | A private dataset is enforced for production + Sanity; unapproved items are filtered on the server, and drafts are only visible in draft mode |
| API routes | `no-store`; unauthenticated or unconfigured calls are refused (e2e); draft-mode disable redirects only to same-site paths (e2e) |
| Input handling | Catalog query params are validated (e2e: `<script>`, negative page, path traversal fall back safely); tampered bag `localStorage` is ignored (e2e) |
| Privacy | No forms, no cookies set by the site, no analytics, no external requests from public pages (fonts and images are local) |
| **Not done** | `npm audit`, which needs the registry (A4). No external penetration test |

## 11. Sanity readiness

**Ready to connect.** Schemas, Studio, provider, approvals, preview and the
webhook are all implemented and unit-tested offline. The setup steps are in
`docs/SANITY_GUIDE.md`.

**Not verified**, because it needs a real project and network (B1–B4):

- Studio login and queries.
- Whether the Studio exposes the user token to the approval action. If it does
  not, the CLI fallback is available.
- The role format returned by `/users/me`.
- Presentation preview.
- Webhook delivery.

## 12. Vercel readiness

**Ready to import.** The offline build passes. Env validation and production
guards are in place. Preview environments are noindex. Node version is pinned
(`.nvmrc`), and no `vercel.json` is needed. The step-by-step guide covers env
vars, preview vs production, domain, webhook, smoke test, rollback, retention
and spend controls (`docs/DEPLOYMENT_VERCEL.md`).

**Not done, by rule:** no Vercel project was created and no deployment was
made.

## 13. Missing owner-supplied content

Details are in `docs/OWNER_CONTENT_CHECKLIST.md`.

- Logo (vector) and brand fonts, with licences.
- Real products: IS/EN texts, prices, categories, stock.
- Product photography with usage rights.
- **Verified** contact details:
  - email
  - phone
  - address
  - opening hours
  - company ID (kennitala)
  - VAT number
- Delivery and payment texts.
- Terms, privacy and cookie texts, reviewed by a qualified person and then
  approved in the Studio.
- Decisions on analytics and on the scope of English content.
- Old-site content and URL inventory. This could not be fetched offline.

## 14. Remaining external dependencies

| Item | Needs |
| --- | --- |
| Content and URLs from aromaiceland.com | Home network or owner exports |
| Lighthouse | Network (install) or a deployed URL + PageSpeed Insights |
| `npm audit` | npm registry |
| Playwright Chromium / Firefox / WebKit | Browser download |
| Sanity project (private dataset, tokens, CORS, webhook) | Owner account + network |
| Vercel project, env vars, domain | Owner account + network |
| Current pricing for Vercel, Sanity and the domain | Provider websites |

## 15. Estimated recurring service costs

**Not verified.** Prices could not be checked offline, and no figures are
quoted as fact. All of these costs are paid by the owner directly to the
providers; there is **no developer fee**. The checklist is in
`docs/MAINTENANCE.md` §5:

- **Vercel:** most likely the **Pro** plan (one seat), because Hobby is for
  non-commercial use. Verify the plan terms and price.
- **Sanity:** the **Free** plan is likely sufficient for one small shop.
  Verify that it includes private datasets, and check the user and request
  quotas.
- **Domain:** renewal fee at ISNIC or the current registrar.
- **Optional:** Plausible (paid) if analytics is approved.
- **Wix:** can be cancelled after a stable launch. This is the owner's
  decision.

## 16. Production launch checklist

1. Owner review of the local build. Then push the branch and merge to `main`,
   **only after** the owner's approval.
2. On a normal network: run `npm audit`, install a browser, run Lighthouse,
   and collect old-site content and URLs.
3. Owner creates the accounts: GitHub, Vercel (plan per terms), Sanity with a
   **private** dataset, and confirms domain/DNS access. Turn on 2FA.
4. Configure Sanity: CORS, Viewer and Editor tokens, webhook, and invite the
   owner as Administrator.
5. Configure Vercel env vars for Production and Preview, with separate secrets.
6. Import content (`npm run migrate:validate`), upload photos, delete the demo
   products, and **approve** products and legal pages.
7. Test approvals (administrator ✓, editor ✗, edit hides the item), preview
   and webhook.
8. Production deploy, then the smoke test (`DEPLOYMENT_VERCEL.md` §6).
   Lighthouse on mobile.
9. Review redirects, switch DNS (keep MX records), Search Console with the
   sitemap.
10. Handover: owner rotates tokens, developer access is removed, first Sanity
    backup.

## 17. Known limitations

- `'unsafe-inline'` in the script CSP (see §10).
- Rich text has no inline bold, italics or links.
- The `deliveryInfo` singleton is not rendered yet. The delivery page uses the
  page document.
- Client-side search is suitable for hundreds of products, not thousands.
- The e2e tests assert demo content and must be adapted once real content
  replaces it.
- The approval flow, preview and webhook are untested against a real Sanity
  project.
- Browser coverage is Edge (Chromium) only.
- Colour contrast over gradient backgrounds was reviewed visually, not
  verified automatically.
- The current design uses generated artwork. The final visual impression
  depends on the owner's photography.

## 18. Verdict

| Scope | Verdict | Reason |
| --- | --- | --- |
| **Local development / owner demo** | **GO** | Builds offline; all automated checks pass (145 unit, 58/0 e2e, tsc, ESLint, axe 0, secret scan); 0 px overflow at 6 widths; dev server running on :3417 |
| **Production launch** | **NO-GO (for now)** | No real content or photos, legal texts unapproved, no Sanity/Vercel accounts, Lighthouse and `npm audit` not run, approval/preview/webhook untested against Sanity, redirects empty |
| **Overall** | **CONDITIONAL GO** | The code base is ready for handover and configuration. Production becomes GO when the items in §16 (steps 2–8) are completed and verified |

---

## Checklist: to do from home (normal network)

- [ ] `npm ci` (fresh), then `npm run audit:deps`. Fix high/critical findings.
- [ ] `npx playwright install chromium firefox webkit`, then run
      `npx playwright test` without `PLAYWRIGHT_CHANNEL` on all engines.
- [ ] Lighthouse (mobile and desktop) on `npm run build && npx next start -p 3418`
      for `/is`, `/is/vorur` and a product page. Save to `reports/lighthouse/`.
- [ ] Collect the old site's content and URL inventory (aromaiceland.com
      sitemap, Wix export), following `docs/CONTENT_IMPORT_GUIDE.md`. Run
      `npm run migrate:dry-run` and review `reports/migration/` (git-ignored).
- [ ] Fill `content-import/redirects.json` from the reviewed proposals.
- [ ] Check current pricing for Vercel, Sanity and the domain, and give the
      owner a cost summary.
- [ ] With the owner: create the Sanity project (private dataset) and verify
      B1–B4 in `BLOCKERS.md`, especially the Studio approval token and the
      `/users/me` role format.
- [ ] With the owner: Vercel preview deploy and smoke test. Production only
      after content approval.
- [ ] After owner review: `git push -u origin feat/website-v1` and open a pull
      request to `main`.
