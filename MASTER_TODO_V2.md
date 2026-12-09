# Aroma Iceland V2: master TODO

Branch `feat/v2-premium`, created from `feat/website-v1` at `22e7860` (same commit as owner `main`).
Started 2026-12-08. Nothing in this plan merges to `main`, deploys to production or touches DNS or billing without the owner's approval.

**Legend:**

- `[x]` done and verified (evidence linked)
- `[~]` done locally; the remainder needs credentials, the owner or the network (see `BLOCKERS.md`)
- `[ ]` open
- `[!]` blocked

Streams ran in parallel with separate file ownership:

- **WEB:** `src/components/**`, `src/app/[locale]/**`, `globals.css`, messages, e2e
- **STUDIO:** `sanity.config.ts`, `src/sanity/**`, `src/app/studio/**`, `sanity-provider.ts`, schema tests
- **CORE (lead):** content contract, local provider, migration, docs, QA, reports, commits

| ID | Task | Acceptance criteria | Status | Evidence |
| --- | --- | --- | --- | --- |
| **P00** | **Baseline audit** | | | |
| P00.1 | Repo, branch, working tree | Clean tree; V2 branch from the owner's `main` commit | [x] | `feat/v2-premium` @ `22e7860` |
| P00.2 | Baseline tests | tsc, eslint, unit and build all green before changes | [x] | tsc 0, eslint 0, unit 146/146, build 0 (119 pages) |
| P00.3 | Review of Sanity config, schemas, approvals and images | Findings recorded | [x] | `ARCHITECTURE.md` §V2, `DECISIONS.md` D29+ |
| P00.4 | BEFORE screenshots: site | 24 pages, desktop and mobile | [x] | `reports/screenshots/v2-before/` |
| P00.5 | BEFORE screenshots: Studio (real project, signed in) | 6 screens | [x] | `reports/screenshots/v2-before/studio/` |
| P00.6 | Regression protection checklist | Listed below | [x] | §Regression checklist |
| **P01** | **Purple visual identity** | Palette #08060F / #160B26 / #581C87 / #9333EA / #C084FC / #F5F3FF used site-wide; axe 0 violations | | WEB |
| **P02** | **Cinematic floating hero** | Scenes crossfade, floating layers by depth, parallax, reduced motion (static scene 0), pause control, separate mobile composition, no CLS or overflow, editable in Sanity | | WEB + STUDIO |
| **P03** | **Animated bento tiles** | Size presets, drift/zoom, tilt, lighting, reveal, keyboard, reduced motion, Sanity layouts | | WEB + STUDIO |
| **P04** | **All public pages** | Every template restyled; transparent → solid header; 404, loading, empty, error | | WEB |
| **P05** | **Custom Studio navigation** | Yfirlit, Vörur, Myndasafn, Efni, Þýðingar, SEO, Forskoðun, Hjálp; Vision only for admins; Icelandic | | STUDIO |
| **P06** | **Dashboard** | Real GROQ counts, attention list, real quick actions, loading, error and empty states | | STUDIO |
| **P07** | **Catalog management** | Search, filters, grid and table, paging, archive with confirmation, simplified editor, duplicate never copies approval | | STUDIO |
| **P08** | **Media library** | Upload by drag and drop, search, alt text, usage, delete only when unused | | STUDIO |
| **P09** | **Homepage builder** | Scenes, layers, presets, sections and tiles from closed lists; reorder, hide and duplicate | | STUDIO |
| **P10** | **Presentation preview** | IS/EN locations, draft mode, noindex, no secrets in the browser | | STUDIO |
| **P11** | **Pages, navigation, translations, SEO** | Icelandic schemas, missing-translation highlight, SEO snippet preview, legal pages stay drafts | | STUDIO |
| **P12** | **Migration reconciliation** | Numbers recomputed from the repository; 0 safety errors | [x] | `scripts/migration/reconcile.ts`, `reports/migration-reconciliation.json` |
| **P13** | **Sanity data architecture** | Schemas, references, private dataset, tokens, drafts, approvals, webhook, fallback, backup | | CORE + STUDIO |
| **P14** | **Mobile** | 360–1920 px with 0 overflow; Studio tools usable at 390 px | | WEB + STUDIO |
| **P15** | **Performance** | Lab LCP < 2.5 s, CLS < 0.1; Lighthouse when available | | CORE |
| **P16** | **SEO, security, privacy** | Headers, noindex, secret scan, npm audit triage | [~] | Secret scan passes; audit triaged in `BLOCKERS.md` |
| **P17** | **Vercel production readiness** | Vercel Pro docs, costs, retention, rollback, transfer | | CORE |
| **P18** | **Usability test** | 18 scenarios timed against targets, then improved and retested | | CORE |
| **P19** | **Visual QA** | BEFORE and AFTER screenshots plus recordings | | CORE + WEB |
| **P20** | **Automated tests** | All suites green; skipped or blocked tests listed | | CORE |
| **P21** | **Handover docs** | Icelandic quick start with screenshots plus 7 guides | | CORE |
| **P22** | **Final acceptance report** | `reports/AROMA_ICELAND_V2_FINAL_ACCEPTANCE.md` with a verdict | | CORE |

