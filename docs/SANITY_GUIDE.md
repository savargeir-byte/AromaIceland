# Sanity CMS – developer guide

The website works without Sanity: by default it renders local demonstration
content (`CONTENT_SOURCE=local`). Sanity is switched on later, once the owner
has created a Sanity project. Nothing in this repository creates a project,
calls the Sanity API at build time or requires a paid plan.

## 1. How it fits together

| Piece | File(s) |
| --- | --- |
| Studio config (embedded at `/studio`) | `sanity.config.ts`, `sanity.cli.ts` |
| Schemas | `src/sanity/schemaTypes/**` (`schemaTypes` exported from `index.ts`) |
| Desk structure, singletons | `src/sanity/structure.ts` |
| Public config (project id, dataset, API version) | `src/sanity/env.ts` (reads `publicEnv` from `src/lib/env.ts`) |
| Server-only clients | `src/sanity/client.ts` (`import 'server-only'`) |
| Image helper → `ImageAsset` | `src/sanity/image.ts` |
| Content provider (GROQ) | `src/lib/content/sanity-provider.ts` |
| Studio route | `src/app/studio/layout.tsx`, `src/app/studio/[[...tool]]/page.tsx`, `StudioClient.tsx` |
| Publish webhook | `src/app/api/revalidate/route.ts` |
| Tests | `tests/unit/sanity-schema.test.ts` |

Provider selection lives in `src/lib/content/index.ts`: Sanity is used only when
`CONTENT_SOURCE=sanity` **and** `NEXT_PUBLIC_SANITY_PROJECT_ID` is set. Outside
production a failing Sanity call falls back to local demo content; in
production it throws.

## 2. Creating the Sanity project (owner, later)

1. Sign in at <https://www.sanity.io/manage> with the business account that
   should own the content (ideally the shop owner, not a developer's personal
   account). Choose the **Free** plan – it is sufficient for this site. Check
   <https://www.sanity.io/pricing> for the current free-plan limits (users,
   documents, API requests) before inviting many people.
2. **Create project** → name "Aroma Iceland". Skip any template/CLI step.
3. Create a dataset named **`production`**.
   - *Public* dataset (default): published documents can be read without a
     token. Drafts are never public.
   - *Private* dataset: also set `SANITY_API_READ_TOKEN` (see below); the
     server sends it with every query.
   - Note: with a public dataset, published-but-not-approved products are
     readable through the raw API even though the website never shows them.
     Choose a private dataset if that matters.
4. Copy the **Project ID** from the project overview.

## 3. Environment variables

Set these in `.env.local` (local) and in the hosting provider (preview + production):

| Variable | Scope | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | public | Project ID from sanity.io/manage (lowercase, e.g. `ab12cd34`) |
| `NEXT_PUBLIC_SANITY_DATASET` | public | `production` |
| `NEXT_PUBLIC_SANITY_API_VERSION` | public | `2025-10-01` (date-based API version; bump deliberately) |
| `CONTENT_SOURCE` | server | `sanity` to read content from Sanity (`local` = demo content) |
| `SANITY_REVALIDATE_SECRET` | server, secret | Long random string, e.g. `openssl rand -hex 32`. Same value in the webhook. |
| `SANITY_API_READ_TOKEN` | server, secret, optional | Only for a private dataset or future draft preview. Create under API → Tokens with the **Viewer** role. |

Rules:

- **Never** prefix a token or secret with `NEXT_PUBLIC_` – it would be shipped to every browser.
- **Never** create or store a token with Editor/Write/Deploy rights for the website. The site only reads.
- Secrets are read only via `serverEnv()` in server code. `src/sanity/client.ts` imports `server-only`, so importing it from a client component fails the build.
- Rotate `SANITY_REVALIDATE_SECRET` and tokens if they ever appear in logs, screenshots or chat.

After changing env vars, restart `npm run dev` or redeploy.

## 4. CORS origins

sanity.io/manage → project → **API → CORS origins** → *Add CORS origin*. Tick
**Allow credentials** for every origin that hosts the Studio:

- `http://localhost:3417` (local development)
- `https://<production domain>` (e.g. the final shop domain, with and without `www` if both are used)
- Preview deployments, e.g. `https://*.vercel.app` or the exact preview domain

Without this the Studio shows a CORS error screen instead of logging in.

## 5. Studio at `/studio`

The Studio is embedded in the Next.js app and is deployed **with the website** –
there is no separate `sanity deploy`. `/studio` is excluded from the i18n proxy
(`src/proxy.ts`), has its own root layout, and is `noindex`.

- When `NEXT_PUBLIC_SANITY_PROJECT_ID` is empty, `/studio` shows a setup notice
  and never loads the Studio bundle.
- Invite editors under sanity.io/manage → **Members**. Give the owner the
  **Administrator** role: only administrators can approve products and legal
  pages (enforced with `readOnly` in the schema – see "Approval" below).

### First-time content setup

