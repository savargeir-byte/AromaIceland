# Sanity CMS – developer guide (V3)

Sanity is the website's content source: texts, products, categories, images,
the homepage, the menu, the footer and general pages. The Studio is embedded
in the Next.js app at `/studio`, with a customised Icelandic admin.

| Fact | Value |
| --- | --- |
| Project | `iwtlvc0i`, owned by the shop owner's Sanity organisation. **Plan: Sanity Free** (owner decision 2026-12-08, `DECISIONS.md` D47). No paid plan. |
| Dataset | `production`, **public** (D47). The only dataset: no private dataset, no second or test dataset. |
| Studio | `https://<site>/studio`, deployed with the website. There is no `sanity deploy`. |
| Hosting | Vercel Pro (see `DEPLOYMENT_VERCEL.md`) |

> **Current state (2026-12-08, see `BLOCKERS.md`).**
> - V1 is resolved by decision D47: the dataset stays public (section 2).
> - The read token in `.env.local` is rejected (401 "Session not found"). Since
>   D48 this only breaks **draft preview**; create a new Viewer token (section 3).
> - The dataset holds no content yet (V3): the import waits for the owner's
>   approval, and the site runs with `CONTENT_SOURCE=local` until then.
> - The publish webhook (V6, section 6) and the CORS origin for
>   `https://aroma-iceland.vercel.app` (V7, section 4) need an administrator and
>   do not exist yet.

## 1. How it fits together

| Piece | File(s) |
| --- | --- |
| Studio config | `sanity.config.ts`, `sanity.cli.ts` |
| Studio theme (still the V2 purple palette; the website itself uses MIDNIGHT STEEL, D51) | `src/sanity/theme.ts` |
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
| Preset normalisation (lighting, tile overlay, text placement, aspect) | `src/lib/content/presets.ts` |
| Webhook → cache tags | `src/lib/revalidate.ts` |
| Studio route | `src/app/studio/layout.tsx`, `src/app/studio/[[...tool]]/page.tsx`, `StudioClient.tsx` |
| API routes | `src/app/api/revalidate`, `src/app/api/approval`, `src/app/api/draft-mode/{enable,disable}` |
| Import | `scripts/sanity/import.ts`, `scripts/sanity/build-seed.ts` |
| Tests | `tests/unit/sanity-*.test.ts`, `tests/unit/approval.test.ts`, `tests/e2e/security.spec.ts` |

Provider selection lives in `src/lib/content/index.ts`. Sanity is used only when
`CONTENT_SOURCE=sanity` **and** `NEXT_PUBLIC_SANITY_PROJECT_ID` is set.
Otherwise the local provider is used, and it remains only until the Sanity
switch.

**No fallback on deployments (D49).** `withFallback` falls back to local
content only in local `next dev` (`allowLocalFallback()`: `NODE_ENV=development`
and not on Vercel), with a console warning. On every Vercel deployment
(preview and production) a Sanity failure is thrown: the build fails, and a
failed background revalidation keeps serving the last good page.

## 2. Project and dataset (owner decision D47)

1. The project exists (`iwtlvc0i`). The owner is **Administrator**. Every other
   person gets the **Editor** role (sanity.io/manage → Members).
2. **The project stays on Sanity Free and `production` stays PUBLIC** (owner
   decision 2026-12-08). Do not make the dataset private, do not create a
   second dataset and do not choose a paid plan.
3. What "public" means:
   - Anyone can read **published** documents through the API without a token.
   - **Drafts** (`drafts.*`) and release **versions** (`versions.*`) stay
     private: anonymous reads never see them. Unpublished work therefore lives
     in native Sanity drafts.
   - `approvalStatus` and the server-signed approval (section 7a) only decide
     what the **website displays**. They are not access control: a published
     product that is pending or rejected is hidden on the site but readable
     through the API.
4. Consequences:
   - Only content approved for the public website is imported
     (`assertPublicSafe`, section 9): the 40 tier A products, never tier R/U
     records, no demonstration records.
   - Never publish anything confidential in any document.
   - The website reads published content **without a token** (D48,
     `src/sanity/client.ts`). The Viewer token is needed only for draft preview.

