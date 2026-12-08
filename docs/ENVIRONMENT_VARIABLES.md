# Environment variables – reference

Source of truth:

- `src/lib/env.ts`: zod-validated; an invalid value fails at startup.
- `.env.example`: copy it to `.env.local` for local work.

**Never commit `.env.local`.** `.gitignore` blocks `.env*` except
`.env.example`, and `npm run audit:secrets` fails if one is tracked.

`NEXT_PUBLIC_*` variables are compiled into the browser bundle. Put **nothing
secret** in them. Every other variable is read only on the server via
`serverEnv()`.

| Variable | Side | Required | Default | Purpose |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | public | production | `http://localhost:3417` | Absolute base for canonical URLs, hreflang, sitemap, robots, Open Graph |
| `NEXT_PUBLIC_SITE_ENV` | public | yes on Vercel | `development` | `production` adds HSTS and allows indexing **only together with `CONTENT_SOURCE=sanity` + a project id**. Otherwise, including production with demo content, the site sends `X-Robots-Tag: noindex` and `robots.txt` `Disallow: /` |
| `CONTENT_SOURCE` | server | – | `local` | `local` = built-in demonstration content. `sanity` = Sanity, used only if the project id is set |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | public | with Sanity | empty | Empty ⇒ `/studio` shows a setup notice and the site uses demo content |
| `NEXT_PUBLIC_SANITY_DATASET` | public | – | `production` | |
| `NEXT_PUBLIC_SANITY_API_VERSION` | public | – | `2025-10-01` | Date-pinned Sanity API version |
| `SANITY_API_READ_TOKEN` | server, secret | for draft preview | empty | Viewer token, used **only** for draft preview (Presentation / draft mode). Published content is read without a token (D48), so the build does not need it. The token set in Vercel is valid (verified 2026-12-08); the copy in `.env.local` is outdated (401, `BLOCKERS.md` V2): copy the Vercel value into `.env.local`. Create a new one as below only if the Vercel token stops working |
| `SANITY_API_WRITE_TOKEN` | server, secret | for approvals | empty | Editor token, used only by `POST /api/approval` after verifying the caller is an administrator |
| `APPROVAL_SIGNING_SECRET` | server, secret | **production + Sanity** (≥ 32 chars) | empty | HMAC key for approvals. Rotating it revokes all approvals |
| `SANITY_REVALIDATE_SECRET` | server, secret | **production + Sanity** (≥ 16 chars) | empty | Verifies the Sanity webhook on `/api/revalidate` |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | public | – | empty | `plausible` enables cookieless Plausible on production only. Also widens the CSP. Needs owner approval |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | public | with Plausible | empty | Domain registered in Plausible |

## Fail-safe behaviour

- **Production + `CONTENT_SOURCE=sanity`:** if any of these is missing, the
  build and page rendering throw with a list of problems:
  - project id
  - signing secret (≥ 32 chars)
  - webhook secret (≥ 16 chars)

  This is `productionContentProblems()`, unit-tested in
  `tests/unit/format-env-seo.test.ts`. The read token is not required (D48).
- **Any Vercel deployment (preview or production) + Sanity error:** there is
  no fallback to repository content (D49). The build fails; a failed
  background revalidation keeps serving the last good page.
- **Local `next dev` only + Sanity error:** falls back to local content, with
  a console warning (`allowLocalFallback()` in `src/lib/content/index.ts`).
- **No signing secret outside production:** the Studio approval status is
  trusted, and a warning is logged.

## Creating the Viewer token (`SANITY_API_READ_TOKEN`)

1. sanity.io/manage → **AromaIceland** → **API** → **Tokens** → **Add API token**.
2. Name `Vefur forskoðun`, permission **Viewer**. Copy the token; it is shown once.
3. Put it in `.env.local` as `SANITY_API_READ_TOKEN=…` and in Vercel
   (Production + Preview, *Sensitive*), then redeploy.

Never prefix it with `NEXT_PUBLIC_`, never commit it, never print it.

## Local example

```dotenv
# .env.local – local development with demo content (no secrets needed)
NEXT_PUBLIC_SITE_URL=http://localhost:3417
NEXT_PUBLIC_SITE_ENV=development
CONTENT_SOURCE=local
```

## Behind a corporate TLS-inspecting network (local development only)

Some company networks re-sign HTTPS traffic with their own root certificate.
Browsers trust it through the operating system. Node.js uses its own
certificate list, so server-side requests to Sanity fail with
`SELF_SIGNED_CERT_IN_CHAIN`. Tell Node to use the operating system's
certificate store. **TLS verification stays on.**

```powershell
$env:NODE_OPTIONS = '--use-system-ca'   # Node 22.15+ / 24
npm run dev
```

Never use `NODE_TLS_REJECT_UNAUTHORIZED=0`. Vercel does not need any of this.
