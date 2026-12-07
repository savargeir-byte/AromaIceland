# Architecture

## Overview

```text
Browser ──► Vercel CDN ──► static HTML (SSG, per locale)      ◄── next build
                     └──► /api/* (Node functions)             ──► Sanity API (server-side tokens)
                     └──► /studio (client-only Sanity Studio) ──► Sanity API (user's own session)
Sanity webhook ──► /api/revalidate ──► revalidateTag('sanity' | <type>)
```

- **Rendering:** every public page is statically generated per locale with
  `generateStaticParams`.
  - Catalog filtering, sorting, paging and search run on the client from URL
    parameters. The static shell shows a `<Suspense>` fallback, so URLs stay
    shareable without a per-request server.
  - Content changes arrive through tag revalidation, not time-based ISR.
- **Locales:** next-intl 4 with localized pathnames (`/is/vorur` ↔
  `/en/products`) and `localePrefix: 'always'`. Icelandic is the default.
  - `src/proxy.ts` (Next 16's replacement for middleware) negotiates the locale.
    It excludes `api`, `studio`, `_next` and files.
  - The root layout is a pass-through; `[locale]/layout.tsx` renders `<html lang>`.
- **Styling:** Tailwind 4 `@theme` tokens in `src/app/globals.css`.
  - Dark ink palette, purple accent used as light.
  - Fonts: Geist (local woff2, OFL) for text and a system serif stack for
    display. No external font requests.
  - Imagery: generated SVG artwork (`components/ui/art.tsx`) until owner photos
    exist.

## Content layer

```text
getContent()  (src/lib/content/index.ts, React cache)
 ├─ localProvider   – demo data in src/data/demo (always available)
 └─ sanityProvider  – GROQ via server-only clients (src/sanity/client.ts)
      wrapped by withFallback(): dev/preview → falls back to local on error;
                                 production → rethrows
```

- `ContentProvider` (`src/lib/content/types.ts`) is the single typed contract.
  Pages never talk to Sanity directly.
- **Selection:** Sanity is used only when `CONTENT_SOURCE=sanity` and a project
  id is set.
- **Production guard:** with Sanity in production, the private-dataset read
  token, signing secret and webhook secret are required, otherwise rendering
  throws.
- **Approval gate** (`passesApprovalGate`): products and legal pages must carry
  an HMAC-signed approval over the SHA-256 of their current substantive fields.
  - Verified on the server at read time, so edits invalidate approvals.
  - Signatures are created only by `POST /api/approval` after Sanity confirms
    the caller is an administrator.
  - Details: `src/lib/approval/approval.ts`, `docs/SANITY_GUIDE.md` §7a.
- **Draft preview:** the Presentation tool enables Next draft mode via
  `defineEnableDraftMode`. In draft mode the provider reads the `drafts`
  perspective, uncached, with the server token.

## Security

Implemented in `next.config.ts`:

- **Site CSP:**
  - `default-src 'self'`; scripts from `'self'` plus `'unsafe-inline'`, required
    because static pages cannot carry per-request nonces.
  - Images from self and `cdn.sanity.io`.
  - `frame-ancestors 'none'`, `object-src 'none'`, `form-action 'self'`,
    `upgrade-insecure-requests`.
- **Studio CSP:** separate, scoped to `/studio`; allows Sanity origins and eval.
- **Response headers:**
  - nosniff
  - strict-origin-when-cross-origin referrer
  - `X-Frame-Options: DENY`
  - restrictive `Permissions-Policy`
  - COOP same-origin
  - HSTS (production only)
  - `X-Robots-Tag: noindex` everywhere except production with Sanity content.
    Demonstration content is never indexable (`indexingAllowed()` in
    `src/lib/env.ts`).
- **API routes:** `Cache-Control: no-store`.
- **Secrets:**
  - read only through `serverEnv()`
  - `src/sanity/client.ts` imports `server-only`
  - no secret uses the `NEXT_PUBLIC_` prefix
  - `npm run audit:secrets` scans tracked files
- **No data collection:**
  - no forms
  - no cookies set by the site
  - the bag lives in `localStorage`
  - analytics off by default

## Testing

- **Unit (Vitest, 142 tests):**
  - catalog query parsing, filtering and search
  - bag reducer
  - formatting, env and SEO helpers
  - approval hashing, signing and the handler
  - content providers and translation parity
  - Sanity schema
  - migration validators
- **E2E (Playwright, 11 spec files, 68 tests: 49 desktop at 1440×900 + 19
  mobile on Pixel 7):**
  - home, navigation, i18n, catalog, product and bag
  - search and 404
  - SEO tags, security headers
  - responsive overflow at 6 widths
  - axe WCAG 2.2 AA
  - The fixture fails a test on any console error.
- **Tooling:** `scripts/screenshots.ts` (visual QA), `scripts/perf.ts` (lab
  metrics, not Lighthouse).

## Directory map

See `README.md` → Project layout.
