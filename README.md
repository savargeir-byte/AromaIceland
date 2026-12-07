# Aroma Iceland – website

The bilingual (Icelandic / English) catalog website for Aroma Iceland.

- Next.js 16 (App Router), TypeScript strict, Tailwind CSS 4
- next-intl, Sanity CMS, Vitest, Playwright
- Deployable to the owner's own Vercel account

There is no checkout: the shopping bag is a demonstration, and no customer
data is collected. Without configuration the site runs on built-in **neutral
demonstration content**.

- Handover overview: [`docs/HANDOVER.md`](docs/HANDOVER.md)
- Open issues: [`BLOCKERS.md`](BLOCKERS.md)

## Requirements

- Node.js ≥ 20.9 (developed on Node 24; `.nvmrc`)
- npm 10+
- For browser tests: Microsoft Edge or Google Chrome installed locally, or
  `npx playwright install chromium` on a network that allows it

## Getting started

```bash
npm ci
cp .env.example .env.local        # optional – defaults work without it
npm run dev                       # http://localhost:3417  (redirects to /is)
```

- Studio: <http://localhost:3417/studio>. It shows a setup notice until
  `NEXT_PUBLIC_SANITY_PROJECT_ID` is set; see
  [`docs/SANITY_GUIDE.md`](docs/SANITY_GUIDE.md).
- Environment variables:
  [`docs/ENVIRONMENT_VARIABLES.md`](docs/ENVIRONMENT_VARIABLES.md).

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server on port 3417 |
| `npm run build` / `npm start` | Production build / serve on port 3417 |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (flat config) |
| `npm test` | Vitest unit tests (offline) |
| `npm run test:e2e` | Playwright against a production server on port 3418 (`webServer` starts it if needed) |
| `npm run check` | typecheck + lint + unit tests + build |
| `npm run screenshots` | Full-page desktop/mobile screenshots → `reports/screenshots/` |
| `npm run perf` | Local LCP/CLS/TBT measurement with Playwright + CDP (**not** Lighthouse) → `reports/performance.json` |
| `npm run audit:secrets` | Offline scan for committed credentials |
| `npm run audit:deps` | `npm audit` (needs network) |
| `npm run migrate:validate` / `migrate:dry-run` | Validate an owner content export ([`docs/CONTENT_IMPORT_GUIDE.md`](docs/CONTENT_IMPORT_GUIDE.md)) |
| `npm run approve -- <id> approve` | CLI fallback for server-verified approvals |

Browser tests and screenshots with the locally installed Edge:

```bash
npm run build
npx next start -p 3418 &
PLAYWRIGHT_CHANNEL=msedge npx playwright test
PLAYWRIGHT_CHANNEL=msedge npm run screenshots
```

On Windows, run Vitest from PowerShell or cmd in `C:\…`. In Git Bash, a
lower-case `c:` path can load two copies of Vitest.

## Project layout

```text
src/app/[locale]/        localized pages (SSG), opengraph image, not-found
src/app/api/             approval, draft-mode, revalidate routes
src/app/studio/          embedded Sanity Studio (client-only)
src/components/          ui, layout, home, catalog, bag, content
src/lib/                 env, content providers, catalog logic, bag, seo, approval
src/sanity/              schemas, structure, Studio actions, clients
src/i18n/                routing (localized pathnames), request config
messages/                is.json / en.json UI strings
content-import/          owner content templates; raw imports are git-ignored
scripts/                 migration, approve, screenshots, perf, secret-scan
tests/unit, tests/e2e    Vitest and Playwright suites
docs/                    owner + developer documentation
reports/                 screenshots, measurements, final acceptance report
```

Architecture: [`ARCHITECTURE.md`](ARCHITECTURE.md). Decisions:
[`DECISIONS.md`](DECISIONS.md). Plan and status:
[`MASTER_PLAN.md`](MASTER_PLAN.md) and [`PROGRESS.md`](PROGRESS.md).

## Licences

- Code: owned by the client after handover.
- Geist font: SIL Open Font License; see `src/fonts/geist/OFL.txt`.
- Icons: Lucide (ISC).
- All artwork is generated SVG; no stock photography is included.