> *Superseded (V2):* earlier versions of this guide required a private dataset
> (`npx sanity dataset visibility set production private`), a paid plan and the
> read token for every request. None of that applies since D47/D48.

## 3. Environment variables

Set these in `.env.local` (local) and in Vercel. Full list: `ENVIRONMENT_VARIABLES.md`.

| Variable | Scope | Value |
| --- | --- | --- |
| `NEXT_PUBLIC_SANITY_PROJECT_ID` | public | `iwtlvc0i` |
| `NEXT_PUBLIC_SANITY_DATASET` | public | `production` |
| `NEXT_PUBLIC_SANITY_API_VERSION` | public | `2025-10-01` (date-based; bump deliberately) |
| `CONTENT_SOURCE` | server | `sanity` (`local` = the pre-Sanity provider) |
| `SANITY_REVALIDATE_SECRET` | server, secret | ≥ 16 random chars (`openssl rand -hex 32`). Same value in the webhook. |
| `SANITY_API_READ_TOKEN` | server, secret, optional | **Draft preview only** (Presentation / draft mode). Role **Viewer**. Published reads use no token. |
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

### Viewer token for preview (V2: the Vercel token is valid; only create a new one if it stops working)

1. sanity.io/manage → **AromaIceland** → **API** → **Tokens** → **Add API token**.
2. Name `Vefur forskoðun`, permission **Viewer**. Save.
3. Copy the token. It is shown **once**.
4. Put it in `.env.local` as `SANITY_API_READ_TOKEN=…` and in Vercel
   (Production + Preview, *Sensitive*), then redeploy.
5. Never `NEXT_PUBLIC_`, never committed, never printed. Delete the old,
   invalid token.

## 4. CORS origins

sanity.io/manage → project → **API → CORS origins** → *Add CORS origin*
(administrator only).
Tick **Allow credentials** for every origin that hosts the Studio. Add **exact origins only**:

| Origin | Why |
| --- | --- |
| `http://localhost:3417` | Local development (`npm run dev`, `npm start`) |
| `https://aroma-iceland.vercel.app` | Vercel production URL, before and after the domain switch. **Not added yet (V7)** |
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
by a webhook. **The webhook does not exist yet (V6)**: until it does, published
changes reach the deployed site only on the next deploy. Creating it needs an
administrator: sanity.io/manage → **AromaIceland → API → Webhooks → Create webhook**:

| Setting | Value |
| --- | --- |
| Name | `Vercel revalidate` |
| URL | `https://aroma-iceland.vercel.app/api/revalidate` (switch to the real domain at launch) |
| Dataset | `production` |
| Trigger on | Create, Update, Delete |
| Filter | `!(_id in path("drafts.**"))` |
| Projection | `{_type, _id}` |
| HTTP method | `POST` |
| API version | `v2025-02-19` |
| Drafts | **Off** |
| Secret | the value of `SANITY_REVALIDATE_SECRET` set in Vercel |

Save, publish a small change and check the webhook's **Attempts log** for `200`.

**What the route does (targeted revalidation, D50):**

- It verifies the signature with `parseBody` from `next-sanity/webhook`.
- Draft and release-version ids (`drafts.*`, `versions.*`) are ignored: a
  draft save never changes the public site.
- It revalidates only the changed document type's tag
  (`tagsForWebhook()` in `src/lib/revalidate.ts`). Types outside
  `TAGGED_TYPES`, such as image asset metadata edited in the media library,
  revalidate the whole site (`sanity` tag). All with `{ expire: 0 }`.
- The approval route revalidates `sanity` itself after a successful approve or revoke.

**Responses:**

| Status | Meaning |
| --- | --- |
| `503` | `SANITY_REVALIDATE_SECRET` not configured |
| `401` | Invalid signature |
| `400` | Unreadable body, or missing / invalid `_type` |
| `200` | `{ revalidated: true, tags }`, or `{ revalidated: false }` for an ignored draft id |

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
  - Lighting presets are `steel`, `midnight`, `graphite`, `cobalt` (MIDNIGHT
    STEEL, D51). Stored V2 values are mapped by `normalizeLighting`
    (`src/lib/content/presets.ts`).
  - `sections` order is page order; `visible: false` hides a section.
  - Bento tiles (D53) carry `image`, `mobileImage`, `foreground`, `overlay`
    (`soft`/`medium`/`strong`), `textPlacement`, `aspect` and `visible`.
    Hidden tiles are filtered in the providers, so components never render
    them. Text is always HTML over the image.
  - Tile and hero images are original generated artwork (D52), listed with
    their rights in `docs/IMAGE_INVENTORY.md`. Each can be replaced in the
    Studio image field (upload, drag and drop, or the media library; crop and
    hotspot).