## Regression checklist (must stay true after V2)

- [ ] Only tier A records are public; tiers R/U are never published (`npm run migrate:reconcile`).
- [ ] Products are public only with a valid server-signed approval, and are not archived.
- [ ] Editing an approved product invalidates its approval (unit test `approval.test.ts`).
- [ ] A duplicated product never carries approval.
- [ ] Legal pages stay drafts (noindex and a draft notice) until approved.
- [ ] Contact details appear only when verified; the conflicting phone number is not shown.
- [ ] No ordering, payments or customer data collection; the bag is local-only and clearly not an order.
- [ ] Demo content is never indexable; previews send `X-Robots-Tag: noindex`.
- [ ] Security headers (CSP, HSTS in production, frame denial, nosniff, Permissions-Policy) are unchanged or stricter.
- [ ] `productionContentProblems()` still blocks a production build that lacks a read token or secrets.
- [ ] 92 active redirects, with no loops or chains.
- [ ] IS/EN message parity; localized paths unchanged.
- [ ] No horizontal overflow at 360–1920 px.
- [ ] axe: 0 violations.

## High priority added 2026-12-09 (owner requests)

| # | Task | Owner of work | Status |
|---|------|---------------|--------|
| H1 | Bulk management toolbar in Vörur (grid + table): select one / page / all matching filters, clear, count; Birta valdar, Samþykkja valdar (admins, server-signed), Taka úr birtingu, Setja í geymslu, Endurheimta, Breyta flokki, uppseld/til á lager, fela/sýna; per-record eligibility reasons; confirmation, progress, per-record results; refresh; revalidation via `/api/studio-revalidate` | Studio | **done** (unit `studio-bulk.test.ts` 31/31; 20 Studio screenshots in `reports/screenshots/studio-bulk/`, offline mock session; not yet tried against real data) |
| H2 | Category management: full inventory (drafts, published, hidden, archived), tree (parent/sub), counts, create/edit/reorder/hide, images, IS/EN; Sanity is the only category source | Studio + schema | **done** (Flokkar tool; tree/cycle/depth validation; unit + screenshots) |
| H3 | Product editor: 7 tabs, searchable category picker with primary category and "Nýr flokkur", pricing preview, one-click Uppseld | Schema + Studio | **done** (7 tabs in the required order; CategoryPickerInput, PricingPreview, AvailabilityInput wired; unit `catalog-model.test.ts`) |
| H4 | Availability labels (Til á lager, Uppseld, Ný vara, Á tilboði, Valin á forsíðu, Falin á vefnum), kept separate from publication and approval | Schema + site | **done** (operational fields, not in approval hash; unit `catalog-visibility.test.ts`) |
| H5 | Sale management: onSale, salePrice, start/end dates, automatic expiry, discount %, strikethrough, sale badge, Offers section = active sales, filter | Schema + site | **done** (`src/lib/content/pricing.ts`, `/is/tilbod` + `/en/offers`; approval hash covers primaryCategory/onSale/saleStart/saleEnd; e2e `offers.spec.ts`) |
| H6 | Developer credit "Powered by Iceveflausnir.is" (new tab, noopener noreferrer) in the global footer, IS + EN | Site | **done** (e2e `footer-credit.spec.ts` 2/2) |
| H7 | `/api/studio-revalidate` (signed-in project members only, known tags only) | API | **done** (unit 2/2; local probe 401/401/200) |
| H8 | Live CMS update without redeploy measured on Vercel | Owner publishes in Studio, `cms-live-update.ts --watch` measures | waiting for owner (auto-mode blocks agent writes to published content) |
