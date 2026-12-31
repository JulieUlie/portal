# Web apps portal — CLAUDE.md

Static portal listing all of Julie's web apps: https://apps.julietous.workers.dev
Vanilla HTML/CSS/JS, no framework, no build step. Tests: `npm test` (96 Playwright tests: data, page, 30 screen formats, and the TV app in `../tv`; port 8142).

**Current version: v5** (latest zip `Versions/portal/portal-v5-most-refined-first.zip`; assets cache-busted `?v=20261231-2`). The version lives only in the zip name, not in the code; bump this line and the `portal` entry in `site/apps.json` (version, updated) on each new zip.

## Purpose of each app

Draft of 30 Dec 2026, inferred from the docs and not yet tested with users. The owner confirmed the main customer of Going Rate (Belgian home buyers), Job scanner (users of the public scanner) and Conure call log (all owners, not only the maker); the other apps are not confirmed yet. The customer, needs and limits of each app are in the `CLAUDE.md` of its own repo; MedievalBonk's are below.

| App | Kind | Goal |
|---|---|---|
| Portfolio | Show skills to employers | convince a recruiter or hiring manager that Julie fits a test automation or C#/PL/SQL role, and get them to make contact. |
| ApplyTrack | Show skills to employers | prove Playwright and REST API testing skills to people hiring for QA automation. The test suite is the product; the tracker is the thing under test. |
| Going Rate | Solve a real problem | help a home buyer judge, on the listing itself, whether the price is fair, what risks it hides and what buying costs in total. |
| Job scanner | Solve a real problem | help someone decide in a minute whether a job ad or freelance post deserves an application. |
| Presence audit | Solve a real problem | show a job seeker what a recruiter finds about them online, and what to improve. |
| Schatkaart | Solve a real problem | tell someone what a Pokémon card is worth while they are holding it. |
| Conure call log | Solve a real problem | help a parrot owner understand why their bird is calling and what to try. |
| Maskountability | Inform the public | let anyone check whether a company's public claim holds up, with the evidence shown. |
| Riddlestorm | Inform the public | show which images and words cultures share, through riddles and sayings you can explore. |
| Webcave | Delight | a free, shared place to raise, merge and show off rare pets together. |
| Uptime City | Delight | a calm city builder in recognisable places, with uptime as its own twist. |
| Pruneybird | Delight | a few cosy minutes with a parrot you raise, without pressure. |
| MedievalBonk | Delight | bring players to the Roblox game and show returning players what is new. |
| Liefvosje | Delight | a small moment of wonder: a fox that is yours, and then comes alive. |

### MedievalBonk page

- **Goal of the page:** bring players to the Roblox game and show returning players what is new.
- **Customer:** Roblox players aged 16 and up who like co-op horde survival.
- **Needs:** see what the game is; see what changed; one clear way to play.
- **Not for:** explaining the whole game; the in-game tutorial does that.

## Files
- `site/apps.json` — **the only file to edit for content.** `categories` + `apps[]`. The `_readme` field at the top documents every field (required: slug, name, url, summary, category; optional: color, image, slides, emoji, version, updated, tags, new, featured, tests, whatsNew, repo, pinned, focus, details). Texts may be a string or `{ "en", "nl" }` (EN is fallback).
- `site/app.js` — fetches `apps.json` (no-cache), renders cards, search, category filter, paging, details pop-up, EN/NL toggle. State lives in the URL (`?q=…&cat=…&lang=nl#slug`).
- `site/index.html`, `site/style.css` — shell and styles.
- `site/img/` — card banners (1200x630 JPEG) and share banner; cache-bust with `?v=YYYYMMDD` in apps.json.
- `scripts/static-list.mjs` — writes the plain app list in `site/index.html` (no JavaScript, search engines). Run it after every edit of `apps.json`; a data test fails otherwise.
- `scripts/check-findable.mjs` — checks on the live sites that every app can be found by search engines (robots.txt, sitemap, canonical, own title and description, links, private inbox stays out).
- `scripts/og.html` + `scripts/og.mjs` — renders the share banner. Its pictures come from `scripts/og-art/` (one whole picture per app, made by `node banners/cover/overview-art.mjs` in the root from `overview-apps.html`), with the name underneath. Friendly outcomes only (no scam ad, no "Not supported").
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
- Small pictures: cards up to 640 device pixels wide load `site/img/s/` (srcset in `loadSlide`). Run `node scripts/small-images.mjs` after every new or changed banner; a data test fails when one is missing.
- Resizing keeps the cards (`render(true)`) and only changes their sizes; `tests/formats/more-screens.spec.ts` guards folding phones, sideways phones, zoomed pages, ultrawide and 4K. The dialog's buttons are sticky, so Open and Close are always in view.
- Smoothness: no live `filter: blur()` on moving layers, and everything stands still behind an open dialog (`body.still`).
