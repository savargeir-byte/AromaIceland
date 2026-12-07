# Master plan – Aroma Iceland website v1

**Scope:** a one-time build of a premium, bilingual (IS/EN) catalog website,
handed over to the owner. The owner owns and pays for every account: GitHub,
Vercel, Sanity and the domain. The developer provides no hosting and charges no
monthly fee.

**Excluded:**

- payment gateway
- live ordering
- customer data collection
- Iceveflausnir CMS
- Supabase, Firebase, Shopify, WordPress, Wix dependencies
- paid-service creation
- production deployment
- DNS changes
- changes to the Wix site
- changes to any other repository

**Mode:** development ran in **strict offline mode**: localhost only, no
downloads, no requests to aromaiceland.com. Network-dependent work is listed in
`BLOCKERS.md` and the "from home" checklist in
`reports/FINAL_ACCEPTANCE_REPORT.md`.

Branch: `feat/website-v1` (local only, **not pushed**).

## Phases

**Legend:**

- ✅ done and verified locally
- 🟡 done offline; needs a network, credentials or owner content to finish
- ⛔ blocked

| Phase | Title | Status | Notes |
| --- | --- | --- | --- |
| 0 | Repository and environment | ✅ | Next.js 16.5, TS strict, Tailwind 4, ESLint, Vitest, Playwright; scripts; `.gitignore` covers raw imports, normalized content and migration reports |
| 1 | Premium visual design system | ✅ | `@theme` tokens, local Geist + system serif, generated SVG art, components |
| 2 | Homepage | ✅ | Hero, categories, featured, announcement, new arrivals, about, service, delivery, FAQ, contact CTA |
| 3 | Website pages | ✅ / 🟡 | All templates built; legal texts stay **drafts** until the owner approves |
| 4 | Generic catalog functionality | ✅ | Filters, sort, paging, accent-insensitive search, demo bag |
| 5 | Sanity CMS | 🟡 | Schemas, Studio, provider, server-verified approvals, draft preview, webhook. Untested without a project (B1–B4) |
| 6 | Wix content migration preparation | 🟡 | Templates, validator, dry-run, redirect proposals. Content not collected (A1) |
| 7 | Localization | ✅ | Localized paths, IS/EN message parity (unit-tested), hreflang |
| 8 | SEO | ✅ | Metadata, canonical, sitemap, robots, JSON-LD, OG images, 404, redirects; demo content never indexed |
| 9 | Performance and accessibility | ✅ / 🟡 | axe: 0 violations; local lab metrics measured. **Lighthouse not run** (A3) |
| 10 | Security and privacy | ✅ / 🟡 | CSP and headers, secret scan, no data collection. `npm audit` not run (A4) |
| 11 | Vercel deployment preparation | 🟡 | Docs and env guards ready. No deployment, by rule |
| 12 | Automated testing | ✅ | 145 unit; 58 e2e passed + 10 skipped by design, on Edge 158 |
| 13 | Visual quality assurance | ✅ | 16 screenshots, 0 px horizontal overflow |
| 14 | Documentation and owner handover | ✅ | `docs/`, README, ARCHITECTURE, DECISIONS |
| 15 | Final acceptance report | ✅ | `reports/FINAL_ACCEPTANCE_REPORT.md` |

## Next milestones (outside this session)

1. Owner review of the local build (`npm run dev` → <http://localhost:3417>).
2. On a normal network: items A1–A5 in `BLOCKERS.md`.
3. Owner creates the accounts. Configure Sanity and Vercel per
   `docs/DEPLOYMENT_VERCEL.md`.
4. Import and approve real content. Production deploy. Domain switch.
