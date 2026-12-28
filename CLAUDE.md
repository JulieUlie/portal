# Web apps portal — CLAUDE.md

Static portal listing all of Julie's web apps: https://apps.julietous.workers.dev
Vanilla HTML/CSS/JS, no framework, no build step. Tests: `npm test` (68 Playwright tests: data, page, 13 screen formats, and the TV app in `../tv`; port 8142).

**Current version: v5** (latest zip `Versions/portal/portal-v5-most-refined-first.zip`; assets cache-busted `?v=20261229-1`). The version lives only in the zip name, not in the code; bump this line and the `portal` entry in `site/apps.json` (version, updated) on each new zip.

## Files
- `site/apps.json` — **the only file to edit for content.** `categories` + `apps[]`. The `_readme` field at the top documents every field (required: slug, name, url, summary, category; optional: color, image, slides, emoji, version, updated, tags, new, featured, tests, whatsNew, repo, pinned, focus, details). Texts may be a string or `{ "en", "nl" }` (EN is fallback).
- `site/app.js` — fetches `apps.json` (no-cache), renders cards, search, category filter, paging, details pop-up, EN/NL toggle. State lives in the URL (`?q=…&cat=…&lang=nl#slug`).
- `site/index.html`, `site/style.css` — shell and styles.
- `site/img/` — card banners (1200x630 JPEG) and share banner; cache-bust with `?v=YYYYMMDD` in apps.json.
- `scripts/og.html` + `scripts/og.mjs` — renders the share banner. Its pictures come from `scripts/og-art/` (one per app, cut from the cover banners by `node banners/cover/overview-art.mjs` in the root): as visual as possible, the name is the only added text.
- `wrangler.jsonc` — Cloudflare Worker `apps`, serves `./site` as static assets.
- `README.md` (also pushed to GitHub), `postman-workspace-readme.md`.

## Run locally
Any static server on `site/`, e.g. `npx wrangler dev` from this folder, or `npx serve site`. Opening `index.html` via `file://` fails (fetch of apps.json).

## Share banner
From the project root (borrows Playwright from `apps/applytrack`, so no node_modules here):
`node apps/portal/scripts/og.mjs apps/portal/site/img/og-YYYYMMDD.jpg` — then update both `og:image` and `og:image:secure_url` in `index.html` (and the app count in `og:image:alt` if it changed).

## Deploy
`npx wrangler deploy` from this folder. Redeploying the portal is pre-approved; ask only to verify a style choice. Also push to its JulieUlie GitHub repo and update the README.

## Conventions
- On every app add or version bump elsewhere in `apps/`, update that app's entry here (version, updated, whatsNew, tests, image `?v=`) and redeploy.
- `pinned` (portfolio) always stays first. Default order = most refined first: highest version, then most tests (`sorted()` in app.js); the sort button cycles refined, recently updated, A–Z.
- Keep both `en` and `nl` texts; UI default is English.
- Layout: cards always tile the whole stage (partitions of rows, fewer cards on top); a cell near the banner shape crops it slightly (max 8% width / 13% height), one further off shows the whole banner plus an info panel (summary, tests, tags, what's new by panel size).
- Design: calm, non-"AI" look; phone polish (16px/44px inputs, larger touch targets) must not regress.
- Card banners are WebP (quality 84) made from the JPG/PNG next to them; browsers keep `/img/*` for 30 days (`site/_headers`), so always bump `?v=` when an image changes. Slides load a few seconds before their turn (`loadSlide` in app.js).
