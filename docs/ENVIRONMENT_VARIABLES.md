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
| `SANITY_API_READ_TOKEN` | server, secret | **production + Sanity** | empty | Viewer token. Reads the **private** dataset and powers draft preview |
| `SANITY_API_WRITE_TOKEN` | server, secret | for approvals | empty | Editor token, used only by `POST /api/approval` after verifying the caller is an administrator |
| `APPROVAL_SIGNING_SECRET` | server, secret | **production + Sanity** (≥ 32 chars) | empty | HMAC key for approvals. Rotating it revokes all approvals |
| `SANITY_REVALIDATE_SECRET` | server, secret | **production + Sanity** (≥ 16 chars) | empty | Verifies the Sanity webhook on `/api/revalidate` |
| `NEXT_PUBLIC_ANALYTICS_PROVIDER` | public | – | empty | `plausible` enables cookieless Plausible on production only. Also widens the CSP. Needs owner approval |
| `NEXT_PUBLIC_PLAUSIBLE_DOMAIN` | public | with Plausible | empty | Domain registered in Plausible |

## Fail-safe behaviour

- **Production + `CONTENT_SOURCE=sanity`:** if any of these is missing, the
  build and page rendering throw with a list of problems:
  - project id
  - read token
  - signing secret (≥ 32 chars)
  - webhook secret (≥ 16 chars)

  This is `productionContentProblems()`, unit-tested in
  `tests/unit/format-env-seo.test.ts`.
- **Production + Sanity error at runtime:** the error is thrown and never
  hidden behind demo content.
- **Development or preview + Sanity error:** falls back to local demo content,
  with a console warning.
- **No signing secret outside production:** the Studio approval status is
  trusted, and a warning is logged.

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
