# AromaIceland – Phase 1 MASTER PLAN (autonomous, non-stop run)

> **How to use:** open Claude Code in `C:\GitHub\AromaIceland` on a network that can reach
> `https://www.aromaiceland.com` (NOT the Isavia corporate network), and paste:
>
> `Read PHASE1_MASTER_PLAN.md and execute it end to end without stopping to ask questions. Follow the stop conditions exactly.`

---

## 0. Context

- Website: https://www.aromaiceland.com/ (English/default) and https://www.aromaiceland.com/is (Icelandic). It is a Wix site (JS-rendered).
- Repo: https://github.com/savargeir-byte/AromaIceland (private). Local clone: `C:\GitHub\AromaIceland`, remote `origin` already set, branch `feat/content-migration` already created (verify, do not recreate).
- The site owner has explicitly authorized reuse of public website content and assets.
- Goal of Phase 1: a complete **local** content migration + `reports/MIGRATION_REPORT.md`, for a future Next.js + Sanity redesign. **Do not build the new site.**
- Stack for tooling: Node.js + TypeScript + Playwright. Free/open-source only.

## 1. HARD RESTRICTIONS (never violate)

- No Supabase, payment gateway, paid services.
- No Sanity / Vercel / Cloudflare project creation. No deployment. No DNS changes.
- No changes to the live Wix site (read-only GET requests only; never submit forms, never log in, never add to cart).
- **Do not bypass access restrictions** (logins, paywalls, bot blocks, corporate/web filters, captchas, VPN/proxy tricks).
- Respect `robots.txt`. Rate limit: max 1 request/second, concurrency ≤ 2, identify with a generic User-Agent `AromaIceland-content-migration/1.0` (**no personal names or email addresses in UA, headers, URLs or payloads**).
- Do not collect private customer data, payment data, admin data (skip `/cart`, `/checkout`, `/account`, `/my-*`, member areas, `_api`, `/_partials`).
- Do not touch any other project directory or any other GitHub repo.
- **No `git push`.** Commit locally only. Do not print/commit the user's git email or name beyond what git already uses.
- Do not use `--no-verify`, `--force`, or amend existing commits.

## 2. Stop conditions (the ONLY reasons to stop and ask)

Stop immediately, write what happened to `reports/BLOCKED.md`, and tell the user, if:

1. **Preflight fails:** response to `robots.txt`/home page contains "Web Page Blocked", "Vefsíða lokuð", `isavia`, a captcha, or any non-Wix block/filter page. (This is what happened on the Isavia network. Do not work around it – just stop.)
2. `robots.txt` disallows a path you need → skip that path and list it in the report (do not stop for this alone).
3. Sustained 403/429 (>10 consecutive) → back off 60 s, retry once, then stop and report.
4. Content appears to require login → skip it and list it as restricted (do not stop).

Everything else: make the sensible default decision, note it in the report, and keep going. Do not ask questions mid-run.

## 3. Phase A – Setup (10 min)

1. `git status`, `git remote -v` (must be `savargeir-byte/AromaIceland`), `git branch --show-current` (must be `feat/content-migration`; if not, `git checkout feat/content-migration`).
2. Create structure exactly:
   ```text
   source/{pages,content,images,branding,seo}/
   scripts/
   reports/
   README.md
   .gitignore
   ```
3. `npm init -y`; install dev deps: `typescript tsx @types/node playwright sharp fast-xml-parser cheerio p-limit` (all free). `npx playwright install chromium`. Add `tsconfig.json` (strict, ES2022, module NodeNext).
4. `.gitignore`: `node_modules/`, `tmp/`, `.state/`, `*.log`, `source/images/_raw/`, `.env*`, OS junk. Large-asset policy in Phase F.
5. All files UTF-8 (no BOM), JSON written with `JSON.stringify(x, null, 2)` and `ensure_ascii`-style NOT used (keep real Icelandic characters á é í ó ú ý þ æ ö ð).
6. Commit: `chore: project scaffold`.

## 4. Phase B – Preflight & discovery (`scripts/01-discover.ts`)