- **Announcements**: the `startsAt`/`endsAt` window is evaluated at render
  time in JS, not in GROQ.

`tsc` and a unit test keep the option lists in `constants.ts` in sync with the
unions in `src/lib/content/types.ts`.

## 7a. Approvals – enforced on the server

Studio permissions are a convenience. Anyone with write access could set
`approvalStatus: "approved"` through the API. The website therefore trusts an
approval only when it verifies **on the Next.js server at read time**
(`src/lib/approval/approval.ts`, `passesApprovalGate()`).

Approval decides only what the **website displays**. It is not access
control: in the public dataset every published document is readable through
the API whatever its approval state (section 2).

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

The public site shows **published** content only (`perspective: 'published'`,
`stega: false`), read through the API CDN **without a token** (D48). An
invalid or revoked read token can therefore break preview, never the public site.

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
- The route needs a **valid** `SANITY_API_READ_TOKEN` (Viewer). It returns
  `503` when the token is missing or Sanity is unreachable, and `401` for a
  forged secret. It never fails open. The Vercel token is valid (verified
  2026-12-08); the old copy in `.env.local` is not (V2).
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

- It is a dry run by default; `--write` imports.
- `assertSafeSeed`: products `pending`, no approval records, legal pages
  `status: draft`, no demo or draft/version ids.
- `assertPublicSafe`: only the 40 approved tier A products, never a tier R/U
  record (the dataset is public, section 2).
- `findDanglingRefs`: every reference resolves.
- Before writing it exports the dataset to
  `reports/backups/<dataset>-<timestamp>.ndjson` (documents only, git-ignored).
- It creates missing documents only and never overwrites owner edits.
  `--replace` is for a fresh dataset only.
- Afterwards it reads every id back and writes `reports/sanity-import-log.json`.
- It no longer requires a private dataset.

On the Isavia/corporate network, Node needs the OS certificate store. Always use:

```bash
node --use-system-ca --import tsx scripts/sanity/import.ts            # dry run
# with SANITY_API_WRITE_TOKEN in the environment (e.g. add --env-file=.env.local):
node --use-system-ca --import tsx scripts/sanity/import.ts --write    # import
```

**Never** set `NODE_TLS_REJECT_UNAUTHORIZED=0`.

## 10. Commands

```bash
npx vitest run tests/unit/sanity-schema.test.ts   # schema + provider mapping tests (offline)
npx tsc --noEmit
npx eslint sanity.config.ts sanity.cli.ts src/sanity src/lib/content/sanity-provider.ts src/app/studio src/app/api
npx sanity cors add https://example.is --credentials    # CLI alternative to section 4
npx sanity dataset export production backup.tar.gz      # backup before big changes (admin login; BACKUP_AND_RECOVERY.md)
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

- The former **`deliveryInfo`** singleton was removed (2026-12-09) because the
  website never rendered it. Delivery text, fees and cards are edited in one
  place: the `page` document with key `delivery` (Síður → Afhending).
- **Rich text** supports H2/H3, paragraphs, bullet lists and notices. It has
  no inline bold, italic or links.
- **History retention** depends on the plan (check sanity.io/manage → Plan).
  Sanity Free has no automatic backups beyond document history. Export before big changes
  (`BACKUP_AND_RECOVERY.md`).
- **Published means public.** Every published document is readable through the
  API (section 2). Keep unpublished work in drafts.

**Approvals**

- An approved product that is edited and republished disappears until it is
  re-approved. This is by design; the owner docs explain it.
- Rotating `APPROVAL_SIGNING_SECRET` revokes **all** approvals. Approvals are
  bound to the deployment that signs them (7b).

**Caching**

- If `cacheComponents` is enabled in `next.config`, `fetch` caching semantics
  change. Keep the tag names (`sanity`, `<type>`) when migrating to
  `'use cache'` + `cacheTag`.
