# content-import

Owner-supplied content for the new website goes through this folder. Nothing here is
fetched from the old Wix site and nothing is imported automatically: the tooling only
**validates** files and produces a report. Full walkthrough: [`docs/CONTENT_IMPORT_GUIDE.md`](../docs/CONTENT_IMPORT_GUIDE.md).

```text
content-import/
├── README.md                 this file
├── redirects.json            LIVE redirect list read by next.config.ts (starts as [])
├── templates/                demo templates – copy, never edit in place
│   ├── products.template.json / .csv
│   ├── categories.template.json / .csv
│   ├── pages.template.json   (About, Terms, … as localized blocks)
│   ├── faq.template.csv
│   ├── image-map.template.csv
│   ├── translation-map.template.csv
│   ├── slug-map.template.csv
│   ├── seo-map.template.csv
│   ├── redirects.template.json
│   └── images/               demo images used by the templates
├── inbox/                    drop the owner's files here (git-ignored except .gitkeep)
│   └── images/               all image files referenced by the data
└── normalized/               written only by `--write` when there are no errors
```

## Files the validator recognises

Files are recognised by **file name prefix** (case-insensitive), so `products.csv`,
`products-candles.csv` and `products.template.json` are all products. Several files of the
same kind are merged (and duplicates across them are reported).

| Prefix | Formats | Purpose |
| --- | --- | --- |
| `products` | JSON, CSV | Products, prices (whole ISK), availability, categories, images, SEO, `legal_review_status`, old Wix URLs |
| `categories` | JSON, CSV | Categories |
| `pages` | JSON only | About, contact, FAQ intro, delivery, payment, terms, privacy, cookies |
| `faq` | JSON, CSV | Questions and answers |
| `image-map` | JSON, CSV | One row per image: alt text IS/EN, usage, source, usage rights |
| `translation-map` | JSON, CSV | UI strings / glossary `key,is,en,status` |
| `slug-map` | JSON, CSV | Old Wix URL → entity; the new localized path is computed |
| `seo-map` | JSON, CSV | SEO title/description overrides per entity |
| `redirects` | JSON | Extra hand-written redirects in the `redirects.json` shape |

## Format rules

- **Encoding:** UTF-8 (Excel: *Save As → CSV UTF-8 (comma delimited)*). A BOM is fine. Files in
  Windows-1252/Latin-1 or UTF-16, or text with garbled characters such as `Ã°`, `Ã¾`, `Ã¶`, `Ã¡` or `�`,
  are rejected.
- **CSV:** comma separated, header row, fields in double quotes. Multi-value cells use `|`
  (`categories`, `images`). Long text: separate paragraphs with an empty line inside the quoted cell.
- **Slugs:** `^[a-z0-9]+(?:-[a-z0-9]+)*$` – lowercase ASCII, no Icelandic letters (`þ` → `th`, `ð` → `d`, `æ` → `ae`, `ö` → `o`).
- **Prices:** whole ISK integers, e.g. `4990` (not `4.990 kr`). `sale_price_isk` must be lower than `price_isk`.
- **Availability:** `in_stock`, `low_stock`, `out_of_stock`, `preorder`.
- **Languages:** Icelandic (`_is`) is required; English (`_en`) may be missing but is reported.
- **Images:** file names relative to `inbox/images/`. Every image must have an `image-map` row with
  Icelandic alt text and `rights_confirmed` = `yes`.
- **Legal review:** `legal_review_status` is `pending`, `approved` or `rejected`. A product is never marked
  importable unless it is `approved` by the owner and a legal reviewer.

## Commands

```sh
# Dry run (default) – writes only reports/migration/*
npx tsx scripts/migration/validate.ts --input content-import/inbox --dry-run --out reports/migration

# Try it against the demo templates
npx tsx scripts/migration/validate.ts --input content-import/templates --out tmp/migration-check

# After a clean dry run: also write normalised JSON to content-import/normalized/ (still NOT imported)
npx tsx scripts/migration/validate.ts --input content-import/inbox --write
```

Importing into Sanity is a separate, later step that requires the owner's Sanity project
credentials; it is not part of this tooling.

## redirects.json

`redirects.json` is imported by `next.config.ts` and must stay a JSON array of
`{ "source": "/old-wix-path", "destination": "/is/new-path", "permanent": true }`.
Copy reviewed entries from `reports/migration/proposed-redirects.json` into it by hand.
