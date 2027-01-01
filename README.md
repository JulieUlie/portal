# Web apps portal

All of Julie Toussaint's web apps in one place. Pick one and open it right in your browser.

**Live:** https://apps.julietous.workers.dev

## How it works

- All content comes from `site/apps.json`. To add an app, you add one object there, optionally with an image in `site/img/`. The `_readme` field at the top of that file describes every option.
- Search, category filter, language and the selected app are kept in the URL (`?q=…&cat=…&lang=nl#slug`), so every view can be shared as a link.
- The portal is available in English (the default) and Dutch, and remembers the visitor's choice.
- It is vanilla HTML, CSS and JavaScript, with no build step.

## Phone polish (30 Nov 2026)

Search input 16px and 44px tall (no iOS zoom), and on touch screens bigger icon buttons, chips, EN/NL toggle and pager dots.

## Performance (22 Dec 2026)

Opening the page downloads about 1.7 MB instead of 4.2 MB: card banners are WebP, and each slide of a card is fetched a few seconds before its turn instead of all at once. Browsers keep `/img/*` for 30 days (`site/_headers`), so bump `?v=` in `apps.json` when an image changes.

## One checklist for the apps (29 Dec 2026)

The sites in this portal now meet the same checklist: zero axe findings on desktop and phone, best practices included, an own 404 page, a canonical address, a home screen icon and basic security headers. The MedievalBonk page is still to follow. For the portal that meant `404.html`, `favicon.svg`, `apple-touch-icon.png`, a line for visitors without JavaScript and the title inside the main landmark.

## Structure

```
site/apps.json     All apps: names, texts, versions, links (the only file to edit)
site/index.html    Page shell
site/app.js        Rendering, search, filters, paging, pop-up and animations
site/style.css     Styles
scripts/og.mjs     Renders the share banner
scripts/static-list.mjs  Writes the plain list of apps in index.html (no JavaScript, search engines); run after editing apps.json
scripts/check-findable.mjs  Checks on the live sites that search engines can find every app
scripts/og-art/    One whole picture per app for the share banner; the name goes underneath
scripts/small-images.mjs   Makes the small card pictures for phones (site/img/s/); run it after every new banner
```

## Why it is built this way

- **Data-driven from one JSON file:** adding or updating an app is a one-object change, with no HTML to touch, so the portal stays in step with every release.
- **State in the URL:** every search, filter and open app can be shared or bookmarked as a link, and Back works as expected.
- **No framework:** the page is small, so vanilla JavaScript keeps it fast and dependency-free.

## Details pop-up

Clicking a card opens its details: category, version and date, a short summary, a "New in vN" line (`whatsNew`), the number of automated tests (`tests`), the tags, an Open button in the app's own colour, and a GitHub button when the app's source is public (`repo`).

## Phones and accessibility

- On phones the category chips scroll sideways and fade out at the edge, so it is clear there are more. The pop-up stacks its "New in" label above the text and keeps the Open button on one line.
- Keyboard focus draws a clear ring around the whole card. Arrow keys and Page Up/Down change pages, and Esc closes the pop-up.
- Category chips are toggle buttons (`aria-pressed`), and the language switch and the "new" dot have labels. After a filter, sort or page change, a polite live region tells screen readers how many apps are shown.
- Typography (14 Dec 2026): titles break into balanced lines, summaries never end on a single orphaned word, counters and version numbers use equal-width digits so nothing next to them shifts while paging, and light text on the dark page is drawn crisper on macOS.

## Motion

Every animation has a job: it shows where something came from or where it went.

- **All at once:** every card animates at the same moment, with no stagger, so the whole overview is there straight away.
- **Load:** all cards power on together like a CRT (a thin bright line that opens into the banner).
- **Order:** the portfolio first, then the most refined apps: highest version (or `effort` in apps.json, for an app whose first version was already a lot of work), and equal versions by number of tests. The sort button goes round most refined, recently updated and A–Z.
- **Sort and filter:** cards that stay on screen glide to their new place (FLIP), and new ones power on.
- **Paging:** the current page leaves against the direction of travel and the next one slides in with it (buttons, arrow keys, swipe or mouse wheel).
- **Details:** the pop-up grows out of the card you clicked. The banner travels into place first and the details unfold under it. Closing (button, backdrop, Esc or Back) shrinks it back into the card.
- **Banner slideshow:** each card is a small storyboard of three banners, listed under `slides` in `apps.json`: the app itself; the app on two phones, in its own colours (MedievalBonk shows pictures from the game instead); and how it is built and tested (its stack, its test counts and a real test from its own suite, read from the file when the banner is rendered). All cards crossfade together on one shared clock: 8 seconds on the first banner, 6 on the second, 4 on the third. Three small static dots show which one is on screen. The slideshow pauses while the mouse is over the cards or a pop-up is open, and the pop-up opens with the banner the card was showing. With `prefers-reduced-motion` it never moves.
- **Layout:** the cards always fill the page. Of all ways to split them into rows (fewer, bigger cards on top), the one that shows the most banner wins, and the rows share the full height. A card close to the banner shape crops the banner slightly, within its margins; a card further off shows the whole banner with an info panel beside or below it (summary, and with room the tests, tags and what is new).
- **Hover:** cards tilt toward the pointer with a moving glare, and a spotlight lights up the background grid around the cursor.
- **Small touches:** the "new" dot pings. Buttons themselves do not animate.
- Only the app cards are rainbow: a rotating rainbow outline at 70% strength (full on hover or focus), with no glow behind it, so the banners stay the focus. The outline rotates a pre-drawn gradient layer on one shared clock, so many cards stay cheap to draw. Every other control (category chips, language switch, page dots, pop-up) has a calm, static style: the selected state is a plain light fill. Visitors with `prefers-reduced-motion` get no animation at all.

## Run locally

```bash
python -m http.server --directory site
```

## Tests

98 Playwright tests: `npm install`, then `npm test`. GitHub Actions runs them on every push.

- **Data:** every entry in `apps.json` is complete in both languages, with pictures that exist.
- **Page:** sorting, filtering, shared links, details with Back and Escape, Dutch, paging, a list that does not load, and axe accessibility scans.
- **Screen formats:** the overview, an app's details and the Dutch version on 13 common phones, tablets and desktop screens.
- **TV app:** remote control, opening apps, and working offline (only where the TV app's folder is next to this one).

They found two problems, both fixed: the message for a list that could not be loaded was never visible, and a list of about 60 apps froze the page for half a minute.

## Deployment

Static assets on Cloudflare Workers: `npx wrangler deploy`.
