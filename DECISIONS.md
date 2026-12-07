# Decisions log

Short records of non-obvious choices, so future maintainers know why. Newest last.

| # | Decision | Why | Alternatives rejected |
| --- | --- | --- | --- |
| D1 | **Next.js 16 App Router, all public pages SSG** | Fast, cheap to host (CDN only), good SEO. Content changes arrive via webhook tag revalidation | SSR per request: higher cost and latency, nothing gained without personalisation |
| D2 | **Catalog filtering on the client from URL params** | Keeps pages static while URLs stay shareable and crawlable (canonical = unfiltered list) | Server-rendered filter pages: would force dynamic rendering |
| D3 | **next-intl with localized pathnames, prefix always, `is` default** | Icelandic URLs for the home market, clean hreflang pairs, no ambiguous unprefixed URLs | Unprefixed default locale: makes caching and hreflang harder |
| D4 | **Sanity as CMS, embedded Studio at `/studio`, owner-owned project** | Free tier likely sufficient (verify), good editor UX, structured bilingual content, no own database to run. Iceveflausnir CMS and Supabase are excluded by the client | Supabase / own DB (excluded), WordPress / Shopify (excluded) |
| D5 | **Local demo provider behind one `ContentProvider` interface** | Site is fully usable and testable offline and before the owner supplies content; Sanity can be switched on by env only | Hard-coding Sanity: impossible to develop and test without credentials |
| D6 | **Production never falls back to demo content** | Showing demo products on the live shop after a CMS outage would be misleading | Silent fallback |
| D7 | **Server-verified, content-hash-bound approvals (HMAC)** | Studio role checks are UI-only; anyone with dataset write access could set `approved`. Binding the signature to a content hash makes substantive edits require renewed approval automatically | Trusting `approvalStatus`; Sanity custom roles (Enterprise plan); webhook-based re-validation (race-prone) |
| D8 | **Private dataset required in production** | A public dataset exposes unapproved published documents through the raw API ("never expose unapproved content through public APIs") | Public dataset + filtering only on the site |
| D9 | **Approval signing via `/api/approval` with administrator check against Sanity `/users/me`** | The signing secret never leaves the server; only administrators can create approvals | Signing in the Studio (would expose the secret) |
| D10 | **CSP with `'unsafe-inline'` for scripts** | Static pages cannot carry per-request nonces; Next.js emits inline bootstrap scripts. Everything else locked to `'self'` (+ Sanity CDN images) | Nonce-based CSP: forces dynamic rendering of every page. Hash-based: not supported by Next for its inline scripts |
| D11 | **Local Geist font (OFL) + system serif display stack; no Google Fonts** | Offline build, no third-party request (privacy), no licence risk. Geist latin covers all Icelandic letters | Google Fonts (network, privacy); downloading other fonts (offline rules) |
| D12 | **Generated SVG artwork instead of stock photos** | No licensing questions, tiny payload, consistent premium look until the owner's photos arrive | Stock photography (licence, offline) |
| D13 | **Deterministic ISK formatter (no `Intl`)** | Browsers and Node ship different ICU data (Edge printed "kr. 21,800"), causing hydration mismatches and inconsistent prices | `Intl.NumberFormat('is-IS')` |
| D14 | **Demonstration bag in `localStorage`, no checkout** | Client requires no payment, no ordering, no customer data | Cart backend |
| D15 | **Studio loaded client-only via `next/dynamic` (`ssr:false`)** | Without credentials the setup notice must load nothing external; Studio CSS/fonts load only when the Studio actually renders | Static import of `next-sanity/studio` (loaded Sanity font CSS on the notice page) |
| D16 | **Playwright uses the locally installed Edge (`PLAYWRIGHT_CHANNEL=msedge`)** | Playwright's Chromium download was blocked (TLS interception on the work network); bypassing certificate checks is not allowed | `NODE_TLS_REJECT_UNAUTHORIZED=0` (forbidden) |
| D17 | **No `vercel.json`** | All headers, redirects and image config live in `next.config.ts`, which also applies to `next start` and tests. Region and Node version are set in the Vercel dashboard | Duplicating config in `vercel.json` |
| D18 | **Raw imports, normalized content and migration reports are git-ignored** | They may contain personal or business-sensitive data from the old site | Committing exports |
| D19 | **Old-URL redirects from a reviewed `content-import/redirects.json`, validated at build time** | Keeps SEO equity; a bad entry fails the build instead of silently breaking | Wildcard catch-all to homepage (bad for SEO) |
| D20 | **Performance measured with Playwright + CDP, labelled "not Lighthouse"** | Lighthouse is not installed and cannot be downloaded offline; real Lighthouse scores must be measured later | Reporting estimated Lighthouse scores (forbidden) |
| D21 | **Indexing requires production + Sanity content** | A production deploy that still serves demo content (missing `CONTENT_SOURCE`) would otherwise get placeholder products indexed by Google | Indexing on `NEXT_PUBLIC_SITE_ENV` alone |
