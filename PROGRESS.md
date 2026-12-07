# Progress checklist – offline session (Option 1)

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
