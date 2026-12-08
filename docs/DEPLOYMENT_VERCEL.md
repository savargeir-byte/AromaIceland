# Deploying to Vercel (customer-owned account)

This is a one-time project. The website is handed over to the shop owner, who
**owns and pays for** the Vercel and Sanity accounts. The developer does not
host the site and there is no monthly fee to the developer. Follow these steps
with the owner, on the owner's accounts.

> **Hosting decision (2026-12-08): Vercel Pro.** Vercel's Hobby plan is for
> personal, non-commercial use, and a shop is commercial. The owner pays Vercel
> directly. There is no developer hosting and no developer fee.
>
> **Status:**
>
> - A preview deployment exists at <https://aroma-iceland.vercel.app>, on the
>   owner's Hobby team, deployed from `main` of
>   `sendowebmaster-creator/AromaIceland`. It runs with
>   `NEXT_PUBLIC_SITE_ENV=preview` and `CONTENT_SOURCE=local`, so it is noindex.
> - Upgrading the team to Pro, connecting the domain and switching to
>   `CONTENT_SOURCE=sanity` are **owner decisions**. They have not been done.
> - Sanity stays on the **Free** plan with the public `production` dataset
>   (owner decision 2026-12-08, `DECISIONS.md` D47). The publish webhook (§5)
>   and the CORS origin (§4) need a Sanity administrator and do not exist yet
>   (`BLOCKERS.md` V6, V7).

## 0. Before you start

- [ ] The owner has a GitHub (or GitLab/Bitbucket) account and the repository
      has been transferred to it, or the owner's account has been given access.
      Vercel deploys from the git provider.
- [ ] The owner has created a Vercel account with their own business email.
- [ ] The owner upgrades the team to **Vercel Pro**: Team → Settings →
      Billing, paid by the owner. Check the current price at
      <https://vercel.com/pricing>. It was not verified for this document.
      One seat is enough; the developer can be invited as a **Member** while
      needed, which may cost an extra seat, or work through GitHub only.
- [ ] Sanity project set up per `docs/SANITY_GUIDE.md` §2 (Sanity Free, public
      `production` dataset, public-approved content only), or you are deliberately
      launching with local demo content (not recommended: demo content is
      labelled as a demonstration on every page).

### Commit author must be the account owner

Vercel blocks a deployment when the commit author is not the owner (Hobby) or
a member (Pro) of the Vercel team, for private repositories. The check uses the
author **email**, which must be a verified email on the owner's GitHub account
connected to Vercel.

Commit on this repository with the owner's identity, set locally so other
repositories are not affected:

```bash
git config --local user.name  "<owner GitHub username>"
git config --local user.email "<owner's verified GitHub email>"
git log -1 --format='%an <%ae>'   # check before pushing
```

Who *pushes* does not matter to Vercel. A developer added as a collaborator
on the owner's repository can push commits that are authored by the owner's
identity.

## 1. Import the project

1. Vercel → **Add New… → Project** → import the repository.
2. Framework preset: **Next.js** (auto-detected). Leave build/output settings at
   their defaults:
   - Install: `npm ci` (lockfile committed)
   - Build: `npm run build` (`next build`)
   - Output: automatic
   - Node.js version: **24.x** (Project → Settings → General). `package.json`
     requires `>=20.9`; local development used Node 24.22.
3. Root directory: repository root. No `vercel.json` is needed: security headers,
   redirects and image settings live in `next.config.ts`.
4. Don't deploy until the environment variables below are set. The first deploy
   can be a preview.

## 2. Environment variables

Set these under Project → Settings → **Environment Variables**. The full
reference is in `docs/ENVIRONMENT_VARIABLES.md`.

| Variable | Production | Preview | Notes |
| --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | `https://<final domain>` | the preview URL or a fixed preview domain | canonical, sitemap, hreflang, OG |
| `NEXT_PUBLIC_SITE_ENV` | `production` | `preview` | anything except `production` ⇒ noindex headers + `robots.txt` disallow |
| `CONTENT_SOURCE` | `sanity` | `sanity` (or `local`) | |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | project id | same | |
| `NEXT_PUBLIC_SANITY_DATASET` | `production` | `production` | The only dataset (D47) |
| `NEXT_PUBLIC_SANITY_API_VERSION` | `2025-10-01` | same | |
| `SANITY_API_READ_TOKEN` | Viewer token | Viewer token | **Sensitive**. Draft preview only; published content is read without a token (D48). Current token invalid (V2): create a new one (`SANITY_GUIDE.md` §3) |
| `SANITY_API_WRITE_TOKEN` | Editor token | *(leave empty)* | **Sensitive**. Only the approval route uses it |
| `APPROVAL_SIGNING_SECRET` | 64 hex chars | a **different** value | **Sensitive**. Required in production |
| `SANITY_REVALIDATE_SECRET` | random | a **different** value | **Sensitive** |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | empty until approved | empty | |

