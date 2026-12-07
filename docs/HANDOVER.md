# Owner handover – Aroma Iceland website

This is a **one-time project**. The owner receives:

- the source code
- the documentation
- a CMS configuration ready to connect to their own accounts

There is no hosting contract and no monthly fee to the developer. The owner
holds and pays for the accounts: GitHub, Vercel, Sanity and the domain.

## 1. What is delivered

| Item | Where |
| --- | --- |
| Website: Next.js 16, Icelandic + English, catalog, product pages, demo shopping bag | `src/` |
| Content management (Sanity Studio, embedded at `/studio`) | `sanity.config.ts`, `src/sanity/` |
| Server-verified approval of products and legal pages | `src/lib/approval/`, `/api/approval` |
| Draft preview for editors | Presentation tool, `/api/draft-mode/*` |
| Content import / migration validation tools | `scripts/migration/`, `content-import/` |
| Automated tests: unit + browser | `tests/unit`, `tests/e2e` |
| Screenshots and local performance measurements | `reports/` |
| Documentation | `docs/` (this folder), `README.md`, `ARCHITECTURE.md`, `DECISIONS.md` |

**Not included, by agreement:**

- online payment
- live ordering
- customer accounts
- collection of customer data
- the Iceveflausnir CMS
- Supabase
- hosting by the developer

The "bag" (*innkaupapoki*) is a demonstration only. It is stored in the
visitor's own browser and clearly labelled as such.

## 2. Documents for the owner

1. `docs/CMS_OWNER_MANUAL.md`: everyday editing, publishing, approval and preview.
2. `docs/OWNER_CONTENT_CHECKLIST.md`: everything the owner must supply before launch.
3. `docs/MAINTENANCE.md`: backups, rollback, routine tasks, running costs.

## 3. Documents for the developer doing the launch

1. `README.md`: install, run, test.
2. `docs/ENVIRONMENT_VARIABLES.md`
3. `docs/SANITY_GUIDE.md`: project setup, private dataset, tokens, webhook, approvals.
4. `docs/DEPLOYMENT_VERCEL.md`: import, environments, domain, rollback, cost controls.
5. `docs/CONTENT_IMPORT_GUIDE.md`: moving content from the Wix site.
6. `docs/DOMAIN_MIGRATION.md`: DNS, redirects, SEO checklist.
7. `BLOCKERS.md`: what could not be done or tested offline.

## 4. Launch checklist (in order)

**Accounts (owner)**

- [ ] GitHub account; repository transferred, or the owner added as admin.
- [ ] Vercel account (Pro plan likely required for commercial use – verify).
- [ ] Sanity project with a **private** `production` dataset.
- [ ] Domain registrar and DNS logins confirmed; 2FA on every account.

**Content (owner, see `OWNER_CONTENT_CHECKLIST.md`)**

- [ ] Logo (SVG) and brand fonts, if any, with licence.
- [ ] Product data: names, descriptions in IS (and EN), prices, categories,
      stock status.
- [ ] Product photos the owner has the rights to.
- [ ] Verified contact details: email, phone, address, opening hours, company
      ID (kennitala), VAT number.
- [ ] Delivery and payment information.
- [ ] Terms, privacy and cookie texts reviewed by a qualified person, then
      **approved** in the Studio.
- [ ] Remove or replace every demonstration product.

**Configuration (developer, with the owner)**

- [ ] Sanity CORS origins, tokens (Viewer + Editor), webhook.
- [ ] Vercel environment variables for Production and Preview, with separate
      secrets.
- [ ] `CONTENT_SOURCE=sanity`, `NEXT_PUBLIC_SITE_ENV=production` on Production.
- [ ] Content imported and validated (`npm run migrate:validate`); redirects
      reviewed.
- [ ] Studio approval tested with an administrator, and refused for an editor.
- [ ] Draft preview tested from the Presentation tool.
- [ ] Production deploy; smoke test (`DEPLOYMENT_VERCEL.md` §6); Lighthouse run.
- [ ] Domain switched (`DOMAIN_MIGRATION.md`); Search Console set up.

**After handover**

- [ ] Owner rotates every token created during setup.
- [ ] Developer access removed, or reduced to what was agreed.
- [ ] First Sanity backup exported and stored by the owner.

## 5. Demo mode

Without any configuration the site runs on built-in **neutral demonstration
content**:

- 14 sample products
- placeholder texts
- generated artwork instead of photos
- a visible "demonstration" banner on every page
- no contact details, because none are verified
- never indexed by search engines, even on a production deployment

This is what the screenshots in `reports/screenshots/` show. None of it is real
business information.
