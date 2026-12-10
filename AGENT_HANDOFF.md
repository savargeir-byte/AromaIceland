# Agent handoff: continuing on another computer (2026-12-10)

Read this first, then `AGENTS.md`, `BLOCKERS.md` (V6, V13, V18–V21), `PROGRESS.md` (top section) and `MASTER_TODO_V2.md` (last section).

The project is **not ready for customer handover** (BLOCKERS V21). Never report it as complete.

## 1. Set up the new machine

```bash
git clone https://github.com/savargeir-byte/AromaIceland.git
cd AromaIceland
git remote add origin https://github.com/sendowebmaster-creator/AromaIceland.git
git fetch --all
git checkout feat/v3-imagery
npm ci
npx playwright install chrome   # or use the installed Chrome: PLAYWRIGHT_CHANNEL=chrome
```

`.env.local` is **not in Git** and must never be committed or printed. The owner copies it from the old machine by a private channel (USB or password manager, not chat or email). It holds these variables:

- `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_SITE_ENV`, `CONTENT_SOURCE`
- `NEXT_PUBLIC_SANITY_PROJECT_ID`, `NEXT_PUBLIC_SANITY_DATASET`, `NEXT_PUBLIC_SANITY_API_VERSION`
- `SANITY_API_READ_TOKEN`, `SANITY_API_WRITE_TOKEN`
- `SANITY_REVALIDATE_SECRET`, `APPROVAL_SIGNING_SECRET`
- `NEXT_PUBLIC_ANALYTICS_PROVIDER`, `NEXT_PUBLIC_PLAUSIBLE_DOMAIN`

Do not create new tokens. Folders `PIC/`, `HERO/` (owner's source images) and `reports/backups/` stay local and are not committed. They are not needed to continue.

## 2. Rules (owner, still in force)

- Reply to the owner in Icelandic. Work NON-STOP and keep `PROGRESS.md`, `MASTER_TODO_V2.md` and `BLOCKERS.md` up to date.
- Push feature branches to **both** remotes: `owner` (savargeir-byte) and `origin` (sendowebmaster-creator). Commit as `git -c user.name=sendowebmaster-creator -c user.email=sendowebmaster@gmail.com commit`, with the trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.
- **`main` = Vercel Production** (https://aroma-iceland.vercel.app). Updating `main` needs the owner's explicit approval every time. Verify on the live URL before calling anything done.
- Never print or commit secrets. No new tokens. Never use the Editor token as a permanent Viewer replacement.
- Vercel: only scope sendowebmaster-4394; never the iceveflausnir account or `CLOUDFLARE_API_TOKEN`. Agent access to Vercel (CLI or dashboard) is **not** authorized.
- Cloudflare is ON HOLD (branch `feat/cloudflare-migration`, b380b14, keep it). Stay on Sanity Free and Vercel; no paid services.
- Keep noindex: `SITE_INDEXING_APPROVED` stays unset. No DNS changes, no Wix changes, no live ordering, no customer data collection.
- Keep every publication safeguard, in particular signed approval: only a Sanity **administrator** approves products, and the agent never signs on the owner's behalf.
- Do not make business or legal decisions: the 72 restricted products (D24, V13) stay unpublished until the owner decides. Do not invent new restrictions.
- Do not change live published content for tests. Temporary drafts are fine if removed afterwards (see `scratchpad`-style check in §4).
- Never remove tests to make them pass, and never fabricate results.

## 3. State at handoff (branch `feat/v3-imagery`)

Done on the branch, tested locally, **not yet on `main`/live** (BLOCKERS V20):

- Product-first homepage. Order: hero, 7 category tiles, Offers, Best Sellers, New Arrivals, delivery, service.
- Owner can pick products per section in Studio.
- Larger product cards.
- Production hybrid mode now reads site content (settings, menu, footer, homepage, pages, FAQ, announcements) from Sanity, falling back to the repository per call.
- Sanity site content was synced: `scripts/sanity/sync-site-content.ts` (dry run by default). It reports "Nothing to change".

Verified 2026-12-10:

- vitest 450/450, tsc and eslint clean, `next build` OK.
- Playwright `--workers=1`: 98 passed, 13 skipped. The 4 failures were media-source expectations, now fixed and rerun green.
- Catalog: 112 records and 13 collections, all accounted for, 0 technical defects (`reports/catalog-reconciliation.json`).
- Live: 40 products, 4 categories.
- Draft preview works on the live URL in Chrome (PROGRESS C2).

Open (owner actions, see BLOCKERS V21):

1. Owner approves `main` update (V20), then verify /is and /en live (desktop 1440, tablet 820, phone 390).
2. Owner (Sanity administrator) approves the 40 tier A products in Studio: Vörur → select all → „Samþykkja valdar“. Then the catalog comes from Sanity.
3. V6: the webhook answers 401 on live because the Vercel secret differs. The owner sets `SANITY_REVALIDATE_SECRET` in Vercel to match `.env.local` (or runs `scripts/sanity/webhook-key.ts`). Until then, pages refresh within 10 minutes.
4. H8: the owner publishes a small change in Studio; the agent measures it with `scripts/sanity/cms-live-update.ts --watch`.
5. Legal decision on the 72 restricted records (V13).

## 4. Useful commands

```bash
# Scripts that use Sanity (token is read from .env.local, never printed)
node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/catalog-reconcile.ts      # read only
node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/sync-site-content.ts      # dry run
node --env-file=.env.local --use-system-ca --import tsx scripts/sanity/webhook-key.ts --check    # V6 status

# Tests
npx vitest run
npx tsc --noEmit && npx eslint src scripts tests
npx next build
PLAYWRIGHT_CHANNEL=chrome npx playwright test --workers=1   # servers on ports 3418 (start) and 3419 (dev fixtures)
```

On Windows, free a port with `netstat -ano | grep :3418` then `taskkill //F //PID <pid>`. Python edit scripts must keep CRLF line endings where files use them.
