# Sanity CMS – developer guide (V2)

Sanity is the website's content source: texts, products, categories, images,
the homepage, the menu, the footer and general pages. The Studio is embedded
in the Next.js app at `/studio`, with a customised Icelandic admin.

| Fact | Value |
| --- | --- |
| Project | `iwtlvc0i`. Owned by the shop owner's Sanity organisation; started on a trial plan. |
| Dataset | `production`. The only dataset; no separate test dataset by decision. |
| Studio | `https://<site>/studio`, deployed with the website. There is no `sanity deploy`. |
| Hosting | Vercel Pro (see `DEPLOYMENT_VERCEL.md`) |

> **Current state (see `BLOCKERS.md`).**
> - The dataset is still `aclMode: public` and must be made **private** by the
>   owner before the import (V1).
> - The read token in `.env.local` is rejected (401) and must be replaced with
>   a valid **Viewer** token (V2).
> - Until both are done, the dataset holds no content and the site runs with
>   `CONTENT_SOURCE=local`.

## 1. How it fits together

| Piece | File(s) |
| --- | --- |
| Studio config | `sanity.config.ts`, `sanity.cli.ts` |
| Studio theme (dark purple) | `src/sanity/theme.ts` |
| Top-bar tools, order, admin-only tools | `src/sanity/tools/index.ts` (`TOOL_ORDER`, `ADMIN_ONLY_TOOLS`, `composeTools`) |
| Custom tools | `src/sanity/tools/{dashboard,catalog,media,translations,seo,help}/` |
| "Efni" structure, templates, document actions | `src/sanity/structure.ts` |
| Approval / duplicate actions | `src/sanity/actions/approval-actions.tsx`, `safe-duplicate-action.tsx` |
| Bulk approval (catalog) | `src/sanity/tools/catalog/BulkApprove.tsx`, `src/sanity/lib/bulk-approval.ts` |
| Presentation routing | `src/sanity/presentation.ts` |
| Schemas | `src/sanity/schemaTypes/**` (`schemaTypes` exported from `index.ts`) |
| Public config (project id, dataset, API version) | `src/sanity/env.ts` (reads `publicEnv` from `src/lib/env.ts`) |
| Server-only clients, stega key list | `src/sanity/client.ts` (`import 'server-only'`) |
| Image helper → `ImageAsset` | `src/sanity/image.ts` |
| Content provider (GROQ) | `src/lib/content/sanity-provider.ts` |
| Studio route | `src/app/studio/layout.tsx`, `src/app/studio/[[...tool]]/page.tsx`, `StudioClient.tsx` |
| API routes | `src/app/api/revalidate`, `src/app/api/approval`, `src/app/api/draft-mode/{enable,disable}` |
| Import | `scripts/sanity/import.ts`, `scripts/sanity/build-seed.ts` |
| Tests | `tests/unit/sanity-*.test.ts`, `tests/unit/approval.test.ts`, `tests/e2e/security.spec.ts` |

Provider selection lives in `src/lib/content/index.ts`. Sanity is used only when
`CONTENT_SOURCE=sanity` **and** `NEXT_PUBLIC_SANITY_PROJECT_ID` is set.
Otherwise the local provider is used, and it remains only until the Sanity
switch. Outside production a failing Sanity call falls back to local content.
In production it throws: serving fallback content on the live site would be
worse than a failed build.

## 2. Project and dataset (owner)

1. The project exists (`iwtlvc0i`). The owner is **Administrator**. Every other
   person gets the **Editor** role (sanity.io/manage → Members).
2. **The dataset must be Private.** Set it under sanity.io/manage → project →
   **Datasets** → `production` → visibility **Private**, or run
   `npx sanity dataset visibility set production private` while logged in as
   an administrator.
   - A public dataset lets anyone read every *published* document through the
     raw API, including products and legal pages that are not approved.
   - With a private dataset only the website server (holding
     `SANITY_API_READ_TOKEN`) and signed-in Studio users can read content.
   - An Editor-role API token cannot change visibility
     (`missing grant sanity.project.datasets/update`).
   - Check on <https://www.sanity.io/pricing> that the chosen plan includes
     private datasets. This is not verified here.
3. A production build with `CONTENT_SOURCE=sanity` refuses to start without the
   read token (`productionContentProblems()` in `src/lib/env.ts`).

## 3. Environment variables

Set these in `.env.local` (local) and in Vercel. Full list: `ENVIRONMENT_VARIABLES.md`.

