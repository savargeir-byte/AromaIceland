# SEO

How search engines see the site, and the one switch that lets them in.

## Indexing: one rule, one switch

`src/lib/seo-indexing.ts` decides whether a deployment may be indexed. The same decision drives the robots meta tag (`robotsFor` in `src/lib/seo.ts`), the `X-Robots-Tag` header (`next.config.ts`), `robots.txt` (`src/app/robots.ts`) and the sitemap. Indexing is allowed only when **all** of these hold:

| # | Condition | Blocker id |
|---|---|---|
| 1 | `NEXT_PUBLIC_SITE_ENV=production` | `site-env` |
| 2 | `CONTENT_SOURCE=sanity` (demonstration/repository content is never indexed) | `content-source` |
| 3 | `NEXT_PUBLIC_SANITY_PROJECT_ID` set | `sanity-project` |
| 4 | `VERCEL_ENV` (Vercel) and `DEPLOY_ENV` (Cloudflare, any other host) are not `preview`/`development` | `deploy-env` |
| 5 | `NEXT_PUBLIC_SITE_URL` is https on a real domain (not localhost, an IP, `*.vercel.app`, `*.workers.dev`, …) | `site-url` |
| 6 | `SITE_INDEXING_APPROVED=true` — **the owner's launch switch** | `owner-approval` |

Even on an indexable deployment, a request whose `Host` is not the canonical host (for example the production deployment reached via `aroma-iceland.vercel.app`) gets `X-Robots-Tag: noindex, nofollow, noarchive`.

**Current state:** `SITE_INDEXING_APPROVED` is unset everywhere, so every deployment, including the Vercel preview, is `noindex, nofollow` and `robots.txt` is `Disallow: /`. Do not set it before the owner approves the launch. The variables are read at build time on Vercel, so a change needs a redeploy.

Tests: `tests/unit/seo-indexing.test.ts` (full matrix), `tests/unit/format-env-seo.test.ts`.

## robots.txt

- Not indexable: `User-agent: * / Disallow: /`.
- Indexable: allow `/`, disallow `/studio`, `/api/`, search (`/is/leit`, `/en/search`) and bag (`/is/innkaupapoki`, `/en/bag`); points to `/sitemap.xml`.

`/studio` additionally sends `X-Robots-Tag: noindex, nofollow`; `/api/*` is `no-store`.

## Sitemap (`/sitemap.xml`)

Lists only public content:

- home, all products, offers;
- live categories (published, not archived, not hidden from the menu, not noindex);
- products that are published **and approved** (signed approval) and not noindex. Unapproved drafts appear only in an editor's draft-mode preview and are excluded explicitly (`previewUnapproved`);
- pages whose status is `approved` (the legal pages are drafts and stay out).

Each entry has `is`, `en` and `x-default` (Icelandic) alternates. The sitemap is prerendered without draft-mode cookies, so drafts cannot reach it. Test: `tests/unit/sitemap.test.ts`.

## Canonical, hreflang, Open Graph

`buildMetadata` (`src/lib/seo.ts`) gives every page:

- a self-referencing canonical in its own locale;
- hreflang `is`, `en` and `x-default` → Icelandic;
- Open Graph and Twitter `summary_large_image` with locale `is_IS`/`en_GB`. Sanity images are cropped server-side to 1200 × 630 around the editor's hotspot; without an image the static per-locale card (`public/og/default-<locale>.png`) is used.

JSON-LD (`src/lib/json-ld.ts`, `src/components/ui/json-ld.tsx`): Organization/WebSite on the home page, BreadcrumbList, Product + Offer on product pages (price from `pricing.ts`, so an ended sale is never announced), FAQPage on the FAQ.

## Old Wix URLs

`content-import/redirects.json` (94 entries) is loaded by `next.config.ts` as permanent (308) redirects. Every old URL reaches a live page in one hop: no chains, no loops, no 404 destinations, Icelandic URLs go to Icelandic pages.

Tests: `tests/unit/redirects.test.ts` (map integrity against the reviewed catalog) and `tests/e2e/redirects.spec.ts` (every redirect against the production build).

## Google Search Console (at launch, with the owner's approval)

1. In Search Console, add a **URL-prefix** property for the final domain and choose **HTML tag** verification.
2. Put the token (or the whole `<meta …>` tag) in `GOOGLE_SITE_VERIFICATION` on the Vercel production environment. The layout renders `<meta name="google-site-verification">` only when it is set and well-formed.
3. After the DNS move and `SITE_INDEXING_APPROVED=true`, submit `https://<domain>/sitemap.xml`.
4. Keep the old Wix property for a few months to watch the redirects being picked up.

A domain property (DNS TXT record) also works, but it is a DNS change and needs approval.

## Before launch (checklist)

- [ ] Owner approves the launch → `SITE_INDEXING_APPROVED=true` on **production only**, then redeploy.
- [ ] `NEXT_PUBLIC_SITE_URL` = final https domain; `CONTENT_SOURCE=sanity`.
- [ ] `GOOGLE_SITE_VERIFICATION` set; property verified.
- [ ] `curl -sI https://<domain>/` has no `X-Robots-Tag`; `robots.txt` allows `/`; the preview URL still returns `noindex`.
- [ ] Sitemap submitted.
