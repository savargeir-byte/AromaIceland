# Deploying to Vercel (customer-owned account)

This is a one-time project. The website is handed over to the shop owner, who
**owns and pays for** the Vercel and Sanity accounts. The developer does not
host the site and there is no monthly fee to the developer. Follow these steps
with the owner, on the owner's accounts.

> Status: this repository is **deployment-ready but has never been deployed**.
> Everything below was prepared offline and needs to be carried out and checked
> on a normal network. Nothing here has been tested against a real Vercel or
> Sanity project.

## 0. Before you start

- [ ] The owner has a GitHub (or GitLab/Bitbucket) account and the repository
      has been transferred to it, or the owner's account has been given access.
      Vercel deploys from the git provider.
- [ ] The owner has created a Vercel account with their own business email.
- [ ] The owner has read the plan terms. **Vercel's free Hobby plan is for
      personal, non-commercial use**, so a shop will most likely need **Pro**
      (check <https://vercel.com/pricing> and the fair-use terms; not verified offline).
- [ ] Sanity project created per `docs/SANITY_GUIDE.md` §2 (private dataset),
      or you are deliberately launching with local demo content (not recommended:
      demo content is labelled as a demonstration on every page).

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
| `NEXT_PUBLIC_SANITY_DATASET` | `production` | `production` (or a separate dataset) | |
| `NEXT_PUBLIC_SANITY_API_VERSION` | `2025-10-01` | same | |
| `SANITY_API_READ_TOKEN` | Viewer token | Viewer token | **Sensitive**. Required in production |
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
  (`productionContentProblems()`) if the read token, signing secret or webhook
  secret is missing. This is deliberate: it prevents an unprotected launch.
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
5. Add the domain to Sanity's CORS origins, with credentials
   (`docs/SANITY_GUIDE.md` §4).

## 5. Sanity webhook → revalidation

Create the webhook from `docs/SANITY_GUIDE.md` §6, with:

- URL: `https://<domain>/api/revalidate`
- Secret: the production `SANITY_REVALIDATE_SECRET`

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
- **Emergency "take everything offline":** setting `CONTENT_SOURCE=local` and
  redeploying shows demo content. That is rarely what you want. Prefer
  rolling back.

## 8. Retention and cost controls

- Project → Settings → **Deployment Retention**: keep production deployments long
  enough to roll back (for example 30–90 days) and shorten retention for
  previews.
- Team → Settings → **Billing → Spend Management** (Pro): set a monthly budget
  with notifications and, if the owner wishes, automatic pausing.
- The site is fully static (SSG) except four small API routes and the Studio,
  so function usage should be very low. Images are SVG/demo or served by the
  Sanity CDN. `next/image` optimisation applies only to Sanity images. Check the
  **Usage** tab after the first month.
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