| Variable | Scope | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | public | `iwtlvc0i` |
| `NEXT_PUBLIC_SANITY_DATASET` | public | `production` |
| `NEXT_PUBLIC_SANITY_API_VERSION` | public | `2025-10-01` (date-based; bump deliberately) |
| `CONTENT_SOURCE` | server | `sanity` (`local` = the pre-Sanity provider) |
| `SANITY_REVALIDATE_SECRET` | server, secret | ≥ 16 random chars (`openssl rand -hex 32`). Same value in the webhook. |
| `SANITY_API_READ_TOKEN` | server, secret, **required in production** | Private dataset reads + draft preview. API → Tokens, role **Viewer**. |
| `SANITY_API_WRITE_TOKEN` | server, secret | Used **only** by `POST /api/approval` (and locally by the import script). Role **Editor**. |
| `APPROVAL_SIGNING_SECRET` | server, secret, **required in production** | ≥ 32 random chars. Signs approvals. Changing it revokes every approval. |

Rules:

- **Never** prefix a token or secret with `NEXT_PUBLIC_`.
- Never use a Deploy/Administrator token for the website.
- Use **different** secrets for Preview and Production in Vercel, so a preview
  deployment cannot sign production approvals (see 7b for the consequence).
- Secrets are read only via `serverEnv()` in server code.
  `src/sanity/client.ts` imports `server-only`.
- Never print or log tokens. Rotate any token or secret that appears in logs,
  screenshots or chat (`BACKUP_AND_RECOVERY.md` §5).

After changing env vars, restart `npm run dev` or redeploy.

## 4. CORS origins

sanity.io/manage → project → **API → CORS origins** → *Add CORS origin*.
Tick **Allow credentials** for every origin that hosts the Studio. Add **exact origins only**:

| Origin | Why |
| --- | --- |
| `http://localhost:3417` | Local development (`npm run dev`, `npm start`) |
| `https://aroma-iceland.vercel.app` | Vercel production URL, before and after the domain switch |
| `https://<final domain>` (and `https://www.<final domain>` if used) | The live shop |

- **Do not add `https://*.vercel.app`.** Any project on Vercel can use that
  hostname pattern. A credentialed wildcard would let a stranger's site make
  API calls with a signed-in editor's session.
- If a specific preview deployment needs the Studio, add its exact hostname
  temporarily and remove it afterwards.
- Without a matching origin the Studio shows "Connect this Studio" or a CORS
  error instead of the login. This happens, for example, on any port other
  than 3417.
- CLI alternative: `npx sanity cors add https://example.is --credentials` (needs login).

## 5. The Studio

`/studio` is excluded from the i18n proxy (`src/proxy.ts`), has its own root
layout, and is `noindex`. When `NEXT_PUBLIC_SANITY_PROJECT_ID` is empty,
`/studio` shows a setup notice and never loads the Studio bundle.

### Login

- `auth: { loginMethod: 'token' }` in `sanity.config.ts`. The session is a
  token held by the Studio client, so `client.config().token` is available to
  the approval actions. The server uses it to verify the user's role.
- Cookie login would leave the token empty, and approvals would fail with
  "no access key".
- Studio subtitle: "Vefstjórn". Theme: `studioTheme` (dark purple), applied
  to the Studio only.

### Top-bar tools (`TOOL_ORDER`)

| Name (URL) | Title | Type |
| --- | --- | --- |
| `yfirlit` | Yfirlit | Custom dashboard: shortcuts, status cards, "Þarfnast athygli", recent edits/publishes |
| `vorur` | Vörur | Custom catalog: search, filters, table/grid, archive, preview, admin bulk approval |
| `efni` | Efni | `structureTool` (see below) |
| `myndasafn` | Myndasafn | Custom media library: upload (drag & drop), metadata, usage, delete-if-unused |
| `thydingar` | Þýðingar | Custom list of documents with missing English |
| `seo` | SEO | Custom list of missing SEO titles/descriptions |
| `forskodun` | Forskoðun | `presentationTool` (section 8) |
| `hjalp` | Hjálp | Custom help, mirrors `OWNER_QUICK_START_IS.md` |

`vision` (shown as "GROQ (forritarar)") and `releases` are in
`ADMIN_ONLY_TOOLS`. They are appended for administrators and hidden from
everyone else. This is a convenience only: hiding a tool is not access control.

### Efni structure (`src/sanity/structure.ts`)

