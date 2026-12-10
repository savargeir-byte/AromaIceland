# CLAUDE.md: Aroma Iceland website (customer delivery)

@AGENTS.md

## Canonical plan and tracking (read before any work and after every context reset)

The canonical master plan for **both** this website and the customer CMS lives in the CMS repository:

- Local: `C:\GitHub\AromeIce_CMS\MASTER_PLAN.md`
- GitHub: https://github.com/sendowebmaster-creator/AromeIce_CMS (`MASTER_PLAN.md`)

Read, in this order: **`TAKEOVER.md` first**, then `MASTER_PLAN.md`, `MASTER_TODO.md`, `PROGRESS.md`, `BLOCKERS.md`, `DECISIONS.md` and `HANDOVER.md` in the CMS repository, then this repository's history files (`MASTER_CLOUDFLARE_TODO.md`, `MASTER_TODO_V2.md`, `PROGRESS.md`, `BLOCKERS.md`, `AGENT_HANDOFF.md`). Check `git status` / `git log` in both repositories, then resume the next unfinished task from the CMS `MASTER_TODO.md`.

## This repository

- Branches: `main` = Vercel Production (https://aroma-iceland.vercel.app; updating it needs owner approval every time); `feat/v3-imagery` = latest Vercel/Sanity work; **`feat/cloudflare-migration`** = Cloudflare delivery (D1 adapter, Workers deploy). Work on Cloudflare in the worktree `C:\GitHub\AromaIceland-cf`.
- Remotes: `owner` = sendowebmaster-creator/AromaIceland (customer), `origin` = savargeir-byte/AromaIceland (backup). Push feature branches to both.
- Commit identity: `git -c user.name=sendowebmaster-creator -c user.email=sendowebmaster@gmail.com commit`, trailer `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

## Rules (owner, in force)

- Reply to the owner in Icelandic. Work non-stop through unblocked tasks; after each task run tests, update tracking files, commit and push.
- Do not redesign: preserve the Midnight Steel design, hero and seven bento images, animations, IS/EN, navigation, layouts, SEO, structured data, canonical URLs, sitemap, robots and all redirects.
- Cloudflare: Sendo account only (`e05fb6d818a0884f5a4ac26298eafdae`), Free plans only. The temporary token is in the git-ignored `.env.local` (`CLOUDFLARE_API_TOKEN`); never print or commit it. Never build a Worker for deployment in a checkout that contains `.env.local` (OpenNext would bundle it); `scripts/cf-check-bundle.mjs` must pass before every deploy.
- No DNS change, production cutover, indexing (`SITE_INDEXING_APPROVED` stays unset) or retirement of Vercel/Sanity without explicit owner approval. Keep Sanity untouched until migration acceptance.
- Keep publication safeguards (signed approval, restricted records never published silently). No payment gateway, no live transactions for restricted products.
- Never fabricate results; a build is not a deployment. Windows: `--use-system-ca`, never `NODE_TLS_REJECT_UNAUTHORIZED=0`; run vitest from PowerShell.