Singletons have fixed document ids equal to their type name. Open each one once
from the Studio's left menu and publish it:
`siteSettings`, `navigation`, `homePage`, `footer`, `deliveryInfo`, `contactInfo`.
They cannot be created from the "+ Create" menu, duplicated, deleted or unpublished.

The website requires `siteSettings`, `navigation` and `homePage` to exist; if one
is missing the provider throws (dev/preview fall back to demo content).

## 6. Publish webhook → on-demand revalidation

Every GROQ fetch is cached indefinitely
(`next: { revalidate: false, tags: ['sanity', '<type>', …] }`) and invalidated
by a webhook. Create it in sanity.io/manage → **API → Webhooks → Create webhook**:

| Setting | Value |
| --- | --- |
| Name | `Revalidate website` |
| URL | `https://<production domain>/api/revalidate` |
| Dataset | `production` |
| Trigger on | Create, Update, Delete |
| Filter | *(empty – all document types)* |
| Projection | `{_type}` |
| Status | Enabled |
| HTTP method | `POST` |
| API version | leave the default |
| Drafts | **Off** (only published changes matter) |
| Versions | **Off** |
| Secret | the value of `SANITY_REVALIDATE_SECRET` |

The route verifies the signature with `parseBody` from `next-sanity/webhook`
(which also waits briefly for Content Lake consistency) and then calls
`revalidateTag('sanity', { expire: 0 })` and `revalidateTag(<_type>, { expire: 0 })`.
`expire: 0` makes the next page view fetch fresh content, so the owner sees a
published change on the first reload.

Responses: `500` secret not configured · `401` invalid signature · `400`
missing/invalid `_type` · `200 { revalidated: true, tags }`. Secrets are never logged.

Add a second webhook for a preview deployment only if previews run with
`CONTENT_SOURCE=sanity`. Deliveries can be inspected under the webhook's
"Attempts log" in sanity.io/manage.

## 7. Content rules enforced in code

- **Locales**: every user-facing text is a `localeString` / `localeText` /
  `localeBlockContent` object with `is` (required) and `en` (optional, warns when
  empty). GROQ resolves `coalesce(field[$locale], field.is)`.
- **Products**: only `approvalStatus == "approved"` products are ever queried,
  including links to products in menus/buttons. New products default to
  `pending`. `salePrice` must be a whole number lower than `price` (also
  re-checked in the provider). Prices are whole ISK.
- **Slugs**: products and categories have slugs generated from the Icelandic
  name (þ → th, æ → ae, ð → d, …) and unique per document type.
- **Legal pages** (`page` with `isLegal: true`): status `draft` until an
  administrator sets `approved` **and** fills `approvedBy` + `approvedAt`. The
  provider reports `draft` if either is missing, whatever the status says.
- **Contact info**: nothing is returned to the site until `verified` is true; an
  unverified document yields `{ verified: false }` only.
- **Images**: `accessibleImage` has hotspot/crop and required localized alt text.
  The provider returns the cropped CDN URL (`auto=format`), cropped
  width/height, hotspot relative to the crop, and the LQIP placeholder.
- **Announcements**: the `startsAt`/`endsAt` window is evaluated at render time
  in JS (not in GROQ, whose `now()` would be frozen in the fetch cache). A
  statically rendered page still only re-evaluates when it is re-rendered.
- **Homepage**: `sections` array order = page order; `visible: false` hides a
  section; section types match `HomeSectionType` in `src/lib/content/types.ts`.

`tsc` enforces that the option lists in `src/sanity/schemaTypes/constants.ts`
stay in sync with the unions in `types.ts`; the unit test checks it at runtime too.

## 8. Drafts and preview

The site shows **published** content only (`perspective: 'published'`).
`getSanityPreviewClient()` (drafts perspective, read token, no CDN) exists for
a future draft-mode preview, but Next.js Draft Mode, the Presentation tool and
Visual Editing are **not wired up yet**. To review unpublished changes today,
use the Studio's document preview.

## 9. Commands

```bash
npx vitest run tests/unit/sanity-schema.test.ts   # schema + provider mapping tests (offline)
npx tsc --noEmit
npx eslint sanity.config.ts sanity.cli.ts src/sanity src/lib/content/sanity-provider.ts src/app/studio src/app/api
npx sanity cors add https://example.is --credentials   # optional, CLI alternative to section 4 (needs login)
```

On Windows run vitest from PowerShell/cmd; under Git Bash it can load two copies
of vitest because of drive-letter casing (`C:` vs `c:`) and fail with
"Cannot read properties of undefined (reading 'config')".

## 10. Known limitations

- `deliveryInfo` is editable in the Studio but not yet part of `ContentProvider`;
  the public delivery page uses the `page` document with key `delivery`.
- Rich text supports H2/H3, paragraphs, bullet lists and notices – no inline
  bold/italic/links, because the site renders plain-text `PortableBlock`s.
- Product approval is per document, not per revision: editing an approved
  product and publishing makes the change live without re-approval.
- If `cacheComponents` is enabled in `next.config`, `fetch` caching semantics
  change; keep the tag names (`sanity`, `<type>`) when migrating to `'use cache'`
  + `cacheTag`.