- **Main list**:
  - Forsíða
  - Síður
  - Flokkar
  - Valmynd
  - Síðufótur
  - Tilkynningar
  - Algengar spurningar
  - Tengiliðaupplýsingar
  - Afhending
  - Stillingar
- **Ítarlegt**:
  - Lagalegar síður (drög)
  - Vörur eftir stöðu: Bíða samþykkis, Samþykktar, Hafnað, Í geymslu, Allar vörur
  - Öll myndgögn (hrá)
- Stable child ids are in `STRUCTURE_IDS`. Deep links such as `/studio/efni/flokkar`
  from the dashboard and help depend on them.
- Templates: "Síða" and "Lagaleg síða – drög".

### Singletons

The following singletons have fixed ids equal to their type:

- `siteSettings`
- `navigation`
- `homePage`
- `footer`
- `deliveryInfo`
- `contactInfo`

Their actions are limited to `publish`, `discardChanges` and `restore`. They
cannot be created from "+", duplicated, deleted or unpublished.

The website requires `siteSettings`, `navigation` and `homePage`. The import
creates all six.

### Product lifecycle fields

- **`approvalStatus`**: `pending` (default), `approved` or `rejected`.
  - Read-only for non-administrators.
  - On its own it never publishes anything (section 7).
- **`archived`** ("Í geymslu (falin á vefnum)"):
  - Excluded by `APPROVED_PRODUCT_FILTER`.
  - The catalog's archive button patches the published document and the draft
    directly, without a Publish step. Nothing is deleted.
  - `archived` is not part of the content hash, so unarchiving restores a
    product whose approval is still valid.
- **`reviewNote`**: the reason for rejection.
- **`approval`**: the signed record, read-only and visible to administrators only.

### Document actions on products and pages

- **SafeDuplicateAction** ("Afrita (án samþykkis)") replaces Duplicate.
  - It creates a draft copy without `approval`, `approvalStatus` or `slug`.
  - A duplicate can therefore never inherit a valid approval or collide on slug.
- **ApproveAction** and **RevokeApprovalAction**: administrators only
  (section 7). They apply to products and to `page` documents with
  `isLegal: true`.

### Studio CSP

`/studio` has its own policy in `next.config.ts`.

- `connect-src` allows `*.sanity.io`, `*.api.sanity.io` (https + wss) and
  `sanity-cdn.com` / `*.sanity-cdn.com`.
- `frame-ancestors 'self'` and `X-Frame-Options: SAMEORIGIN`.
- After the CSP fix the Studio loads with 0 console errors (verified
  signed in against the real project).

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

**What the route does:**

- It verifies the signature with `parseBody` from `next-sanity/webhook`.
- It calls `revalidateTag('sanity', { expire: 0 })` and
  `revalidateTag(<_type>, { expire: 0 })`.
- The approval route revalidates `sanity` itself after a successful approve or revoke.

**Responses:**

| Status | Meaning |
| --- | --- |
| `500` | `SANITY_REVALIDATE_SECRET` not configured |
| `401` | Invalid signature |
| `400` | Unreadable body, or missing / invalid `_type` |
| `200` | `{ revalidated: true, tags }` |

Secrets are never logged.

## 7. Content rules enforced in code

- **Locales:**
  - Every user-facing text is a `localeString`, `localeText` or
    `localeBlockContent` with `is` (required) and `en` (optional, warns when empty).
  - GROQ resolves `coalesce(field[$locale], field.is)`.
  - `LocaleInput` shows "Vantar enska þýðingu".
- **Products:**
  - Only documents matching `APPROVED_PRODUCT_FILTER` (approved, not archived,
    with a slug) are queried, including product links in menus and buttons.
  - Each one must then pass the signature check in 7a.
  - `salePrice` must be a whole number lower than `price`.
- **Slugs** are generated from the Icelandic name (þ → th, æ → ae, ð → d, …)
  and are unique per document type.
- **Legal pages** (`page` with `isLegal: true`) are shown with a draft notice
  and `noindex` until approved through 7a.
- **Contact info**: nothing is returned until `verified` ("Staðfest af eiganda") is true.
- **Images**:
  - `accessibleImage` has hotspot/crop and **required** localized alt text
    (`alt.is` / `alt.en`).
  - The provider returns the cropped CDN URL (`auto=format`), cropped
    dimensions, hotspot and LQIP.
  - The asset-level `altText` that the Media library edits is **not** read by
    the website (see Limitations).
- **Homepage**:
  - Hero scenes, floating layers, motion and section layouts are **closed
    preset lists** (`src/sanity/schemaTypes/constants.ts`). The CMS cannot
    inject CSS, class names or scripts.
  - `sections` order is page order; `visible: false` hides a section.
