# Content import guide

How the owner's content gets from the old Wix site into the new website – safely, with a
dry run before anything is imported.

> **Why this process?** The old site (Wix) could not be scraped from our network, and we do not use
> private Wix APIs. Instead the **owner exports** the content from their own Wix account (or copies
> it into the templates by hand), and we validate it locally. Nothing is imported or published by the
> validation tooling.

Roles: **Owner** = Aroma Iceland (owns the content, the Wix account and the usage rights).
**Developer** = runs the tooling and prepares the import. **Legal reviewer** = signs off regulated
product texts and legal pages.

---

## 1. Owner: export the content from Wix (manually)

Log in to the Wix dashboard as the site owner and export what Wix allows:

1. **Products:** *Store Products → More actions → Export to CSV*. This gives names, descriptions,
   prices, SKUs and image URLs. The Wix CSV is **not** directly in our format – use it as a source
   when filling `products.template.csv`.
2. **Categories / collections:** note each collection's name, description and image.
3. **Pages:** copy the text of About, Contact, Delivery, Payment, Terms, Privacy, Cookies and FAQ.
4. **Images:** download the original product, category and hero images from the Wix *Media Manager*
   (originals, not thumbnails). Only include images the owner has the right to use.
5. **Old URLs:** export the sitemap (`/sitemap.xml` in the owner's browser, or *Settings → SEO Tools*)
   and list every product, category and page URL – needed for redirects so search rankings carry over.
6. **SEO:** for important pages, copy the SEO title and description from *Wix SEO settings*.

Save spreadsheets as **CSV UTF-8**. Never re-type Icelandic letters through a tool that changes the
encoding – the validator rejects mojibake such as `Ã°` (should be `ð`) or `Ã¾` (should be `þ`).

See [`OWNER_CONTENT_CHECKLIST.md`](OWNER_CONTENT_CHECKLIST.md) for the complete list of what the owner
must supply.

## 2. Fill the templates

Templates live in `content-import/templates/`. **Copy** them; do not edit the templates in place.
Every demo row is clearly marked `DÆMI – skiptið út` / `EXAMPLE – replace` and uses the slug prefix
`demo-` – delete those rows in your copies.

| File | Notes |
| --- | --- |
| `products.csv` (or `.json`) | One row per product. `price_isk` whole ISK (`4990`). `categories` and `images` separated by `\|`. `legal_review_status` = `pending` until approved. `old_wix_url_is/en` = the product's old Wix URL. |
| `categories.csv` | Slug, IS/EN title and description, image, order. |
| `pages.json` | Localized blocks (`heading`, `paragraph`, `list`, `notice`). Legal pages: `"isLegal": true`, `"status": "draft"` until approved. |
| `faq.csv` | `id,group_is,group_en,question_is,question_en,answer_is,answer_en,order`. |
| `image-map.csv` | Every image: `file,sha256(optional),alt_is,alt_en,usage,source_url,rights_confirmed`. `usage` is `product`, `category`, `hero`, `hero-mobile`, `page`, `logo`, `og` or `other` (optionally `product:<slug>`). |
| `translation-map.csv` | UI strings: `key,is,en,status` (`todo`, `draft`, `approved`). |
| `slug-map.csv` | `old_url,locale,entity_type,entity_slug,new_path`. Leave `new_path` empty – it is computed from the site's routes (e.g. product `x` → `/is/vorur/x`, `/en/products/x`). |
| `seo-map.csv` | SEO title (≤ 60 chars recommended) and description (≤ 160) per entity. |

Slugs are lowercase ASCII with hyphens: `ilmkerti-lavender`, not `Ilmkerti Lavender` or `þang-kerti`.

## 3. Drop the files into the inbox

```text
content-import/inbox/
├── products.csv
├── categories.csv
├── pages.json
├── faq.csv
├── image-map.csv
├── slug-map.csv
└── images/
    ├── ilmkerti-lavender-1.jpg
    └── …
```

The inbox is **git-ignored** (except `.gitkeep`): raw owner content is never committed before review.

## 4. Run the dry run

```sh
npx tsx scripts/migration/validate.ts --input content-import/inbox --dry-run --out reports/migration
# same thing: npm run migrate:dry-run
```

`--dry-run` is the default. It writes only:

- `reports/migration/validation-report.md` – human-readable report
- `reports/migration/validation-report.json` – the same data, machine-readable
- `reports/migration/proposed-redirects.json` – redirect candidates

Exit code `1` = errors found; `0` = no errors (warnings allowed). An empty inbox exits `0` with a clear
"inbox is empty" message.

> **Windows tip:** run commands from a terminal whose current folder is spelled `C:\GitHub\AromaIceland`
> (capital `C:`). Vitest on Windows can fail with "failed to find the current suite" when the drive
> letter is lower-case (`c:\…`).

To see what a good run looks like, validate the templates themselves:

```sh
npx tsx scripts/migration/validate.ts --input content-import/templates --out tmp/migration-check
```

## 5. Read the report

| Section | What to do |
| --- | --- |
| **Errors** | Must be fixed. Schema errors (bad slug, price, availability), encoding/mojibake, missing or broken images, images without alt text/image-map entry, unknown categories, duplicate slugs, redirect conflicts. |
| **Warnings** | Review. SEO text too long, missing English, small images, unused images, legal review pending. |
| **Duplicates** | Duplicate slugs (error); duplicate titles, identical descriptions, identical image files (warnings – usually copy/paste mistakes). |
| **Missing translations** | List of fields with no English (or Icelandic) text, plus coverage per content type. |
| **Legal review** | Products that are `pending`/`rejected` and legal pages still in `draft`. |
| **Importability** | Which products *would* be importable and why the others are blocked. |
| **Images** | Format, pixel size, SHA-256, where each image is used. |
| **Proposed redirects** | Old Wix path → new localized path. |

## 6. Fix and repeat

Fix the source files (preferably in the original spreadsheet, then re-export as CSV UTF-8) and run the
dry run again until there are **no errors**.

## 7. Legal review (required for regulated products)

Product texts for regulated product categories (and all legal/policy pages) must be reviewed by the
owner **and** a legal reviewer before publication:

1. Send the reviewer the "Legal review" list from the report, together with the product texts.
2. After written approval, set `legal_review_status` to `approved` (products) or `"status": "approved"`
   (legal pages). Record who approved and when in the project notes.
3. Rejected texts: set `rejected` (they are never imported) or rewrite and resubmit as `pending`.

The tooling **never** marks a product importable unless its status is `approved`, it has no errors, and
all its images have confirmed usage rights.

## 8. Redirects

1. Check `reports/migration/proposed-redirects.json`.
2. Copy the approved entries into `content-import/redirects.json` (array of
   `{ "source", "destination", "permanent" }`). `next.config.ts` reads that file directly.
3. Re-run the dry run – sources that collide with new routes or conflict with each other are errors.

## 9. Normalised output (optional)

When the dry run has no errors:

```sh
npx tsx scripts/migration/validate.ts --input content-import/inbox --write
```

This writes normalised JSON to `content-import/normalized/` (products with resolved images, alt text,
computed paths and an `importable` flag). It is **still not imported anywhere**.

## 10. Sanity import

Importing into Sanity is done by `scripts/sanity/import.ts`. See **§12 Sanity import (V2)**.

## 11. Aroma Iceland: regenerating the inbox from the old site

The Phase 2 migration is reproducible offline:

```sh
npx tsx scripts/migration/aroma/build-inbox.ts
npm run migrate:validate
```

`build-inbox.ts` reads the downloaded originals in `content-import/raw/` (git-ignored) and the catalog
review in `scripts/migration/aroma/catalog-review.ts`. It recreates `content-import/inbox/`, refreshes
the committed registers in `content-import/inventory/`, and writes the active
`content-import/redirects.json` (only redirects whose destination exists). Products of review tiers R and
U are never written to the inbox. Approved products go into `src/data/catalog/approved.ts` (local
launch) or, later, into Sanity as drafts.

## 12. Sanity import (V2)

The migrated content becomes the website's permanent content in Sanity. It is
imported once into the existing `production` dataset of project `iwtlvc0i`.
There is no separate test dataset; automated tests use local fixtures only.

### What is imported

`scripts/sanity/build-seed.ts` turns the reviewed local content
(`src/data/catalog/approved.ts`, `src/data/site/content.ts`) into documents
shaped exactly like the Studio schema. The current seed holds **58 documents
and 75 images**:

- **Products:** all approved-for-import products, each `approvalStatus: "pending"`, with **no**
  approval record and a review note. None is visible on the website until an administrator approves it
  in the Studio.
- **Content:**
  - categories
  - homepage (hero and sections)
  - navigation
  - footer
  - site settings
  - general pages
  - FAQ
  - announcements
- **Legal pages** (terms, privacy, cookies): `status: "draft"`, so the website shows them with a draft
  notice until approved.
- **Contact information:** `verified: false`, so nothing shows until the owner switches on
  "Staðfest af eiganda".
- **Not imported:**
  - demonstration records
  - the "new website under construction" announcement
  - the "website in development" footer note
  - development-only FAQ answers
  - products of review tiers R and U (they never reach the inbox, §11)

To review the seed without any network access:

```sh
npx tsx scripts/sanity/build-seed.ts
# → content-import/normalized/sanity-seed.ndjson (git-ignored)
```

### Safety rules (enforced by the script, not only documented)

| Rule | How |
| --- | --- |
| Dry run unless `--write` | Without `--write` it only prints the plan |
| Dataset must be **private** | Reads the dataset's `aclMode` through the API and refuses to write unless it is `private` |
| No approvals | `assertSafeSeed()` aborts if any document carries an approval, a product is not `pending`, a legal page is not a draft, an id is a draft/version id, or an id contains `demo` |
| Owner edits are never overwritten | Default mode creates only documents that do not exist yet. `--replace` overwrites the seed documents and is meant for a fresh dataset only |
| Token never printed | Read from the environment, and never logged |
| TLS stays on | `--use-system-ca` trusts the OS certificate store. **Never** set `NODE_TLS_REJECT_UNAUTHORIZED=0` |

Use only `scripts/sanity/import.ts` against `production`. The NDJSON file can also be loaded with
`npx sanity dataset import … --missing`, but that path does **not** check that the dataset is private.

### Steps (developer, with the owner's approval)

1. **Owner:** make the `production` dataset **Private** (`SANITY_GUIDE.md` §2; `BLOCKERS.md` V1).
2. **Owner:** create a Viewer token and an Editor token in sanity.io/manage → API → Tokens. Put them in
   `.env.local` as `SANITY_API_READ_TOKEN` and `SANITY_API_WRITE_TOKEN` (`BLOCKERS.md` V2). Never
   commit them.
3. Dry run:

   ```sh
   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import.ts
   ```

   Check the printed target (`iwtlvc0i/production`), document counts per type and image count.
4. Import:

   ```sh
   node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/import.ts --write
   ```

   - Images are uploaded first. Sanity de-duplicates identical files.
   - Documents are then written in transactions of 40.
   - The summary is written to `reports/sanity-import-log.json`, with counts only and no secrets.
     It always records `approvalsWritten: 0`.
5. Open `/studio` and check:
   - **Yfirlit** shows the products under *Bíða yfirferðar*.
   - **Efni → Forsíða** has the hero and sections.
   - **Myndasafn** lists the images.
6. **Owner (administrator):**
   - Review the products and approve them from the **production** `/studio`
     (bulk approval: `CMS_OWNER_MANUAL.md` §6).
   - Rotate `APPROVAL_SIGNING_SECRET` **before** approving (`HANDOVER.md`).
7. Switch the site to Sanity: set `CONTENT_SOURCE=sanity` in Vercel (Production) and redeploy.
   - After the switch the website reads content only from Sanity.
   - See `DECISIONS.md` for what happens to the local copies in `src/data/`.
8. Run the smoke test (`DEPLOYMENT_VERCEL.md` §6) and export a first backup
   (`BACKUP_AND_RECOVERY.md` §2).

Re-running the import later is safe. Without `--replace` it skips every document that already exists,
so the owner's edits are kept.
