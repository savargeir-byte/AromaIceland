# Cloudflare migration assessment

Status: **migration in progress (owner decision 2026-12-09)**. The owner decided to move to Cloudflare Workers **Free** before handover, with zero recurring hosting cost as the primary requirement. Work happens on the branch `feat/cloudflare-migration`; Vercel stays deployed as the rollback, DNS is unchanged and indexing stays off. Deployment steps: [CLOUDFLARE_DEPLOYMENT.md](CLOUDFLARE_DEPLOYMENT.md). Versions: Next.js 16.5.0, `@opennextjs/cloudflare` 1.20.20, wrangler 4.172.1. Prices and limits were read from the providers' pages on 2026-12-09 (sources at the end), in USD excluding VAT.

## Measured on the branch (2026-12-09)

| Measurement | Before optimisation | After | Free-plan figure |
|---|---|---|---|
| Worker upload, uncompressed (`wrangler deploy --dry-run`) | 12,350 KiB | 9,930 KiB | 64 MiB limit |
| Worker upload, gzip | 2,850 KiB | **2,032 KiB** | owner target 3 MiB (Cloudflare's current page lists no compressed limit; the target is kept anyway) |
| Sanity Studio in the Worker | – | not bundled server-side (Studio code loads in the browser) | – |

What made it smaller: the runtime `next/og` share image (resvg + yoga WASM, ~1.4 MB) was replaced by two static PNGs, and images no longer need an optimiser in the Worker (Sanity CDN loader + pre-built local variants). A separate Studio deployment is therefore **not needed** for the size limit.

Still to measure on a real deployment (needs the customer's Cloudflare account): CPU time per request against the 10 ms Free limit, and KV writes per day (see CLOUDFLARE_DEPLOYMENT.md section 7).

### Local Worker test (workerd, `npm run cf:preview`, 2026-12-09)

- **Found and fixed:** `wrangler.jsonc` had `CONTENT_SOURCE=sanity` while the build used `local`. Revalidated pages then switched to Sanity-only mode, where no product has a signed approval yet, and the Worker showed an empty catalog. Runtime is now `local`, the same as the Vercel Preview, and `scripts/cf-check-bundle.mjs` refuses a deploy when build and runtime values differ. Switching to `sanity` stays the owner's decision.
- **Catalog acceptance (P0, part of this migration's acceptance):** on the Worker, `/is/vorur` and `/en/products` show 40 products, the sale filter and `/is/flokkar/tilbod` show 7, and all 4 published categories list products. The 9 unpublished categories return 404. `tests/unit/catalog-reconciliation.test.ts` checks the source → Sanity → website report (112 products, 13 collections, 0 technical gaps).
- **Playwright against the Worker, run serially (`--workers=1`, `PLAYWRIGHT_CHANNEL=chrome`):**
  - `catalog.spec.ts`: 16 passed, 1 skipped (mobile-only skip).
  - `a11y.spec.ts`: 12/12 passed.
  - `responsive.spec.ts` and `bag.spec.ts`: 10/10 passed.
- A full run with parallel workers timed out in 31 tests, with no assertion failures. Local workerd on Windows takes about 200–250 ms per request, static files included, so it is not a measure of Cloudflare's speed.

## Earlier recommendation (kept for the record)

The assessment below recommended staying on Vercel for the launch; the owner has since decided otherwise. It still explains the trade-offs.

## Why Vercel for the launch

1. **Already deployed and verified.** Production at `aroma-iceland.vercel.app` answers 200 with `noindex` and `Disallow: /` as intended, and all 94 Wix redirects resolve in one 308 hop to a 200 page (checked against the live site, 2026-12-09).
2. **No adapter layer.** ISR, `revalidateTag`, draft mode, `proxy.ts`, `next/image` and `next/og` are native Next.js on Vercel. On Cloudflare they run through OpenNext, which needs an incremental cache (R2 or KV), a tag cache (D1) and a revalidation queue (Durable Objects): three more services to configure and monitor.
3. **Images.** `next/image` optimises Sanity and local photos on Vercel with no code. Cloudflare needs either Cloudflare Images (paid per transformation) or a custom loader that uses Sanity's image CDN (free, but code to write and test).
4. **Preview deployments with Vercel Authentication** per branch already protect unapproved content. Cloudflare offers `*.workers.dev` preview URLs; access protection would need Cloudflare Access.
5. **Indexing rule.** `seo-indexing.ts` checks `VERCEL_ENV`; on Cloudflare that condition needs a host-neutral replacement (small change, but it guards indexing, so it must be tested).

## Technical limitations found

| Limitation | Plan | Effect on this site | Mitigation |
|---|---|---|---|
| **10 ms CPU per request** | Workers Free | Rendering a product or category page (React server render, JSON-LD, metadata) on a cache miss or revalidation can exceed 10 ms; requests over the limit fail | Workers Paid (30 s default) |
| 100,000 requests/day | Workers Free | Enough for current traffic, but every request (including static-page hits that pass through the Worker) counts | Workers Paid (10 million/month included) |
| Worker size 64 MiB uncompressed, 1 s startup | Free and Paid | The embedded Sanity Studio enlarges the server bundle; size is not expected to be a blocker at 64 MiB, but a larger bundle slows startup. Not yet measured | Measure with `opennextjs-cloudflare build`; if needed host the Studio free on `*.sanity.studio` |
| 128 MB memory per isolate | Free and Paid | Fine for page rendering; image optimisation is not done in the Worker | – |
| 50 subrequests per request | Workers Free | Sanity queries + cache lookups per render stay well below 50 | – |
| ISR / revalidation needs R2 or KV + D1 + Durable Objects | Free and Paid | Three bindings; their free allowances cover this site | Part of the migration plan |
| No `next/image` optimisation built in | Free and Paid | Must add a loader | Sanity CDN loader (free) |
| `next/og` (OG image generation) in WASM | Free and Paid | Uses CPU; risky under 10 ms | Workers Paid, or pre-render the OG cards |
| vinext (Next.js on Vite) | – | 1.4.x, no full App Router parity (caching, `next/og`, draft mode) | Not recommended for a production shop |

## Monthly operating cost

Sanity stays on the Free plan in every option (20 seats, 2 datasets, 10k documents, 1M API CDN requests, 250k API requests, 100 GB bandwidth, 100 GB assets per month). Domain cost is the same everywhere and left out.

| | Vercel Hobby | Vercel Pro | Cloudflare Workers Free | Cloudflare Workers Paid |
|---|---|---|---|---|
| Base price | USD 0 | USD 20 per developer seat (includes USD 20 usage credit) | USD 0 | USD 5 minimum |
| Allowed use | **Personal or non-commercial only** (Vercel terms §4) | Commercial | No personal-use restriction found on Cloudflare's Workers pricing pages | Commercial |
| Requests / invocations | 1M function invocations, 1M CDN requests | Usage-based (USD 0.60 per 1M invocations) | 100,000/day | 10M/month, then USD 0.30 per 1M |
| CPU | 4 active CPU-hours | Usage-based (from USD 0.128/hour) | 10 ms per request | 30M CPU-ms/month included, then USD 0.02 per 1M ms |
| Bandwidth | 100 GB | 1 TB, then from USD 0.15/GB | Not billed | Not billed |
| Image optimisation | 5,000 transformations | USD 0.05 per 1,000 | Sanity CDN loader: USD 0 | Sanity CDN loader: USD 0 |
| Over the limit | Hobby team can be **paused for up to 30 days** | Billed | Requests fail | Billed |
| **Expected monthly cost for this site** | USD 0 (if Hobby is permitted) | **USD 20** (current traffic fits the included credit) | USD 0, fragile | **USD 5** |

Current traffic is low (prerendered pages, photos served from Sanity's CDN), so none of the usage-based lines is expected to add cost on any plan. The figures are estimates until there is real traffic data.

## Questions for the owner

1. **Which Vercel plan does the project run on, and is it acceptable under Vercel's terms for the shop?** If Pro is needed, compare USD 20/month (Vercel Pro) with USD 5/month (Cloudflare Workers Paid). Under the current rule (no new subscriptions) neither is started without approval.
2. Is hosting the Studio on `<name>.sanity.studio` acceptable? It is free and makes the Cloudflare Worker smaller, but it is a different editing address.

## Migration plan (if the owner approves later)

1. **Branch** `chore/cloudflare-opennext` from `main`. Vercel production stays untouched.
2. Add `@opennextjs/cloudflare` and `wrangler`, `open-next.config.ts` (R2 incremental cache, D1 tag cache, Durable Objects queue) and `wrangler.jsonc` with `nodejs_compat`.
3. Run `opennextjs-cloudflare build` and record the Worker size and the CPU time per page type. This decides Free vs Paid with data and whether the Studio stays in the app.
4. Add a `next/image` loader for `cdn.sanity.io` (or Cloudflare Images if the owner accepts its pricing).
5. Replace the `VERCEL_ENV` check with a host-neutral deployment variable; keep the five other indexing conditions and their tests.
6. Deploy to a `*.workers.dev` URL (automatically noindex by `seo-indexing.ts`). Run the full Playwright suite with `E2E_BASE_URL` pointing at it, the redirect check and Lighthouse.
7. Point a second Sanity webhook at the Worker and verify revalidation end to end.
8. **Cut-over (needs owner approval and a DNS change):** lower the DNS TTL to 300 s a day before, move DNS, keep Vercel deployed for at least two weeks.

## Rollback

Point DNS back to Vercel (TTL already 300 s), then disable the Cloudflare webhook. Content lives in Sanity, so nothing needs to be migrated back.

## Sources (read 2026-12-09)

- Vercel pricing: https://vercel.com/pricing
- Vercel Hobby plan: https://vercel.com/docs/plans/hobby
- Vercel fair use and on-demand prices: https://vercel.com/docs/limits/fair-use-guidelines
- Vercel terms (Hobby §4): https://vercel.com/legal/terms
- Cloudflare Workers pricing: https://developers.cloudflare.com/workers/platform/pricing/
- Cloudflare Workers limits: https://developers.cloudflare.com/workers/platform/limits/
- Sanity pricing: https://www.sanity.io/pricing
- OpenNext for Cloudflare: https://opennext.js.org/cloudflare