1. **Preflight:** fetch `/robots.txt`, `/` and `/is` with Playwright. Apply stop condition #1. Save `source/seo/robots.txt` verbatim.
2. Parse robots.txt `Sitemap:` lines; also try `/sitemap.xml`. Wix usually serves a sitemap **index** with children such as `pages-sitemap.xml`, `store-products-sitemap.xml`, `store-categories-sitemap.xml`, `blog-posts-sitemap.xml`, `dynamic-pages-sitemap.xml`. Fetch all children recursively; save raw copies to `source/seo/sitemaps/`.
3. Build the URL frontier from: sitemaps + nav/footer links + in-page internal `<a href>` links (rendered DOM, after JS). Normalize (strip tracking params, fragments, trailing slashes; lowercase host). Same-origin only (`www.aromaiceland.com`; note `aromaiceland.com` → www redirects).
4. Detect language per URL: `/is` prefix or `<html lang>`, plus `<link rel="alternate" hreflang>`. Build language pairs (IS ↔ EN) from hreflang first, else from nav language switcher.
5. Output `source/seo/url-inventory.json`: `[{url, canonicalUrl, lang, source: sitemap|nav|crawl, status, redirectedTo, contentType, depth}]`.
6. Mark excluded URLs (robots-disallowed, cart/checkout/account/api) with `reason`.

## 5. Phase C – Page crawl (`scripts/02-crawl.ts`)

For each non-excluded URL, resumable (state in `.state/crawl.json`, safe to Ctrl-C and re-run), rate-limited:

1. Load with Playwright, `waitUntil: 'networkidle'`, then scroll to bottom to trigger lazy loading, wait for images. Timeout 45 s, 2 retries with backoff.
2. Dismiss cookie banner **only to read content** (do not accept tracking by clicking through elsewhere; if impossible, ignore it).
3. Extract into `source/pages/<lang>/<slug>.json` (slug `index` for home):
   - `sourceUrl`, `finalUrl`, `canonicalUrl`, `lang`, `alternates[]` (hreflang), `fetchedAt`, `httpStatus`
   - `title`, `metaDescription`, OG tags (`og:title/description/image`), robots meta, JSON-LD blocks (raw)
   - `headings[]` (`{level, text}` in document order)
   - `blocks[]` – ordered content: paragraphs, lists, links (`text`, `href`, internal/external), buttons, images (`src` original URL, `alt`, `width`, `height`)
   - `plainText` (clean, de-duplicated; Wix repeats hidden mobile/desktop copies – dedupe)
   - `contentHash` (sha256 of normalized plainText)
   - `pageType` guess: home | about | product | category | blog | contact | legal | other
4. Save a full-page screenshot (desktop 1440 px) to `tmp/screenshots/` (**gitignored**) for visual reference only.
5. Record failures to `.state/failures.json` with URL, error, attempt count.

## 6. Phase D – Site-wide content (`scripts/03-extract-global.ts`)

From the crawled DOM, write to `source/content/`:
- `navigation.{is,en}.json` – header menu tree (labels + hrefs), footer menu, language switcher, social links.
- `contact.json` – company name, address, phone, email, opening hours, social profiles, map links (only what is publicly shown on the site; **business** contact details only).
- `terms.{is,en}.json` – general terms & conditions (full text, headings, source URL).
- `privacy.{is,en}.json` – privacy policy (full text, source URL).
- `site.json` – site name, tagline, default language, languages, URL structure rules (e.g. `/is` prefix), list of all page slugs per language with their counterpart.
- `redirects.json` – every observed redirect `from → to` (for later 301 map).

## 7. Phase E – Images & branding (`scripts/04-images.ts`)

1. Collect every image URL from pages (`img`, `srcset`, CSS `background-image`, `og:image`, favicon, `<link rel=icon>`, logo in header/footer, SVGs).
2. **Wix highest resolution:** URLs look like `https://static.wixstatic.com/media/<id>~mv2.<ext>/v1/fill/w_..,h_..,.../name.<ext>`. The original is the part up to and including `<id>~mv2.<ext>` (strip everything from `/v1/` onward). Fetch that; if it fails, fall back to the largest `srcset` candidate. Record both `originalUrl` and `requestedUrl`.
3. Download with rate limit, to `source/images/_raw/` (gitignored staging), named `<sha256-first-16>.<ext>`.
4. **Verify:** non-zero size, valid magic bytes, `sharp(file).metadata()` succeeds, record width/height/format/bytes. Invalid/empty → `failed`, not kept.
5. **Dedupe by sha256 of file bytes**; keep one file, map all source URLs to it.
6. Logos / brand assets (header logo, footer logo, favicon, OG default image, SVGs) → copy to `source/branding/` with readable names (`logo.svg`, `favicon.ico`, ...).
7. Write `source/images/manifest.json`: `[{hash, file, width, height, bytes, format, alt[], usedOnPages[], sourceUrls[], originalUrl, category: branding|general|product}]`.
8. Product photos: download but tag `category: "product"` and list in the legal-review section (see Phase G).

## 8. Phase F – Integrity checks & Git hygiene (`scripts/05-validate.ts`)

