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

## Structure

```
site/apps.json     All apps: names, texts, versions, links (the only file to edit)
site/index.html    Page shell
site/app.js        Rendering, search, filters, paging, pop-up and animations
site/style.css     Styles
scripts/og.mjs     Renders the share banner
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

## Motion

Every animation has a job: it shows where something came from or where it went.

- **All at once:** every card animates at the same moment, with no stagger, so the whole overview is there straight away.
- **Load:** all cards power on together like a CRT (a thin bright line that opens into the banner).
- **Sort and filter:** cards that stay on screen glide to their new place (FLIP), and new ones power on.
- **Paging:** the current page leaves against the direction of travel and the next one slides in with it (buttons, arrow keys, swipe or mouse wheel).
- **Details:** the pop-up grows out of the card you clicked. The banner travels into place first and the details unfold under it. Closing (button, backdrop, Esc or Back) shrinks it back into the card.
- **Banner slideshow:** each app has a second banner that tells its story: the goal of the app, the three steps to get there, and a screenshot of the final step (a test that passes, a card's price, a visibility report, a grown city), listed under `slides` in `apps.json`. All cards crossfade between their banners together every 6 seconds on one shared clock, and two small static dots show which one is on screen. The slideshow pauses while the mouse is over the cards or a pop-up is open, and the pop-up opens with the banner the card was showing. With `prefers-reduced-motion` it never moves.
- **Hover:** cards tilt toward the pointer with a moving glare, and a spotlight lights up the background grid around the cursor.
- **Small touches:** the "new" dot pings. Buttons themselves do not animate.
- Only the app cards are rainbow: a rotating rainbow outline at 70% strength (full on hover or focus), with no glow behind it, so the banners stay the focus. The outline rotates a pre-drawn gradient layer on one shared clock, so many cards stay cheap to draw. Every other control (category chips, language switch, page dots, pop-up) has a calm, static style: the selected state is a plain light fill. Visitors with `prefers-reduced-motion` get no animation at all.

## Run locally

```bash
python -m http.server --directory site
```

## Deployment

Static assets on Cloudflare Workers: `npx wrangler deploy`.
