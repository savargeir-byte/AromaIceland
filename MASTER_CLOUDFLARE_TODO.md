# MASTER CLOUDFLARE TODO: Aroma Iceland on Cloudflare + Iceveflausnir CMS

> **Superseded as the task list (2026-12-10):** the canonical plan and task list are now `MASTER_PLAN.md` / `MASTER_TODO.md` in the CMS repository (`C:\GitHub\AromeIce_CMS`, https://github.com/sendowebmaster-creator/AromeIce_CMS). This file keeps the website-side Cloudflare history and evidence.

Owner decision 2026-12-10: migrate away from Vercel and Sanity to an independent Cloudflare architecture (website + Iceveflausnir CMS + D1). The earlier Cloudflare hold is lifted for development and staging. **Not approved:** production domain cutover, DNS changes, indexing (`SITE_INDEXING_APPROVED` stays unset), paid plans or add-ons, deleting existing services (Vercel, Sanity, Worker `aromaiceland`).

Status legend: `[ ]` open · `[~]` in progress · `[x]` done and verified · `[!]` blocked (reason given).

## 0. Account and guardrails

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 0.1 | Cloudflare account identity checked before every infrastructure change | [x] | Token verified 2026-12-10: active, expires 2027-01-09. Account **"Sendowebmaster@gmail.com's Account"** `e05fb6d818a0884f5a4ac26298eafdae` (owner's account, not Iceveflausnir). `wrangler whoami` matches |
| 0.2 | Free plan only | [x] | `/subscriptions` empty, Workers usage model `standard` (Free). No paid resources created |
| 0.3 | Token stored only in git-ignored `.env.local` (`CLOUDFLARE_API_TOKEN`), never printed or committed | [x] | |
| 0.4 | Pre-existing Worker `aromaiceland` (created 2026-12-09 16:51, no bindings, workers.dev off) left untouched | [x] | |
| 0.5 | **R2 not enabled on the account** (API code 10042, "Please enable R2 through the Cloudflare Dashboard") | [!] | Owner: Dashboard → R2 → enable (Free tier: 10 GB-month storage, 1M Class A and 10M Class B operations/month, free egress; activation asks for a payment method and usage beyond the free tier is billed). Until then: media as immutable static assets + KV fallback |
| 0.6 | **Cloudflare Access (Zero Trust) not enabled** (`access.api.error.not_enabled`) | [!] | Owner: Dashboard → Zero Trust → choose the Free plan (up to 50 users) and a team domain. Until then the CMS uses application-level authentication (never public without login) |
| 0.7 | Turnstile available | [x] | `/challenges/widgets` reachable |

## 1. Baseline: current website on Workers (Sanity-backed)

| # | Item | Status | Evidence |
|---|------|--------|----------|
| 1.1 | `feat/v3-imagery` merged into `feat/cloudflare-migration` | [x] | 425f6c0; tsc, eslint, vitest 457/457 |
| 1.2 | Free resources: KV `aroma-iceland-cache` (2e3ec3655b0649b9a6c11f0ff7edf1da), D1 `aroma-iceland-tag-cache` (ba4da2c9-f30d-4ca8-a287-11d899ae2664) | [x] | |
| 1.3 | OpenNext build + bundle secret check + deploy | [x] | 9,947 KiB / gzip 2,036 KiB; `cf-check-bundle`: no secrets; version 03ace1e6 |
| 1.4 | Smoke test https://aroma-iceland.sendowebmaster.workers.dev | [x] | /is, /en, catalog, offers, product, robots, sitemap, studio 200; unknown page 404; `X-Robots-Tag: noindex`; robots.txt `Disallow: /`; Cloudflare image variants served |

## 2. Target architecture (agents)

- **A, website migration:** Worker `aromaiceland-web` (OpenNext), D1 repository layer replacing the Sanity provider, design unchanged.
- **B, D1 schema + Sanity migration:** shared SQL migrations, idempotent Sanity → D1 import, before/after report.
- **C, Iceveflausnir CMS:** `AromeIce_CMS`, Worker `aromaiceland-cms` (static SPA + API Worker, low CPU for Workers Free), reusing generic GoIceTravel CMS components.
- **D, order administration + inventory:** neutral fixtures, private D1 binding, no payments.
- **E, infrastructure + security:** resources, secrets, Access JWT validation, Turnstile, rate limiting, backups, CI/CD.
- **F, testing, performance, SEO, acceptance:** parity, visual regression, deployed smoke tests, Free-limit measurements.

Detailed task tables are added by each workstream below.

## M10 batch by agent B (local commit, not deployed)

- [x] M10.7 customer contact and floating WhatsApp button (tests/e2e/contact-whatsapp.spec.ts 8/8)
- [x] M10.2 mobile scroll lag measured and reduced (reports/MOBILE_SCROLL_PERFORMANCE.md); remaining jank on home documented
- [x] M10.5 SEO completeness script and fallbacks (reports/SEO_COMPLETENESS.md; remote D1 variant blocked, B-A1)
- [x] M10.3 draft IS/EN privacy and cookies text (owner and lawyer review pending, B-A2)
- [x] M10.4 cookie consent + GA4 Consent Mode v2 Basic (needs the owner's measurement id, B-A2)
- [x] M10.1 availability flags only, no inventory reads or writes
- [ ] Deploy: waiting for the lead (code push auto-deploys aromaiceland-web)