1. **Broken links:** for every internal link found, check against inventory/HEAD (GET fallback, rate-limited). External links: HEAD only, 1 req/s, 8 s timeout, list non-2xx/3xx.
2. **Duplicates:** group pages by `contentHash`; group pages by identical `canonicalUrl`; list IS/EN pages lacking a counterpart.
3. **Missing content:** pages with empty title, empty meta description, no H1, no canonical, images without alt, missing language counterpart.
4. Re-validate all JSON parses, are UTF-8, and contain no mojibake (`Ã°`, `Ã¾`, `Ã¶`, `Ã¡`, `�`). Fix at source if found.
5. **Large-asset policy:** compute total size of `source/`. If every image < 5 MB and total < 150 MB → commit images normally (move from `_raw` to `source/images/files/`). Otherwise commit only `manifest.json`, thumbnails/branding, and keep originals out of Git (`.gitignore`), with a `scripts/04-images.ts` re-download path. Document the choice in README and report.
6. Commit in logical chunks (local only), e.g.:
   - `feat(scripts): discovery and crawl scripts`
   - `feat(content): pages and seo data (is/en)`
   - `feat(content): global content (nav, contact, legal)`
   - `feat(assets): images, branding, manifest`
   - `docs: migration report and readme`
   End every commit message with:
   `Co-Authored-By: Claude Sonnet 5.5 <noreply@anthropic.com>`

## 9. Phase G – Legal-review flagging (`scripts/06-classify-legal.ts`)

Do **not** migrate-and-forget regulated product content. Identify and list separately in `reports/LEGAL_REVIEW.md` (and a section in the report), with URL, language, excerpt (≤ 300 chars) and reason:
- Product pages / store listings (prices, SKUs, product descriptions, product photos).
- Health, therapeutic, medical or "treats / cures / heals / relieves / sleep / anxiety / pain / immune" claims (EN + IS: *læknar, lækning, meðhöndlar, bætir heilsu, kvíði, verkir, svefn, ónæmiskerfi*).
- Ingredient/INCI lists, allergen, safety, dosage/usage warnings, essential-oil ingestion/pregnancy/children statements.
- Cosmetic / food / medicinal-product regulatory wording, certifications, "organic/vegan/cruelty-free" claims.
- Third-party brand names/trademarks, customer reviews/testimonials (may contain personal data).
Mark these pages `"legalReview": true` in their page JSON. They stay in `source/` as raw reference but the report must say **"not cleared for migration until legal review."**

## 10. Phase H – Report (`scripts/07-report.ts` → `reports/MIGRATION_REPORT.md`)

Generate from data (no invented numbers). Sections:
1. Summary: run date, tool versions, network note (that the run was done on an unrestricted network).
2. Total discovered URLs (by source; excluded with reasons).
3. Successfully processed pages (total).
4. Icelandic vs English page counts; unpaired pages.
5. Downloaded images: count (unique/total refs), duplicates removed, failed.
6. Total storage size (`source/` total, images, JSON) in MB.
7. Missing content (from Phase F).
8. Failed requests (table: URL, error, attempts).
9. Duplicate content.
10. Broken links (internal / external).
11. Content requiring legal review (link to `LEGAL_REVIEW.md`).
12. Robots.txt findings and skipped/restricted URLs.
13. Recommendations for Phase 2 (Next.js + TypeScript + Sanity + Vercel/Cloudflare; IS/EN routing with `/is` & `/en`; schema proposal for Sanity documents: `page`, `product`, `legalPage`, `navigation`, `siteSettings`; 301 redirect map from `redirects.json`; SEO carry-over; image pipeline; accessibility fixes for missing alt text; items blocked by legal review).

Also write `README.md`: purpose, folder layout, how to re-run each script (`npx tsx scripts/01-discover.ts`, ...), a `npm run migrate` script that runs 01→07 in order, resume instructions, and the restrictions list.

## 11. Final step

1. Run `git status` (must be clean), `git log --oneline`, confirm **nothing pushed** (`git status -sb` shows no push).
2. **STOP. Do not push.** Present to the user: the key numbers from the report, a list of failures/blocked items, the legal-review summary, size/Git decisions, and the exact command to push when they approve:
   `git push -u origin feat/content-migration`
3. Do not start Phase 2.

## 12. Execution notes

- Prefer one `npm run migrate` pipeline, but run phases individually while developing and fix bugs before moving on; test scripts on 3 pages first (home, one IS page, one product) before the full crawl.
- Keep all temp output in `tmp/` or `.state/` (gitignored).
- Make scripts idempotent and resumable; log to `tmp/logs/`.
- If a Wix-specific selector is flaky, fall back to generic semantic extraction (`main`, `h1–h6`, `p`, `li`, `a`, `img`) rather than failing the page.
- Never wait for user input. Decide, record the decision in the report under "Decisions made autonomously", continue.