Rules:

- Mark every token or secret as **Sensitive**, so it cannot be read back.
- Use different secrets for Preview and Production. Leave the write token out of
  Preview, so approvals can only be made on production.
- Generate secrets with `openssl rand -hex 32`, or in Node with
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`.
- A production build with `CONTENT_SOURCE=sanity` **stops with an error**
  (`productionContentProblems()`) if the project id, signing secret or webhook
  secret is missing. This is deliberate: it prevents an unprotected launch.
- With `CONTENT_SOURCE=sanity`, no deployment (preview or production) falls back
  to repository content (D49): a Sanity failure fails the build, and a failed
  background revalidation keeps serving the last good page.
- After changing a variable, **redeploy**. `NEXT_PUBLIC_*` values are compiled
  into the build.

## 3. Preview vs production

- Every branch push or pull request creates a **Preview** deployment. Because
  `NEXT_PUBLIC_SITE_ENV=preview`, previews send `X-Robots-Tag: noindex` and
  `robots.txt` disallows everything.
- Consider enabling **Deployment Protection** (Vercel Authentication) for
  previews, so only team members can open them.
- Only the production branch (`main`) deploys to the production domain. Merge
  `feat/website-v1` to `main` after review.
- The site has no forms, payments or customer accounts, so a preview cannot
  collect data.

## 4. Domain

Full steps, including Wix redirects, are in `docs/DOMAIN_MIGRATION.md`. In
short:

1. Project → Settings → **Domains** → add `www.<domain>` and `<domain>`.
   Choose one as primary and redirect the other to it.
2. At the DNS host, add the records Vercel shows: A/ALIAS for the apex and
   CNAME for `www`. **Don't change DNS until the launch checklist is complete.**
   The Wix site keeps serving until then.
3. HTTPS certificates are issued automatically once DNS resolves.
4. Set `NEXT_PUBLIC_SITE_URL` to the primary domain and redeploy.
5. Add the domain to Sanity's CORS origins, with **Allow credentials**, exact
   origin, no wildcard (`docs/SANITY_GUIDE.md` §4). `https://aroma-iceland.vercel.app`
   needs the same now, before the domain switch (`BLOCKERS.md` V7).

## 5. Sanity webhook → revalidation

Create the webhook exactly as in `docs/SANITY_GUIDE.md` §6 (`BLOCKERS.md` V6):
name `Vercel revalidate`, URL `https://aroma-iceland.vercel.app/api/revalidate`
(switch to `https://<domain>/api/revalidate` at launch), dataset `production`,
Create/Update/Delete, filter `!(_id in path("drafts.**"))`, projection
`{_type, _id}`, POST, API version `v2025-02-19`, Drafts off, secret = the
production `SANITY_REVALIDATE_SECRET`.

Revalidation is targeted per document type and ignores draft ids (D50). Until
the webhook exists, published changes appear only after the next deploy.

To test, publish a small change in the Studio, reload the page, and check the
webhook's **Attempts log** for a `200` response.

## 6. Smoke test after each production deploy

- [ ] `/` redirects to `/is`; `/en` works; the language switcher keeps the same page.
- [ ] Catalog, category, product, search and bag pages work on a phone.
- [ ] `https://<domain>/robots.txt` allows crawling and lists the sitemap. If it
      says `Disallow: /`, check `NEXT_PUBLIC_SITE_ENV=production`,
      `CONTENT_SOURCE=sanity` and the project id. Demo content is never
      indexable by design.
- [ ] `https://<domain>/sitemap.xml` lists the real domain, not localhost.
- [ ] Response headers include `Content-Security-Policy` and
      `Strict-Transport-Security`, with **no** `X-Robots-Tag`.
- [ ] `/studio` loads the Studio after login. The Approve action works for an
      administrator and is refused for an editor (see BLOCKERS: untested).
- [ ] Old Wix URLs redirect (spot-check five from `content-import/redirects.json`).
- [ ] Run the e2e suite against production. It is read-only:
      `E2E_BASE_URL=https://<domain> npx playwright test`. Expect content-specific
      assertions about demo products to fail once real content exists. Adapt
      them, or run only `seo`, `security`, `a11y` and `responsive`.

