# D1 migration report (Sanity -> aromaiceland-db)

Generated 2026-12-10T10:10:57.550Z by `scripts/d1/migrate-sanity.ts`. Counts only: no customer data, no export content, no secrets.

- Source: Sanity project `iwtlvc0i`, dataset `production`, export taken 2026-12-10T09:02:24.693Z (364 documents, 209 assets). The dataset was only read.
- Mode: target remote; D1 import: applied at 2026-12-10T10:10:55.053Z.
- Validation on in-memory SQLite with the real migrations: foreign keys OK, import is idempotent (applied twice), every public repository approval verifies its content hash, 0 restricted records public.

## Parity: Sanity documents vs D1 rows

| Entity | Sanity (published + drafts) | D1 rows | Note |
|---|---|---|---|
| Products | 40 + 72 | 112 | 40 approved (repository scheme), 72 legally restricted |
| Categories | 4 + 9 | 13 | drafts stay drafts |
| Product variants (default) | - | 112 | one per product |
| Product-category links | - | 194 |  |
| Product images | - | 167 |  |
| Pages (incl. home) | 8 + home | 9 |  |
| Home hero scenes | 3 | 3 |  |
| Page sections (home + content pages) | 18 | 18 |  |
| Bento tiles | 7 | 7 |  |
| Navigation items (main + footer) | - | 20 |  |
| Settings (site, contact, footer) | 3 | 3 |  |
| FAQ items | 5 | 5 |  |
| Announcements | 1 | 1 |  |
| Redirects | 94 | 94 | old Wix URLs, still served from the build-time list |
| SEO rows | - | 3 |  |
| Sanity documents kept verbatim | 144 | 144 | provenance, never read by the website |
| Entity aliases | - | 128 | repository ids and Sanity twin assets |
| Media references | - | 204 |  |

## Media

| Storage | Rows | Meaning |
|---|---|---|
| static | 75 | public catalog photos already shipped under public/media (immutable static assets; Sanity twins by sha1 recorded as aliases) |
| kv | 29 | public Sanity assets (hero, bento, categories, pages, videos) in KV `aromaiceland-media`, content-addressed `m/<sha256>/orig.<ext>` |
| private | 84 | assets used only by legally restricted drafts: row only, never uploaded, never public |

KV objects planned: 29 originals + 152 WebP variants (widths 96, 256, 384, 640, 828, 1080, 1280, 1920 below the original width).
KV upload this run: 0 originals, 0 variants (0 KiB), 181 already present, 0 failures.
Sanity assets: 209 (207 images, 2 files) = 29 kv + 84 private + 75 static twins (aliases) + 21 not referenced by any document.

## Publication safeguards

- Restricted products (legal exclusion list, tiers R and U): 72 in D1, 0 approved, 0 in `public_products`.
- Public products (view `public_products`): 40 (the 40 approved repository-catalog products); public categories: 4.
- No product is signed or re-signed by the migration. All 40 published Sanity product documents are still `pending` in Sanity (no signature exists), so no `sanity-v1` approval is copied; the website still verifies that scheme per record when one appears.
- Legal pages (terms, privacy, cookies) keep status draft with no approval, as in Sanity.

## Results of the last run

- Warnings: 0.
- Failures: 0 (any failure aborts the run before D1 is touched).

### D1 after import (remote)

| Table | Rows | Expected |
|---|---|---|
| media | 188 | 188 |
| categories | 13 | 13 |
| products | 112 | 112 |
| product_variants | 112 | 112 |
| product_categories | 194 | 194 |
| product_media | 167 | 167 |
| seo | 3 | 3 |
| pages | 9 | 9 |
| page_sections | 18 | 18 |
| section_products | 0 | 0 |
| hero_slides | 3 | 3 |
| bento_tiles | 7 | 7 |
| navigation_items | 20 | 20 |
| settings | 3 | 3 |
| faq_items | 5 | 5 |
| announcements | 1 | 1 |
| redirects | 94 | 94 |
| entity_aliases | 128 | 128 |
| media_references | 204 | 204 |
| sanity_documents | 144 | 144 |
| public_products | 40 | 40 |
| public_categories | 4 | 4 |
| restricted in public_products | 0 | 0 |

## Run history

- 2026-12-10T10:07:18.656Z: dry run; D1 not applied; KV 0 originals + 0 variants uploaded (0 already present); 40 public products; 0 restricted public.
- 2026-12-10T10:08:45.196Z: target local; D1 applied; KV 0 originals + 0 variants uploaded (181 already present); 40 public products; 0 restricted public.
- 2026-12-10T10:10:57.551Z: target remote; D1 applied; KV 0 originals + 0 variants uploaded (181 already present); 40 public products; 0 restricted public.
- Note: the first remote run (before the 10:10 entry above, same day) uploaded the 181 KV objects (29 originals + 152 variants) to `aromaiceland-media` and imported 1488 statements into the remote D1; later runs found everything present.
