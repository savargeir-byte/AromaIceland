# Owner content checklist

Everything Aroma Iceland (the owner) needs to supply before the new website can go live.
Please tick items off as they are delivered. Files go to the developer (or directly into
`content-import/inbox/` – see [`CONTENT_IMPORT_GUIDE.md`](CONTENT_IMPORT_GUIDE.md)).

All text in **Icelandic and English** unless stated otherwise. Spreadsheets as **CSV UTF-8**.
Only send images and text that Aroma Iceland has the right to use.

## Brand

- [ ] Logo – vector **SVG** (preferred), plus **PNG** with transparent background (at least 1000 px wide)
- [ ] Logo variants, if any (light/dark background, icon-only / favicon mark)
- [ ] Brand colours (hex codes), if defined
- [ ] Brand fonts (names + licence allowing web use), if any
- [ ] Brand / tone-of-voice guidelines, if any

## Verified company information

Shown in the footer, contact page and legal pages. Only verified values are published.

- [ ] Legal company name
- [ ] Kennitala (company registration number)
- [ ] VSK number (VAT registration number)
- [ ] Postal / visiting address
- [ ] Customer service email address
- [ ] Phone number
- [ ] Opening hours (shop and/or customer service), incl. holiday exceptions
- [ ] Social media links (Instagram, Facebook, TikTok, …)
- [ ] Confirmation that all of the above may be published

## Photography

- [ ] Hero photo(s) for the home page – **desktop**, landscape, **at least 2400 px wide**
- [ ] Hero photo(s) – **mobile**, portrait (e.g. 1080 × 1350 px or larger)
- [ ] One image per product category (at least 1600 px wide)
- [ ] Product photos – originals, at least 1200 px on the shortest side, several angles if available
- [ ] Usage rights confirmed for every photo (own photos, photographer licence, or supplier permission) – recorded in `image-map.csv` (`rights_confirmed`)
- [ ] Photographer credits required? (yes/no, and how they must be shown)

## Products and categories

- [ ] Product list (export from Wix *Store Products → Export to CSV*, then filled into `products.template.csv`)
- [ ] For every product: name, short description, full description, price in whole ISK, sale price (if any), availability, categories
- [ ] Ingredients / materials / size / care information where relevant
- [ ] Category list with names, descriptions and display order
- [ ] Alt text (image description) for every image, IS and EN (`image-map.csv`)

## Regulated products and legal review

- [ ] Confirmation of **which product categories are regulated** (e.g. products with health, safety, labelling or age-related requirements) and therefore need legal review
- [ ] Name of the legal reviewer
- [ ] Written approval of each regulated product text (`legal_review_status` = `approved`)
- [ ] Required warnings / labelling text per regulated product, if any

## Legal and policy texts (approved wording)

- [ ] Terms and conditions (skilmálar)
- [ ] Privacy policy (persónuverndarstefna)
- [ ] Cookie policy (vafrakökur) and the list of cookies/tools that will be used
- [ ] Delivery information (afhending): methods, prices, delivery times, pick-up options
- [ ] Returns and refunds policy
- [ ] Payment information (greiðslur): accepted payment methods
- [ ] Confirmation that each text has been approved by the owner and legal reviewer

## Pages

- [ ] About us text (um okkur) and any team/shop photos
- [ ] Contact page text
- [ ] FAQ – questions and answers, grouped (`faq.template.csv`)
- [ ] Announcements/banners for launch, if any

## SEO and redirects

- [ ] List of all old Wix URLs (sitemap export: `sitemap.xml` and its sub-sitemaps) for redirects
- [ ] Existing SEO titles and descriptions for important pages (from Wix SEO settings)
- [ ] Priority pages/products that must keep their search ranking

## Translations

- [ ] English version of all texts above (or confirmation that a translator will provide them)
- [ ] Who approves translations (owner / translator)
- [ ] Preferred terminology / glossary (`translation-map.template.csv`)

## Decisions and access

- [ ] Analytics: none / privacy-friendly analytics / Google Analytics (affects the cookie banner and policy)
- [ ] Who holds **domain registration and DNS access** for `aromaiceland.com` (name and contact)
- [ ] Wix subscription end date (to plan the switch-over without downtime)
- [ ] Who will own and administer the Sanity content studio (owner account; credentials stay with the owner)
- [ ] Contact person for content questions during the project
