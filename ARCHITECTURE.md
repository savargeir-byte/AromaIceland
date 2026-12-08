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

- **Unit (Vitest, 145 tests):**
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

## V2 additions (2026-12-08)

### Public site

| Piece | Where | Notes |
| --- | --- | --- |
| Design tokens (deep purple) | `src/app/globals.css` | `#08060F` / `#160B26` / `#581C87` / `#9333EA` / `#C084FC` / `#F5F3FF`. `#9333EA` is used for fills and light only; text accents use `#C084FC` (contrast) |
| Cinematic hero | `components/home/cinematic-hero.tsx` (server), `hero-stage.tsx` (client) | Scene 0 is server-rendered (its `<h1>` is the LCP element). The client part only adds crossfade, parallax and pause/offscreen/visibility handling. Reduced motion: static scene 0, no pause button |
| Generated artwork | `components/art/hero-art.tsx` | 7 SVG motifs (`flacon`, `orb`, `silk`, `petals`, `smoke`, `halo`, `prism`); used when no approved photo is chosen |
| Bento tiles | `components/home/bento.tsx`, `bento-tilt.tsx` | CSS grid driven by size presets; tilt on fine pointers only; `Reveal` handles scroll reveal and is visible without JS |
| Section compositions | `components/home/sections.tsx` | `layout` preset per section type (editorial / bento / spotlight / rail / split / centered) with per-type defaults |
| Draft preview | `components/layout/draft-mode-banner.tsx` | Banner + `<VisualEditing />` only when draft mode is on |

### Content contract (V2)

`Hero = { scenes: HeroScene[], motion, video? }`. Each scene has text,
optional photos, `layers[]` (slot / depth / size / art or image) and a
lighting preset. `HomeSection` gains `layout`, `lighting`, `image`, `art`
and `tiles[]` (type `bento`). All presets are closed unions in
`src/lib/content/types.ts`, mirrored as option lists in
`src/sanity/schemaTypes/constants.ts` with compile-time exhaustiveness checks.

### Studio (customer administration)

```
/studio
 ├─ Yfirlit        tools/dashboard     counts, attention list, quick actions (landing screen)
 ├─ Vörur          tools/catalog       search, filters, grid/table, paging, archive, bulk approve (admins)
 ├─ Efni           structureTool 'efni' Forsíða, Síður, Flokkar, Valmynd, Síðufótur, Tilkynningar,
 │                                     Algengar spurningar, Tengiliðaupplýsingar, Afhending, Stillingar, Ítarlegt
 ├─ Myndasafn      tools/media         upload, search, alt text, usage, safe delete
 ├─ Þýðingar       tools/translations  documents with IS or EN missing
 ├─ SEO            tools/seo           missing titles/descriptions, snippet preview (inputs/SeoInput)
 ├─ Forskoðun      presentationTool    IS/EN locations (src/sanity/presentation.ts)
 ├─ Hjálp          tools/help          Icelandic how-to
 └─ (admins only)  Vision (GROQ), Releases
```

- Pure helpers live in `src/sanity/lib/` and are unit-tested:
  - `content-health.ts`: missing images and translations, needs-review estimate
  - `bulk-approval.ts`
  - `duplicate.ts`
  - `media.ts`
- Inputs (`src/sanity/components/inputs/`):
  - `LocaleInput`: IS/EN side by side, with a "vantar þýðingu" badge
  - `SectionLayoutInput`: only the layouts valid for the section type
  - `SeoInput`: snippet preview with character counters
- Theme: `src/sanity/theme.ts`, dark purple. Login: `auth.loginMethod: 'token'`.

### Data flow and safeguards (unchanged principles, new pieces)

- **Content source:**
  - Sanity `production` is the authoritative source once imported (`CONTENT_SOURCE=sanity`).
  - The local data is fixtures, seed and dev fallback; production never falls back to it.
- **Public products:** a product is public only if it is approved **and** carries a valid server signature over its current content **and** is not archived.
- **Import:** `scripts/sanity/import.ts` refuses a public dataset and never writes approvals. Products arrive `pending`.
- **Approve:** `/api/approval` checks the administrator role with the caller's own token and signs on the server. Bulk approve calls it once per document.
- **Draft preview:**
  - Uses the server-only read token.
  - Text-only stega.
  - Same-origin framing only.
  - Pages in draft mode are dynamic and noindex.
