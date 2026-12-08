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
| Content management: Icelandic Sanity Studio at `/studio` (overview, catalog, media library, translations, SEO, preview, help) | `sanity.config.ts`, `src/sanity/` |
| Server-verified approval of products and legal pages | `src/lib/approval/`, `/api/approval` |
| Draft preview for editors | Presentation tool, `/api/draft-mode/*` |
| Content migration validation and the Sanity import | `scripts/migration/`, `scripts/sanity/`, `content-import/` |
| Automated tests: unit + browser | `tests/unit`, `tests/e2e` |
| Design direction MIDNIGHT STEEL (`DECISIONS.md` D51); homepage tiles with image, mobile image, foreground, overlay, text placement, aspect and show/hide (D53) | `src/app/globals.css`, `src/components/`, `src/sanity/schemaTypes/` |
| Original generated tile and hero artwork, replaceable in the Studio (D52) | `docs/IMAGE_INVENTORY.md` |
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

1. `docs/OWNER_QUICK_START_IS.md`: short, numbered steps in Icelandic, with screenshots. Start here.
2. `docs/CMS_OWNER_MANUAL.md`: the full editing manual (English): products, approval, images,
   homepage, preview, fixing mistakes.
3. `docs/OWNER_CONTENT_CHECKLIST.md`: everything the owner must supply before launch.
4. `docs/BACKUP_AND_RECOVERY.md`: monthly content export, restore, rollback, lost secrets.
5. `docs/MAINTENANCE.md`: routine tasks, updates, running costs.

## 3. Documents for the developer doing the launch

1. `README.md`: install, run, test.
2. `docs/ENVIRONMENT_VARIABLES.md`
3. `docs/SANITY_GUIDE.md`: project setup, the public-dataset decision (D47), tokens, webhook, approvals.
4. `docs/DEPLOYMENT_VERCEL.md`: import, environments, domain, rollback, cost controls.
5. `docs/CONTENT_IMPORT_GUIDE.md`: moving content from the Wix site.
6. `docs/DOMAIN_MIGRATION.md`: DNS, redirects, SEO checklist.
7. `BLOCKERS.md`: what could not be done or tested offline.

## 4. Launch checklist (in order)

**Accounts (owner)**

- [ ] GitHub account; repository transferred, or the owner added as admin.
- [ ] Vercel **Pro** team owned by the owner (decided; Hobby does not allow commercial use).
- [ ] Sanity project `iwtlvc0i` on **Sanity Free**, with the existing **public** `production`
      dataset (owner decision 2026-12-08, `DECISIONS.md` D47). No paid plan, no private or second
      dataset.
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

- [ ] Sanity CORS origins (exact origins only, `SANITY_GUIDE.md` §4), tokens (Viewer for preview,
      Editor for approvals), webhook (`SANITY_GUIDE.md` §6).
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
- [ ] First Sanity backup exported and stored by the owner (`BACKUP_AND_RECOVERY.md` §2).

## 5. V2/V3 handover checklist (in this order)

These steps finish the V2/V3 work: the MIDNIGHT STEEL design, the Icelandic Sanity admin and Sanity as
the content source. Every step that touches accounts, billing, DNS or the live site needs the owner's
explicit approval.

**Before any real approval**

- [ ] **Rotate `APPROVAL_SIGNING_SECRET` in Vercel Production before the first approval.**
  - The value used during development has been on development machines.
  - Generate a new one (`openssl rand -hex 32`), set it as a *Sensitive* Production variable, and
    redeploy.
  - Rotating later revokes every approval at once.
- [ ] Preview deployments use a **different** signing secret (by design). Approve only from the
      production `/studio` (`SANITY_GUIDE.md` §7b).
- [ ] Owner's Sanity role is **Administrator**; everyone else **Editor**.

**Sanity**

- [x] Dataset decision: `production` stays **public** on Sanity Free (D47; resolves `BLOCKERS.md`
      V1). Only public-approved content is imported. Published documents are readable through the API;
      drafts stay private. Approval only controls what the website shows.
- [x] Viewer token in Vercel: valid (verified 2026-12-08, `BLOCKERS.md` V2). Needed for draft preview only;
      the public site reads without a token (D48).
- [ ] Copy the same Viewer token into `.env.local` (the local copy is an old, revoked token).
- [ ] CORS: `http://localhost:3417`, `https://aroma-iceland.vercel.app` and later the final domain,
      with **Allow credentials**. Exact origins, no wildcards (`BLOCKERS.md` V7).
- [ ] Content imported with `scripts/sanity/import.ts` (`CONTENT_IMPORT_GUIDE.md` §12). A backup
      `.ndjson` is written to `reports/backups/` first; the log shows `approvalsWritten: 0` and no
      missing ids.
- [ ] Owner reviewed and approved the products (bulk approval), legal pages reviewed by a qualified
      person and approved, contact info marked "Staðfest af eiganda".
- [ ] `CONTENT_SOURCE=sanity` on Production. The site reads only from Sanity, with no demonstration
      content. A Sanity failure fails the build; there is no fallback on deployments (D49).
- [ ] Publish webhook `Vercel revalidate` created exactly as in `SANITY_GUIDE.md` §6 (`BLOCKERS.md`
      V6) and tested: publish a change, reload, check the Attempts log for `200`. Switch its URL to the
      real domain at launch.
- [ ] Presentation preview and click-to-edit tested from the production `/studio`.

**Vercel Pro (`DEPLOYMENT_VERCEL.md` §10)**

- [ ] Pro plan, Spend Management budget with e-mail alerts.
- [ ] Deployment Protection (Vercel Authentication) on Preview deployments.
- [ ] Production branch `main`, Node 24.x, deployment retention set.
- [ ] Secrets marked *Sensitive*, separate Preview and Production values.
- [ ] Paid add-ons off unless the owner decides otherwise.
- [ ] Project transferred to the owner's team, if the developer created it.

**Backup and recovery (`BACKUP_AND_RECOVERY.md`)**

- [ ] First `npx sanity dataset export production backup.tar.gz` taken and stored outside Sanity.
      Sanity Free has no automatic backups beyond document history.
- [ ] Owner knows the monthly 10-minute routine (§6) and the rollback steps (§4).

**Owner training**

- [ ] Owner walked through `OWNER_QUICK_START_IS.md` in the Studio: new product, approval, image
      upload, homepage change (replace a tile image, hide a tile, reorder tiles), preview, undo.
- [ ] Owner knows the English Studio buttons (glossary at the top of the quick start) and that
      Sanity's promotional pop-ups can be closed with **Got it**.

**Go-live (owner approval required)**

- [ ] Merge to `main` and production deploy, approved by the owner.
- [ ] Smoke test (`DEPLOYMENT_VERCEL.md` §6).
- [ ] Domain switch (`DOMAIN_MIGRATION.md`), approved by the owner.

## 6. Before the Sanity switch: local content

Until `CONTENT_SOURCE=sanity` is set, the site renders content from the repository:

- the migrated, reviewed catalog in `src/data/catalog/approved.ts`
- site texts in `src/data/site/content.ts`

If the approved catalog is empty, the site falls back to a **neutral demonstration catalog**. In that
case a visible "demonstration" banner appears on every page, and search engines are always told not to
index the site.

Production with Sanity is the only indexable configuration. After the switch, Sanity is the single
source of content (`CONTENT_IMPORT_GUIDE.md` §12). Only local `next dev` still falls back to the
repository content (with a console warning) when Sanity fails; deployments do not (D49). Screenshots of each state are in `reports/screenshots/`.
