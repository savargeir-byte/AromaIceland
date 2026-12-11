# Cloudflare Workers deployment

The site runs on Cloudflare Workers through OpenNext (`@opennextjs/cloudflare`). Vercel stays deployed and unchanged as the rollback until the owner approves the DNS cutover. Target plan: **Workers Free** (USD 0); nothing here needs a paid plan or a payment method.

Files: `wrangler.jsonc` (Worker, bindings, public vars), `open-next.config.ts` (cache setup, build command), `scripts/cf-build.mjs` (image variants + `next build` with the Cloudflare image loader), `scripts/cf-check-bundle.mjs` (refuses bundles that carry secrets), `.dev.vars.example`.

## 1. Account (owner)

- Use a **Cloudflare account owned by the customer**. Never deploy into the developer's own account or another customer's account.
- Check the account before every command: `npx wrangler whoami` must show the customer's account id. Use an API token scoped to that account only. Locally, run every wrangler/opennext command with any other token removed from the environment (`env -u CLOUDFLARE_API_TOKEN …` in Git Bash).
- Plan: Workers Free. Do not enable Workers Paid, R2, Cloudflare Images or Access without the owner's approval.

## 2. One-time resources (Free allowances)

```sh
npx wrangler kv namespace create aroma-iceland-cache        # → id for NEXT_INC_CACHE_KV
npx wrangler d1 create aroma-iceland-tag-cache              # → database_id for NEXT_TAG_CACHE_D1
```

Put both ids into `wrangler.jsonc` (they are identifiers, not secrets). The Durable Object queue (`DOQueueHandler`, SQLite storage) is created by the first deploy through the `v1` migration. The D1 table `revalidations` is created by OpenNext's cache population, which runs as part of `opennextjs-cloudflare deploy`.

## 3. Environment variables

| Name | Kind | Where on Cloudflare |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | public, build time | Workers Builds build variable (`https://aroma-iceland.<sub>.workers.dev` until cutover, then the real domain) |
| `NEXT_PUBLIC_SITE_ENV` | public, build + run time | build variable **and** `wrangler.jsonc` vars (`preview` until launch) |
| `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `NEXT_PUBLIC_SANITY_API_VERSION` | public, build time | build variables |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | public, build time | build variables (empty) |
| `CONTENT_SOURCE` | runtime config, also used at build | build variable and `wrangler.jsonc` vars, **the same value in both** (`local` like the Vercel Preview; `sanity` only after the owner decides, see DEPLOYMENT_VERCEL.md) |
| `DEPLOY_ENV` | runtime config | `wrangler.jsonc` vars (`preview`; `production` only at launch) |
| `CONTENT_SAFETY_NET_SECONDS` | runtime config, optional | `wrangler.jsonc` vars (see section 7) |
| `SANITY_API_READ_TOKEN` | **secret**, build + run time | build secret (prerendering reads the private dataset) **and** `wrangler secret` |
| `APPROVAL_SIGNING_SECRET` | **secret**, build + run time | build environment variable (static generation runs the approval gate; without it the CMS-signed products are not prerendered and `cf-build` refuses to build) **and** `wrangler secret bulk` |
| `SANITY_API_WRITE_TOKEN`, `SANITY_REVALIDATE_SECRET` | **secret**, run time | `wrangler secret bulk` |
| `GOOGLE_SITE_VERIFICATION` | runtime config | `wrangler secret bulk` (or vars) |
| `SITE_INDEXING_APPROVED` | launch switch | **not set** until the owner approves indexing |
| `VERCEL_ENV`, `VERCEL_*` | Vercel only | not used on Cloudflare (`DEPLOY_ENV` replaces it) |

Import secrets without printing them:

1. `npx vercel env pull .env.production.local --environment=production` in the **customer's** Vercel scope (git-ignored).
2. Write a temporary JSON file outside the repository with only the runtime secrets from the table above (never `SITE_INDEXING_APPROVED`, never `VERCEL_*`).
3. `npx wrangler secret bulk <that file>`, then delete the temporary file and `.env.production.local`.
4. `npx wrangler secret list` shows names only; compare with the table.

Never build for deployment on a machine that has `.env.local`: OpenNext copies local `.env` values into the Worker bundle. `npm run cf:deploy` / `cf:upload` run `scripts/cf-check-bundle.mjs`, which stops the deploy if any server secret was baked in.

## 4. Build and deploy

- **Workers Builds (recommended):** connect the customer's GitHub repository in the Cloudflare dashboard. Build command `npx opennextjs-cloudflare build`, deploy command `node scripts/cf-check-bundle.mjs && node scripts/cf-populate-d1-cache.mjs && npx opennextjs-cloudflare deploy && node scripts/cf-populate-d1-cache.mjs --prune-only` (the ISR/data cache is the D1 table `incremental_cache`, filled by `scripts/cf-populate-d1-cache.mjs` through the D1 REST API with the build's `CLOUDFLARE_API_TOKEN`; the first run creates the table from `cloudflare/migrations/0001_incremental_cache.sql`; about 370 D1 row writes and 0 KV writes per deploy), non-production branches `node scripts/cf-check-bundle.mjs && npx opennextjs-cloudflare upload` (preview URLs). Node 22 or newer.
- **From a clean checkout:** `npm ci && npm run cf:deploy`.
- **Local Worker test** (workerd, the same runtime as Cloudflare, local KV/D1): `npm run cf:preview` → http://localhost:8787. Durable Object revalidation does not run locally.

## 5. Sanity

- Add the Worker origin (`https://aroma-iceland.<sub>.workers.dev`, later the domain) to **API → CORS origins with credentials** so `/studio` and draft preview work there.
- Add a **second** GROQ webhook pointing at `https://<worker>/api/revalidate` with the same projection and secret header as the Vercel webhook. Keep the Vercel webhook until Vercel is retired. CMS changes then appear without a redeploy (`revalidateTag` → D1 tag cache).
- Check with `npx tsx scripts/sanity/webhook-key.ts --check --base https://<worker>`.