- **Announcements**: the `startsAt`/`endsAt` window is evaluated at render
  time in JS, not in GROQ.

`tsc` and a unit test keep the option lists in `constants.ts` in sync with the
unions in `src/lib/content/types.ts`.

## 7a. Approvals – enforced on the server

Studio permissions are a convenience. Anyone with write access could set
`approvalStatus: "approved"` through the API. The website therefore trusts an
approval only when it verifies **on the Next.js server at read time**
(`src/lib/approval/approval.ts`, `passesApprovalGate()`).

**What must be true for an approval to count:**

1. The document has `approval: { contentHash, approvedBy, approvedAt, signature }`.
2. `signature` is a valid HMAC-SHA256 made with `APPROVAL_SIGNING_SECRET`.
3. `contentHash` equals the SHA-256 of the document's **current** substantive fields:
   - product: title, slug, short description, description, categories,
     details, price, sale price, images, SEO
   - legal page: key, title, intro, body, isLegal, SEO

   Availability, featured, isNew, `archived` and ordering are not substantive.

**Any substantive change after approval invalidates it automatically.**

### How an approval is created

The approval actions and bulk approval `POST` to the **relative** URL
`/api/approval` with the administrator's own Studio token (`client.config().token`).
The route then:

1. Asks Sanity `/users/me` who the caller is, and rejects anyone who is not a
   project **administrator**.
2. Reads the *published* document.
3. Signs its hash.
4. Writes the record with `SANITY_API_WRITE_TOKEN`.
5. Revalidates the site.

**Single approval:**

- Labels:
  - "Samþykkja (staðfest á vefþjóni)"
  - "Endursamþykkja" (when a record exists)
  - "Afturkalla samþykki"
- The action is disabled while a draft exists, because approval always
  applies to the published version.

**Bulk approval** (catalog, administrators only):

- Controls: "Velja allar gjaldgengar á síðunni" → "Samþykkja valdar (n)".
- **Eligible products:**
  - not archived
  - not rejected
  - published, with no pending draft
  - not already approved, unless the product needs review
- Requests run sequentially, with per-item results.
- The run stops on the first `401`/`403`.

**Responses:**

| Status | Meaning |
| --- | --- |
| `503` | Not configured, or Sanity unreachable (fails closed, no details) |
| `401` | No or invalid token |
| `400` | Bad body |
| `403` | Not an administrator |
| `404` | Not found |
| `422` | Not approvable |
| `200` | Done |

All responses are `no-store`.

**CLI fallback** (same server checks):

`SANITY_AUTH_TOKEN=<your personal token> npm run approve -- <documentId> approve --site https://<domain>`

### What has been verified

Verified against the real project:

- the Studio's token login
- an Editor-role token gets `403`
- a forged token gets `401`

Not yet verified, because the dataset is still empty:

- a successful administrator approval
- bulk approval end to end

Without `APPROVAL_SIGNING_SECRET`, production passes nothing (fail closed, and
the build is refused). Development and preview fall back to the Studio status,
with a warning.

## 7b. Which server signs: approve on the production deployment

Because the actions call a **relative** `/api/approval`, an approval is signed
by **whichever deployment serves the Studio the administrator is using**:

| Where `/studio` is opened | Signed with | Valid on the live site? |
| --- | --- | --- |
| The production domain or `aroma-iceland.vercel.app` (Production env) | Production secret | Yes |
| A Vercel preview URL (Preview env, different secret, by design) | Preview secret | **No.** The record is written to the shared dataset, fails verification in production, and the product disappears. |
| `localhost` with a local `.env.local` | Local secret | **No**, unless the local secret equals production's (it must not) |

**Operational rules:**

- Administrators approve **only** from the production `/studio`.
- Keep preview deployments behind Vercel Authentication.
- Do not add preview hosts to CORS permanently.

**Rotating `APPROVAL_SIGNING_SECRET`:**

- Rotate it **before** the first real approvals. The value used during
  development has been on development machines.
- Afterwards, rotating revokes every approval at once. Everything must then
  be re-approved, which bulk approval makes quick.

## 8. Drafts, preview and click-to-edit

The public site shows **published** content only (`perspective: 'published'`, `stega: false`).

### Presentation tool

The Presentation tool is named `forskodun` ("Forskoðun").

- `previewUrl.initial = '/is'`. Draft mode is toggled through
  `/api/draft-mode/enable` and `/api/draft-mode/disable`.
