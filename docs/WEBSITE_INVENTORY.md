# Website inventory (M01.1)

What the Aroma Iceland website renders, where each piece of content comes from today, and what the D1 content adapter (`CONTENT_SOURCE=d1`, M04.1) must serve so that pages and components stay unchanged.

Baseline: Worker `aroma-iceland` (https://aroma-iceland.sendowebmaster.workers.dev), built from `feat/cloudflare-migration` with `CONTENT_SOURCE=local` plus a configured Sanity project, i.e. the **hybrid** provider (section 3). Measured on 2026-12-10: sitemap 51 URLs (Icelandic, each with an `en` alternate), 15 distinct Sanity CDN images on `/is`.

## 1. Routes

Locales `is` (default) and `en`, `localePrefix: 'always'`, localized path segments (`src/i18n/routing.ts`). Product and category slugs are shared between locales.

| Route key | `is` URL | `en` URL | Render | Provider calls (besides layout) | SEO |
|---|---|---|---|---|---|
| `/` | `/is` | `/en` | static, ISR | `getHomePage`, `getProducts`, `getCategories`, `getFaqs`, `getAnnouncements`, `getSiteSettings` | `WebSite` JSON-LD; `Organization` JSON-LD only when contact is verified and has a company name |
| `/products` | `/is/vorur` | `/en/products` | static, ISR (`loading.tsx`) | `getProducts`, `getCategories` | |
| `/products/[slug]` | `/is/vorur/<slug>` | `/en/products/<slug>` | `generateStaticParams` from `getProducts(is)`, `dynamicParams = true` | `getProduct`, `getCategories`, `getProducts` (related), `getPage('delivery')` | `Product` + `Offer` JSON-LD (non-demo only), `BreadcrumbList` |
| `/categories/[slug]` | `/is/flokkar/<slug>` | `/en/categories/<slug>` | `generateStaticParams` from `getCategories(is)`, `dynamicParams = true` | `getCategory`, `getCategories`, `getProducts` | `BreadcrumbList` |
| `/offers` | `/is/tilbod` | `/en/offers` | static, ISR | `getProducts`, `getCategories` (active sales only) | |
| `/search` | `/is/leit` | `/en/search` | static shell, client search | `getProducts`, `getCategories`, pages | robots disallow on production |
| `/about` | `/is/um-okkur` | `/en/about` | static, ISR | `getPage('about')` | |
| `/contact` | `/is/hafa-samband` | `/en/contact` | static, ISR | `getPage('contact')`, `getSiteSettings` (contact) | |
| `/faq` | `/is/algengar-spurningar` | `/en/faq` | static, ISR | `getPage('faq')`, `getFaqs` | `FAQPage` JSON-LD |
| `/delivery` | `/is/afhending` | `/en/delivery` | static, ISR | `getPage('delivery')` | |
| `/payment` | `/is/greidslur` | `/en/payment` | static, ISR | `getPage('payment')` | |
| `/terms`, `/privacy`, `/cookies` | `/is/skilmalar`, `/is/personuvernd`, `/is/vafrakokur` | `/en/terms`, `/en/privacy`, `/en/cookies` | static, ISR | `getPage(...)` (legal: draft notice until signed approval) | noindex while draft |
| `/bag` | `/is/innkaupapoki` | `/en/bag` | static shell, client bag (localStorage) | `getProducts` | robots disallow on production |
| `[...rest]` | any unknown path below a locale | | localized 404 | | |
| layout | every page | | | `getSiteSettings`, `getNavigation` (header, footer, demo banner, draft banner) | metadata base, robots meta, Google verification |

Non-page routes:

| Route | Purpose | Notes for the d1 deployment |
|---|---|---|
| `/robots.txt` (`src/app/robots.ts`) | `Disallow: /` unless indexing is approved (`src/lib/seo-indexing.ts`) | unchanged; `SITE_INDEXING_APPROVED` stays unset |
| `/sitemap.xml` (`src/app/sitemap.ts`) | home, products, offers, categories in menu, approved products, approved pages; hreflang `is`/`en`/`x-default` | reads the same provider |
| `/api/revalidate` | Sanity GROQ webhook → `revalidateTag` | kept for Vercel; d1 path uses `/api/cms/revalidate` |
| `/api/studio-revalidate` | Studio bulk actions → `revalidateTag` (Sanity user token) | Sanity only |
| `/api/approval` | signs approvals in Sanity (admin) | Sanity only; CMS signs on the d1 path |
| `/api/draft-mode/enable`, `/disable` | Sanity Presentation draft mode | Sanity only; d1 path uses `/api/cms/preview` |
| `/studio/**` | embedded Sanity Studio | Sanity only (not part of the d1 runtime contract) |
| Proxy (`src/proxy.ts`) | next-intl locale routing; draft cookie ⇒ `noindex` + `no-store` | unchanged |

Headers (`next.config.ts`): CSP (img-src `self`, `data:`, `blob:`, `cdn.sanity.io`; media-src `self`, `cdn.sanity.io`), `X-Robots-Tag: noindex` on every non-approved deployment, `Cache-Control: no-store` on `/api/*`, HSTS only on the production site.

Redirects: 94 permanent redirects from the old Wix URLs, loaded at build time from `content-import/redirects.json` by `next.config.ts` (`redirects()`), served as one 308 hop. On the Cloudflare D1 deployment (`CONTENT_SOURCE=d1`) `next.config.ts` returns no redirects: the Worker entry (`cloudflare/worker.ts`, `src/lib/edge/redirects.ts`) serves the D1 `redirects` table (active rows), cached in KV `redirects/v1` and isolate memory and dropped by the CMS tag `redirects`; the bundled build-time list is the fallback when D1 and KV are unreachable. Vercel/Sanity deployments keep the build-time list.

## 2. Content provider contract

`src/lib/content/types.ts` → `ContentProvider` (every method returns content already resolved for one locale; `Localized` values fall back to Icelandic):

| Method | Returns | Used by |
|---|---|---|
| `getSiteSettings(locale)` | `SiteSettings` { siteName, tagline, description, isDemoContent, contact: `ContactInfo` (only when `verified`), seo } | layout, home, contact |
| `getNavigation(locale)` | `Navigation` { main: `NavItem[]` (label, href, children, `categoryMenu`), footer: `FooterColumn[]`, footerNote } | layout |
| `getHomePage(locale)` | `HomePage` { hero: `Hero` (scenes, motion, video, visual), sections: `HomeSection[]` (12 types, incl. `bento` tiles), seo } | home |
| `getCategories(locale)` / `getCategory(locale, slug)` | `Category` { id, slug, title, description, image, heroImage, heroMobileImage, featured, order, parentSlug, showInMenu, seo } | catalog, menus, home tiles, sitemap |
| `getProducts(locale)` / `getProduct(locale, slug)` | `Product` { id, slug, title, shortDescription, description[], price, salePrice, onSale, saleStart, saleEnd, availability, categorySlugs, primaryCategorySlug, images[], details[], featured, isNew, publishedAt, isDemo, previewUnapproved, seo } | catalog, product, offers, home, bag, search, sitemap |
| `getPage(locale, key)` | `Page` { key, title, intro, body: `PortableBlock[]`, hero, sections: `PageSection[]` (imageFeature, infoCards, imageBand, animatedMedia, gallery), status, isLegal, updatedAt, seo } | about, contact, faq, delivery, payment, terms, privacy, cookies, product page (delivery summary) |
| `getFaqs(locale)` | `FaqItem[]` { id, question, answer, group, order } | faq, home |
| `getAnnouncements(locale)` | `Announcement[]` active now { id, title, body, cta, startsAt, endsAt } | home |

Shared value types: `ImageAsset` { url, alt, width, height, hotspot (0–1, relative to the cropped image), lqip, art }, `InternalHref` (route key + slug, never a raw URL), `Cta` { label, href, variant }, `Seo` { title, description, noIndex, ogImage }. Every visual option (lighting, motion, sizes, overlay, text placement, aspect, layouts, intensities, backgrounds, product frame/position/scale, info-card icons, hero art) is a closed preset list (`src/sanity/schemaTypes/constants.ts`, `src/lib/content/presets.ts`); unknown values fall back to the first preset, never to raw CSS.

Rules applied on top of every provider (`withCategoryTree`, `src/lib/content/category-tree.ts`; pure, no data access):

- "Categories" menu entry lists the live category tree; links and home bento tiles to hidden/archived categories are dropped; featured top-level categories without a tile get one.
- A product in a subcategory also belongs to its ancestors.
- `publicProduct`: categories limited to live ones, primary category kept only when still live, `salePrice` kept **only while the sale is active** (`isSaleActive`: `onSale !== false`, valid whole sale price below price, `saleStart <= now < saleEnd`; unparseable dates fail closed).

Provider-side rules (must be identical in the D1 provider):

- **Products**: visible only when approved (`approvalStatus = approved`), not archived, not hidden, with a slug, **and** the signed approval verifies (`verifyApproval`, HMAC-SHA256 with `APPROVAL_SIGNING_SECRET` over id/type/contentHash/approver/time, plus `contentHash` of the current substantive fields). Without the secret: nothing passes in production; outside production the status alone is used with a warning. Sorted by `publishedAt` desc. Missing availability ⇒ `out_of_stock`. Sale price kept only when valid.
- **Categories**: slug present, not archived, `visible != false`, parent not switched off; ordered by `order` (missing = 9999) then Icelandic title.
- **Links** to products/categories resolve only when the target is publicly visible; otherwise the link (nav item, CTA, tile href) is dropped.
- **Bento product layer**: only when the referenced product is visible; the cut-out wins over the product's first image.
- **Pages**: non-legal pages are `approved`; legal pages are `approved` only with status, approver and date **and** a verified page approval signature; legal pages get no hero or sections.
- **Contact**: only returned when `verified`; social links only `https://` and instagram/facebook/tiktok.
- **Home**: no usable hero scene ⇒ treated as missing (error); hidden sections/tiles dropped; bento sections without tiles dropped.
- **Announcements**: active window evaluated at render time.
- **Draft preview** (authenticated, uncached, noindex): approval status not required, archived/hidden still excluded, unapproved products flagged `previewUnapproved` (never in the sitemap).

## 3. Providers today

| Provider | File | Data | When |
|---|---|---|---|
| local | `src/lib/content/local-provider.ts` | `src/data/site/content.ts` (settings, navigation, hero, home sections, pages, FAQ, announcements, category heroes), `src/data/catalog/approved.ts` → `migrated.ts` (40 tier-A products, categories, images under `/media/catalog`), `src/data/demo/catalog.ts` (neutral demo catalog, only while the approved catalog is empty) | `CONTENT_SOURCE=local` without Sanity |
| sanity | `src/lib/content/sanity-provider.ts` | GROQ queries (published perspective via API CDN, tokenless); preview client with token in draft mode | `CONTENT_SOURCE=sanity` |
| hybrid | `hybridProvider` in `src/lib/content/index.ts` | site content + categories from Sanity; products = repository catalog with approved Sanity products replacing/adding by slug; per-call fallback to local on Sanity errors | `CONTENT_SOURCE=local` **with** a Sanity project id (Vercel Preview and the baseline Worker) |
| e2e fixtures | `src/lib/content/e2e-fixtures.ts` | neutral fixture catalog | local test runs only (guarded) |
| **d1 (new)** | `src/lib/content/d1-provider.ts` + `src/lib/d1/**` | content D1 `aromaiceland-db`, read-only | `CONTENT_SOURCE=d1` (Worker `aromaiceland-web`) |

Caching: Sanity reads use `fetch` with `next: { revalidate: CONTENT_SAFETY_NET_SECONDS (default 600), tags: ['sanity', <type>...] }`; the webhook calls `revalidateTag(<type>, { expire: 0 })`. Cache tags per type: `siteSettings`, `contactInfo`, `navigation`, `footer`, `homePage`, `product`, `category`, `page`, `faqItem`, `announcement`, catch-all `sanity`. On Cloudflare the incremental cache is KV, tag cache D1, queue Durable Object (`open-next.config.ts`).

Because the baseline is hybrid, the D1 data must contain the repository catalog products as well as approved Sanity products (Agent B's import), otherwise the catalog differs from the baseline.

## 4. Images and media

| Source | Where | Used for | How it is resized on Workers |
|---|---|---|---|
| Static catalog photos | `public/media/catalog/*.webp` (75 files, 4.3 MB) | product and category images of the repository catalog | pre-built WebP width variants `/_img/<w>/media/...` (`scripts/image-variants.mjs`, `src/lib/image-loader.ts`) |
| Static editorial | `public/media/editorial/*.webp` (25, 1.2 MB) incl. hero scenes and tile art | local provider, Sanity-imported copies | same |
| Static bento | `public/media/bento/*.webp` (7 tiles × 1x/2x + manifest) | seven bento tile photographs | same |
| Static originals | `public/media/original/*` (photos, 2 looping MP4 + posters) | page sections (delivery, about), animated media | same (MP4 served as is) |
| Site logo | `public/media/site/aroma-iceland-logo.jpg` | Organization JSON-LD | none |
| OG defaults | `public/og/default-{is,en}.png` | default share image | none |
| Sanity CDN | `https://cdn.sanity.io/images/iwtlvc0i/production/<hash>-<w>x<h>.<ext>` | hero scenes, bento tiles, page heroes, category heroes, approved product images (15 distinct on `/is`) | Sanity CDN parameters (`w`, `q`, `auto=format`, crop `rect`) |
| Sanity file CDN | `https://cdn.sanity.io/files/...` | optional hero video, animated media MP4 | none |

Image semantics the D1 adapter must keep: alt text per locale (falls back to the given title), intrinsic width/height **after crop** (prevents CLS), hotspot re-expressed relative to the crop, optional LQIP.

Target on the d1 path (D-006): migrated Sanity assets become static files under `public/media/cms/**` (Agent B) referenced by `media` rows; CMS uploads after the migration live in KV `aromaiceland-media` and are served by the website at `/media/u/<key>` (section 5 of `docs/CLOUDFLARE_DEPLOYMENT.md`). No runtime request goes to `cdn.sanity.io` on the d1 path.

## 5. SEO surface that must stay identical

- `<title>` template `%s · Aroma Iceland`, descriptions from content SEO or fallbacks, `metadataBase` = `NEXT_PUBLIC_SITE_URL`.
- Canonical per locale + hreflang `is`, `en`, `x-default` (Icelandic) on every page and in the sitemap (`src/lib/seo.ts`).
- Open Graph/Twitter: content image (Sanity crops 1200×630) or the static default card.
- Robots meta `noindex, nofollow` + `X-Robots-Tag` header on every non-approved deployment; robots.txt `Disallow: /`.
- JSON-LD: `WebSite`, `Organization` (verified only), `Product`/`Offer` (ISK, effective price, availability), `BreadcrumbList`, `FAQPage`; serialised with `serializeJsonLd` (script-safe).
- Sitemap: only public content (approved products not marked noindex, categories in menu, approved pages).

## 6. What the D1 adapter must serve (summary)

1. All ten `ContentProvider` methods for `is` and `en`, with the visibility, approval, sale-window and link rules of section 2.
2. Site settings, contact, navigation (main with the category menu flag, footer columns, note), home (hero scenes with layers and CTAs, motion, video, visual presets; sections with presets, product picks, bento tiles with images, foreground, product layer), categories (tree, images, hero images, SEO), products (prices, sale window, availability, categories, primary category, images with crop/hotspot/dimensions, details, flags, SEO, signed approval + substantive fields), pages (portable body, hero, five section types, legal approval), FAQ, announcements.
3. Media rows resolving to static `/media/cms/...` paths or KV upload keys with dimensions, alt per locale, hotspot/crop.
4. Draft content for the signed CMS preview (never cached, never in the sitemap).
5. Redirects: done for the D1 deployment (see section 2: Worker entry, KV-cached, `redirects` tag); the 94 build-time redirects remain in `next.config.ts` for non-D1 deployments and as the Worker's fallback.