## 6. What changes compared with Vercel

| Feature | Vercel | Cloudflare |
|---|---|---|
| Image resizing | Next optimiser (`/_next/image`) | Sanity image CDN (`w`, `q`, `auto=format`) and pre-built WebP width variants of the local photos in `/_img/<width>/` (`src/lib/image-loader.ts`) |
| Default share image | was generated by `next/og` | static `public/og/default-<locale>.png` on both hosts |
| Preview guard | `VERCEL_ENV` | `DEPLOY_ENV` (both checked by `src/lib/seo-indexing.ts`) |
| ISR / tags / queue | built in | D1 (`cloudflare/d1-incremental-cache.ts`) / D1 / Durable Object (`open-next.config.ts`) |
| Static file caching | Vercel defaults | `public/_headers` written by `scripts/cf-build.mjs` |
| HSTS | Vercel adds it on its domains; the app adds it on the production site | the app adds it on the production site; also enable HSTS in the Cloudflare zone at cutover |

## 7. Free-plan limits and the KV write budget

Since the incremental cache moved to D1 (about 2 D1 row writes per page regeneration, 100,000/day allowed) KV is written only by the rare redirect-map/snapshot updates and CMS uploads; the KV figures below describe the earlier KV cache.

Workers Free: 100,000 requests/day, 10 ms CPU per request, 50 subrequests per request; KV Free: 100,000 reads and **1,000 writes per day**; D1 Free: 100,000 rows written/day; Durable Objects (SQLite) are on Free.

**Current setting (P0 1102, 2026-12-11): `CONTENT_SAFETY_NET_SECONDS=86400`** in `wrangler.jsonc` vars. With 600 s every visited page was re-rendered every 10 minutes inside a visitor's request (Worker CPU, error 1102). CMS saves revalidate their tags at once; reads whose result depends on the clock (sale prices, scheduled pages, announcement windows) expire at their next boundary (`timedRevalidate` in src/lib/content/d1-provider.ts), and the CMS cron also revalidates `offers` when a boundary passes. The safety net therefore only bounds a lost webhook. The text below describes the earlier KV-era trade-off.

Every re-render of a page or of a cached Sanity query writes to KV. With the 10-minute safety net (`CONTENT_SAFETY_NET_SECONDS=600`) a crawler that visits all ~126 cached pages every 10 minutes would cause far more than 1,000 writes a day; at launch, when crawling starts, this is the first Free limit to watch. Writes over the limit fail (pages keep their last cached version) and reset daily. Options, owner decision:

1. Keep 600 s and watch the KV write graph in the dashboard after launch (USD 0).
2. Raise `CONTENT_SAFETY_NET_SECONDS` (e.g. 21600 = 6 h). The webhook still updates published content at once; only the fallback and the start/end of scheduled sales would lag by up to that interval (USD 0).
3. Workers Paid (USD 5/month): 1 million KV writes/month included.

## 8. DNS cutover (only after owner approval)

1. A day before: lower the TTL of the domain's records at the current DNS host to 300 s.
2. Add the domain to the customer's Cloudflare account (Free zone), add a Custom Domain to the Worker, set `NEXT_PUBLIC_SITE_URL` to `https://aromaiceland.com`, `DEPLOY_ENV`/`NEXT_PUBLIC_SITE_ENV` to `production`, redeploy.
3. Update Sanity CORS and the webhook URL; check robots.txt, the sitemap, canonical URLs and the 94 redirects on the domain.
4. Only with separate approval: `SITE_INDEXING_APPROVED=true`, redeploy, submit the sitemap in Search Console.

## 9. Rollback

Point DNS back to Vercel (TTL 300 s), keep the Vercel webhook active (it never stops), and if needed `npx wrangler rollback` to the previous Worker version. Content lives in Sanity, so nothing has to be migrated back. Keep Vercel deployed for at least two weeks after the cutover.