- `presentationResolve` (`src/sanity/presentation.ts`) maps URLs to documents
  (`mainDocuments`) for:
  - the home page, at `/is` and `/en`
  - products and categories, by slug
  - every page key
- It also maps documents to their IS/EN locations (`locations`). Singletons
  used on every page show an explanatory message.
- A product without a slug tells the editor to click "Generate".

### Enabling draft mode

- `defineEnableDraftMode` validates a short-lived secret that the Studio
  creates in the dataset, so only signed-in Studio users can enable draft mode.
- The route needs `SANITY_API_READ_TOKEN`. It returns `503` when the token is
  missing or Sanity is unreachable, and `401` for a forged secret. It never fails open.
- `/api/draft-mode/disable` redirects only to same-site paths.

### In draft mode

- The provider uses the drafts perspective with the read token, uncached, and
  skips the approval gate so editors can see pending work.
- A banner reads "Forskoðun á drögum" / "Draft preview".
- Responses carry `X-Robots-Tag: noindex` and `Cache-Control: no-store`
  (covered by e2e tests).

### Click-to-edit

- `<VisualEditing />` renders only in draft mode, from
  `src/components/layout/draft-mode-banner.tsx`.
- Stega markers are added **only to text fields** (`STEGA_TEXT_KEYS` in
  `src/sanity/client.ts`).
- Section types, presets, slugs, routes, numbers and ids are never encoded, so
  preview logic keeps working.

### Framing

The site sends `Content-Security-Policy: frame-ancestors 'self'` and
`X-Frame-Options: SAMEORIGIN`. The preview iframe works because the Studio and
the site share an origin. Any other origin is refused. `media-src` allows
`https://cdn.sanity.io` for the hero video.

## 9. Importing content

The migrated content is imported with `scripts/sanity/import.ts`. See
`CONTENT_IMPORT_GUIDE.md` §12.

- It is a dry run by default.
- It refuses to write unless the dataset is private.
- It never writes approvals.
- It never overwrites existing documents without `--replace`.

On the Isavia/corporate network, Node needs the OS certificate store. Always use:

```bash
node --use-system-ca --import tsx scripts/sanity/import.ts            # dry run
```

**Never** set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## 10. Commands

```bash
npx vitest run tests/unit/sanity-schema.test.ts   # schema + provider mapping tests (offline)
npx tsc --noEmit
npx eslint sanity.config.ts sanity.cli.ts src/sanity src/lib/content/sanity-provider.ts src/app/studio src/app/api
npx sanity dataset visibility set production private   # admin login required
npx sanity cors add https://example.is --credentials    # CLI alternative to section 4
npx sanity dataset export production aroma-YYYY-MM-DD.tar.gz   # backup (BACKUP_AND_RECOVERY.md)
```

Automated tests use isolated local fixtures and never write to the
`production` dataset.

On Windows, run vitest from PowerShell or cmd with the drive letter spelled
`C:`. Under Git Bash it can load two copies of vitest and fail with "Cannot
read properties of undefined (reading 'config')".

## 11. Known limitations

**The Studio**

- **English chrome.** Sanity's own buttons stay English: Publish, Discard
  changes, History, Restore, Add item, Generate, Replace, Crop and the
  "Drafts" perspective menu. The owner docs include a glossary.
- **Promotional pop-ups.** Sanity shows pop-ups such as "You got a free
  upgrade!" and "Content is context". They cannot be disabled from
  configuration.
- **Two alt texts.** The Media library edits the asset-level `altText`
  (single language). The website reads only the per-usage
  `accessibleImage.alt.{is,en}`. The asset field is a library note.
  - The library's "missing alt text" count refers to the asset field only.

**Content**

- **`deliveryInfo`** is editable but not yet part of `ContentProvider`. The
  public delivery page uses the `page` document with key `delivery`.
- **Rich text** supports H2/H3, paragraphs, bullet lists and notices. It has
  no inline bold, italic or links.
- **History retention** depends on the Sanity plan.

**Approvals**

- An approved product that is edited and republished disappears until it is
  re-approved. This is by design; the owner docs explain it.
- Rotating `APPROVAL_SIGNING_SECRET` revokes **all** approvals. Approvals are
  bound to the deployment that signs them (7b).

**Caching**

- If `cacheComponents` is enabled in `next.config`, `fetch` caching semantics
  change. Keep the tag names (`sanity`, `<type>`) when migrating to
  `'use cache'` + `cacheTag`.
