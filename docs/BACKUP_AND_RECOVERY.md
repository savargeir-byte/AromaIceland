# Backup and recovery

Who this is for: the owner of Aroma Iceland, and any developer they hire later.
Every account named here (GitHub, Vercel, Sanity, the domain) belongs to the
owner. Nothing depends on the original developer's accounts or infrastructure.

## 1. What needs protecting

| What | Where it lives | Backed up by | How often |
| --- | --- | --- | --- |
| Website code | GitHub `sendowebmaster-creator/AromaIceland` | git (every clone is a full copy) | Every change |
| Content: texts, products, pages, settings | Sanity dataset `production` (project `iwtlvc0i`, Sanity Free) | Document history + **your exports** (§2). Sanity Free has **no automatic backups** beyond document history | Export monthly and before large changes |
| Images | Sanity asset store (CDN) | Included in the export (§2) | With the content |
| Secrets (tokens, signing secret, webhook secret) | Vercel → Project → Settings → Environment Variables | Not backed up on purpose; regenerate if lost (§5) | — |
| Deployments | Vercel | Vercel keeps earlier deployments (retention setting) | Automatic |
| Old-site migration files | `content-import/` in git (raw downloads are git-ignored) | git | — |

## 2. Back up the content (Sanity export)

The project stays on **Sanity Free** (owner decision 2026-12-08, `DECISIONS.md` D47). Free has no
automatic backups beyond document history, so take your own export monthly and **before every big
change** (imports, bulk edits, restores).

On a computer with Node.js 24, in a clone of the repository, signed in as an administrator:

```bash
npx sanity login                                    # sign in with the owner's Sanity account
npx sanity dataset export production backup.tar.gz
```

Give the file a dated name, e.g. `aroma-2026-12-08.tar.gz` (PowerShell:
`aroma-$(Get-Date -Format yyyy-MM-dd).tar.gz`).

- The file contains every document **and** every image.
- Store it outside Sanity, for example in the owner's cloud drive, and keep at least the last three exports.
- **Never** commit exports to git. `*.tar.gz` and `*.ndjson` are git-ignored.
- Sanity also keeps a per-document **History**. How far back it goes depends on the plan; check it under sanity.io/manage → Plan.
- The content import (`scripts/sanity/import.ts --write`) exports the dataset automatically before it
  writes anything, to `reports/backups/<dataset>-<timestamp>.ndjson`. That file holds the documents
  only, not the image files, so it does not replace a full export.

## 3. Restore content

| Problem | What to do |
| --- | --- |
| One document was changed by mistake | Studio → open the document → **⋯ → History** → pick the earlier revision → **Restore** → **Publish**. An approved product needs **re-approval** unless its content matches the approved version exactly. |
| A document was deleted | Studio → **⋯ → History** of the deleted document, if you can still open it. Otherwise restore it from the latest export (below). |
| Many documents are wrong | First take a fresh export (§2) of the current state. Then import the last good export back into `production` with a developer: `npx sanity dataset import aroma-YYYY-MM-DD.tar.gz production --replace` (overwrites documents with the same id). There is no second dataset to test the restore in (D47), so check the content in the Studio straight afterwards. Remember that every published document is public. |
| An image was deleted | It is in the export. Re-upload it in **Myndasafn**, then select it again where it was used. The media library refuses to delete images that are still in use. |

## 4. Roll back the website

| Problem | What to do | Time |
| --- | --- | --- |
| A new deployment is broken | Vercel → **Deployments** → last good production deployment → **⋯ → Instant Rollback** | Seconds |
| A code change must be undone | `git revert <commit>` on `main`, then push. Vercel builds and deploys again | Minutes |
| The site shows wrong content after a CMS change | Restore the document (§3) and publish. The webhook refreshes the page within seconds; until the webhook exists (`BLOCKERS.md` V6), redeploy | Minutes |
| Sanity is unreachable | The live site keeps serving the last good pages; a failed background refresh does not replace them. A **new** build (preview or production) fails on purpose: deployments never fall back to repository content (D49) | — |

Do **not** "fix" an outage by setting `CONTENT_SOURCE=local` in production.
The local content is development fallback content, not the owner's live
content.

## 5. Lost or leaked secrets

| Secret | If lost | If leaked |
| --- | --- | --- |
| `SANITY_API_READ_TOKEN` (Viewer) | Only draft preview stops working; the public site reads without a token. Create a new **Viewer** token (sanity.io/manage → AromaIceland → API → Tokens → Add API token, name `Vefur forskoðun`), put it in `.env.local` and Vercel (Production + Preview), redeploy | Delete the token in Sanity first, then do the same |
| `SANITY_API_WRITE_TOKEN` (Editor) | Same as above | Same, **immediately**. Check the document History for unexpected changes |
| `APPROVAL_SIGNING_SECRET` | Generate a new one (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`), set it in Vercel, redeploy. **Every approval becomes invalid**, so approved products disappear until re-approved | Same: rotating is the only fix |
| `SANITY_REVALIDATE_SECRET` | Generate a new one, set it in Vercel **and** in the Sanity webhook, redeploy | Same |

## 6. Checklist: once a month (10 minutes)

- [ ] Run a Sanity export (§2) and store it off-site.
- [ ] Vercel → **Usage**: no unexpected growth.
- [ ] Sanity → **Usage**: within the Free plan's limits.
- [ ] Vercel → **Deployments**: the latest production deployment is green.
- [ ] Open the website in IS and EN. Check the homepage, one product and the contact page.