## 7. Rollback

- **Instant rollback:** Vercel → Deployments → pick the last good production
  deployment → **Instant Rollback** (or **Promote to Production**). This takes
  seconds and needs no rebuild.
- **Content rollback:** Sanity keeps document history. Open the document →
  **History** → restore a revision, then publish. Approval is hash-bound, so a
  restored product needs re-approval unless its content matches the approved
  version exactly.
- **Code rollback:** `git revert <commit>` on `main`, then push. Vercel redeploys.
- **Do not** set `CONTENT_SOURCE=local` on production to work around a Sanity
  problem: it shows repository content, not the owner's live content. Roll back
  instead (`docs/BACKUP_AND_RECOVERY.md` §4).

## 8. Retention and cost controls

- Project → Settings → **Deployment Retention**: keep production deployments long
  enough to roll back (for example 30–90 days) and shorten retention for
  previews.
- Team → Settings → **Billing → Spend Management** (Pro): set a monthly budget
  with notifications and, if the owner wishes, automatic pausing.
- The site is fully static (SSG) except four small API routes and the Studio,
  so function usage should be very low. Content images are served by the
  Sanity CDN. Check the **Usage** tab after the first month.
- Don't enable paid add-ons (Analytics Plus, Speed Insights, Observability Plus)
  without the owner's decision.

## 9. Handover of access

- The owner is the **Owner** of the Vercel team and the Sanity project.
- The developer is invited as **Member** (Vercel) and **Administrator/Developer**
  (Sanity) only while needed, then removed.
- Tokens created by the developer during setup are **rotated** by the owner
  after handover: Sanity → API → Tokens → delete and recreate, then update in
  Vercel and redeploy.
- Record where each secret is stored (Vercel only). Secrets are never sent by
  email or chat.

## 10. Vercel Pro: settings checklist (owner, before launch)

| Setting | Where | Recommended value | Why |
| --- | --- | --- | --- |
| Plan | Team → Settings → Billing | **Pro** | Commercial use is not allowed on Hobby |
| Spend Management | Team → Settings → Billing → Spend Management | Set a monthly budget with e-mail alerts, and optionally pause projects at the limit | Prevents surprise bills |
| Deployment Protection | Project → Settings → Deployment Protection | **Vercel Authentication** for *Preview* deployments | `noindex` hides previews from search engines but does **not** protect them. Previews must not be publicly reachable |
| Production branch | Project → Settings → Git | `main` | Only `main` reaches the live domain |
| Node.js version | Project → Settings → General | 24.x | Same as development |
| Deployment Retention | Project → Settings → Deployment Retention | Production: 90 days or more. Preview: shorter | Enough history for Instant Rollback |
| Environment variables | Project → Settings → Environment Variables | See §2. Mark secrets **Sensitive**. Use different secrets for Preview and Production | — |
| Paid add-ons | Project → Settings → Integrations / Observability | **Off** unless the owner decides otherwise (Speed Insights, Web Analytics, Observability Plus) | Not needed. Analytics also needs a privacy notice |
| Functions region | Project → Settings → Functions | Default (or `fra1`/`arn1` near Iceland) | The site is static. Only `/api/*` and `/studio` run on demand |

### Expected usage

- **What gets built:** 119 static pages are prerendered at build time.
- **What runs on demand:**
  - `/api/revalidate` (on publish)
  - `/api/approval` (on approve)
  - `/api/draft-mode/*` (preview)
  - the 404 page
  - redirects
- **Images:**
  - Catalog images are served from `/public`.
  - Sanity images come from Sanity's CDN (`cdn.sanity.io`) through `next/image`.
  - Tile and hero images are original generated artwork (WebP/AVIF, D52),
    listed in `docs/IMAGE_INVENTORY.md` and replaceable in the Studio. The
    built-in art presets used when no image is set are inline SVG.
- **What to watch in the first month:** Function invocations and Image Optimization usage are the counters worth watching (Vercel → Usage).

### Transferring the project (if the developer created it)

1. The owner creates their own Vercel account and Pro team.
2. Developer's team → Project → Settings → **Transfer Project** → choose the owner's team. Domains, environment variables and deployments move with it; re-check the Git connection afterwards.
3. The owner removes the developer from the team when the handover is done and rotates the Sanity tokens (`docs/BACKUP_AND_RECOVERY.md` §5).