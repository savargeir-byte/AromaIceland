# Domain migration from Wix and SEO launch checklist

Goal: move the shop's domain from the current Wix site to the new Vercel site
**without losing search rankings or breaking old links**. The Wix site is not
changed until launch day.

> **Prepared offline; not yet carried out.**
> - The current site (aromaiceland.com) could not be reached from the
>   development network, so the old URL inventory has **not** been collected.
> - `content-import/redirects.json` is still `[]`.
>
> See `BLOCKERS.md`.

## 1. Before launch (on a normal network)

1. **Collect the old URLs.** Use any of these:
   - Wix dashboard → SEO → Sitemap (`/sitemap.xml`)
   - Google Search Console → Pages
   - a crawl, following `docs/CONTENT_IMPORT_GUIDE.md`

   Save the list with the content export under `content-import/inbox/`.
   This folder is git-ignored.
2. **Map old → new.** Run `npm run migrate:dry-run`. It writes
   `reports/migration/proposed-redirects.json` (git-ignored). Review every entry,
   then copy the approved ones into `content-import/redirects.json`:
   ```json
   [{ "source": "/product-page/hekla-vase", "destination": "/is/vorur/keramikvasi-hekla", "permanent": true }]
   ```
   - `next.config.ts` validates this file at build time; a malformed entry
     fails the build.
   - Use `permanent: true` (308) for moved pages.
   - Map retired products to their category, or to `/is/vorur`. Never send
     them all to the homepage.
3. **Check URL ownership.**
   - Is the domain registered at ISNIC (`.is`) or elsewhere?
   - Who has the login?
   - Is DNS hosted at Wix, ISNIC or a third party?

   If Wix manages the DNS, the domain must first be pointed to an external
   DNS host or transferred.
4. **Email.** If the domain has email (MX records), copy the MX, SPF, DKIM and
   DMARC records to the new DNS host **before** switching nameservers.
   Otherwise email stops. This is the most common migration mistake.
5. **Lower the DNS TTL** for the apex and `www` records to 300 s, 24–48 h before
   launch.
6. Complete `docs/DEPLOYMENT_VERCEL.md` §§1–5 and the launch checklist in
   `docs/HANDOVER.md`.

## 2. Launch day

1. In Vercel, add the domains. The primary is `www.<domain>` or the apex; the
   other redirects to it.
2. At the DNS host, replace the Wix A/CNAME records with the ones Vercel shows.
   Keep the MX and TXT records.
3. Wait for Vercel to show the domain as **Valid** and for the certificate to
   be issued.
4. Set `NEXT_PUBLIC_SITE_URL=https://<primary domain>` and
   `NEXT_PUBLIC_SITE_ENV=production`, then **redeploy**.
5. Run the smoke test in `docs/DEPLOYMENT_VERCEL.md` §6, including the redirects.
6. Keep the Wix plan active for a short overlap, but **disconnect the domain in
   Wix** so Wix stops serving it. Cancel the Wix plan only after the new site has
   been stable for a few weeks. This decision belongs to the owner.

## 3. After launch – SEO checklist

- [ ] Google Search Console: verify the domain (DNS TXT), submit
      `https://<domain>/sitemap.xml`, and watch **Pages** and **404s** for 4–6 weeks.
- [ ] Bing Webmaster Tools: import from Search Console.
- [ ] Spot-check the old URLs → 308 → new URL → 200.
- [ ] `robots.txt` allows crawling and points to the sitemap.
- [ ] Each page has a unique `<title>` and meta description. These come from
      Sanity SEO fields, or fall back to the title and intro.
- [ ] `hreflang` alternates `is` / `en` / `x-default` → `is` are present in the
      sitemap and in `<head>`.
- [ ] Canonical URLs use the production domain.
- [ ] Open Graph images render. Each locale has a generated
      `/<locale>/opengraph-image`. Product images come from Sanity once real
      photos exist.
- [ ] Structured data: Organization and WebSite on the homepage;
      BreadcrumbList on product pages, plus Product, which is emitted **only for
      real (non-demo) products**, so check it after the content import.
      - Validate with the Rich Results Test.
      - `Offer` data is emitted **without** a purchasable checkout, because
        there is no live ordering.
- [ ] Draft legal pages are `noindex` until approved. Approve them before
      launch, or accept that they stay unindexed.
- [ ] Update the Google Business Profile website link, if one exists.
- [ ] Run Lighthouse (not available during offline development) on mobile for
      the homepage, a category page and a product page. Record the measured
      scores in `reports/`.

## 4. What is already implemented (verified locally)

- Localized paths: `/is/vorur`, `/en/products`, and so on.
- `localePrefix: always`.
- `/` → `/is` (307).
- `sitemap.xml` with alternates. It excludes drafts, search and the bag.
- `robots.txt` per environment. Preview, development **and any deployment
  serving demonstration content** send noindex everywhere. Only production +
  Sanity is indexable.
- Canonical URLs, hreflang, OG and Twitter tags on every page.
- JSON-LD on the home, product and FAQ pages.
- Unknown paths return a real 404 status.
- Build-time-validated redirect list.

These are tested in `tests/e2e/seo.spec.ts` and `tests/unit/seo.test.ts`.
