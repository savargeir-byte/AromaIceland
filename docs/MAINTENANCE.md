# Maintenance, backup, rollback and running costs

The owner runs the website. This page lists the recurring tasks, how to recover
from mistakes, and what the services cost. All costs are paid directly by the
owner to the providers; there is no developer fee.

## 1. Routine tasks

| When | Task | Who |
| --- | --- | --- |
| As needed | Edit products and pages in `/studio`, then approve changed products and legal pages (see `docs/CMS_OWNER_MANUAL.md`) | Owner |
| Monthly | Check Vercel **Usage** and Sanity **Usage** dashboards against plan limits | Owner |
| Monthly | Search Console: new 404s, indexing problems | Owner / developer |
| Quarterly | Export a Sanity backup (§2) and store it off-site | Owner |
| Quarterly | Dependency updates + security audit (§4) | Developer (paid per job) |
| Yearly | Renew the domain; review legal texts (terms, privacy, cookies) | Owner |
| When people leave | Remove their Sanity/Vercel access and rotate tokens | Owner |

## 2. Backups

**Content (Sanity):**

```bash
npx sanity login                       # owner's account
npx sanity dataset export production aroma-backup-YYYY-MM-DD.tar.gz
```

- The export contains every document **and** image asset. Store it outside
  Sanity, for example on an encrypted drive or in the owner's cloud storage.
- Never commit it: `*.tar.gz` is git-ignored.
- To restore into a fresh dataset:
  `npx sanity dataset import aroma-backup-….tar.gz <dataset> --replace`.
  Check the counts in the Studio first, then switch
  `NEXT_PUBLIC_SANITY_DATASET` if you restored into a new dataset.
- Sanity also keeps per-document revision **History**. The retention period
  depends on the plan (verify).

**Code:**

- The git repository on the owner's GitHub account is the backup. Keep at
  least one local clone.
- Tag each production release: `git tag v1.0.0 && git push --tags`.

**Secrets:**

- Secrets live only in Vercel and are not backed up anywhere else.
- If they are lost, generate new ones. For `APPROVAL_SIGNING_SECRET` this
  means re-approving content.

## 3. Rollback

- **Bad deploy:** Vercel → Deployments → last good one → **Instant Rollback**.
- **Bad content:** Studio → document → **History** → restore → publish →
  re-approve if needed.
- **Accidentally deleted document:** restore from History, or from the latest
  export (§2).
- **Leaked token or secret:** revoke it in Sanity (API → Tokens) or regenerate
  it, update Vercel, then redeploy. A leaked `APPROVAL_SIGNING_SECRET` must be
  rotated, and all content re-approved.

## 4. Updates and security

```bash
npm ci
npm outdated
npm audit --audit-level=high      # = npm run audit:deps (needs network)
npm run audit:secrets             # offline scan for committed credentials
npm run check                     # typecheck + lint + unit tests + build
npm run build && npx next start -p 3418 &
PLAYWRIGHT_CHANNEL=msedge npx playwright test   # or install Playwright's Chromium
```

- Update Next.js, next-intl, Sanity and next-sanity together on a branch, read
  their upgrade notes, and run the full suite before merging.
- Next.js prints upgrade reminders during `next dev` and `next build`. Follow
  them on a branch.
- `NEXT_PUBLIC_SANITY_API_VERSION` is date-pinned. Bump it deliberately and
  re-test.
- Security headers live in `next.config.ts`. If you add a third-party script
  (analytics, chat), you must also add its origin to the CSP. Discuss it with
  the owner first, because of privacy and cookie implications.

## 5. Estimated running costs (paid by the owner)

> **Prices were NOT verified.**
> - The development machine was offline and the figures below come from general
>   knowledge, not from the providers' current price lists.
> - Check <https://vercel.com/pricing>, <https://www.sanity.io/pricing>,
>   <https://www.isnic.is> and the owner's current domain registrar before
>   quoting anything to the owner.
> - Currency conversion and VAT are not included.

| Item | Likely plan | What to check |
| --- | --- | --- |
| Vercel hosting | **Pro** (one seat). Hobby is for non-commercial use only | Monthly price per seat, included bandwidth / function / image-optimisation quotas, Spend Management |
| Sanity CMS | **Free** may be enough for one shop: few editors, hundreds of documents | Private datasets included? Number of users, API request quota, history retention. Upgrade only if limits are hit |
| Domain | `.is` at ISNIC, or the current registrar | Yearly renewal fee, auto-renew enabled, owner's contact details |
| Email on the domain | Unchanged (existing provider) | Not affected if MX records are preserved |
| Analytics | None by default | Plausible is a paid subscription if enabled later |
| Wix | Cancel after a stable launch | Owner's decision; check the notice period |

Usage drivers:

- The site is static (SSG) with a CDN.
- There are four small API routes, plus the Studio.
- Images come from the Sanity CDN.

Normal traffic for a small Icelandic shop should stay well inside the included
quotas. Confirm this after the first month in the **Usage** dashboards.

## 6. What the owner should keep in a safe place

- Logins for GitHub, Vercel, Sanity, the domain registrar and the DNS host,
  with 2FA enabled. Keep the recovery codes offline.
- A list of who has access to what.
- The latest Sanity export.
- These documents (`docs/`).
