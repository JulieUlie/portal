// Web apps portal. All content comes from apps.json: adding an app = adding one object.
// Search, filter, language and the chosen app live in the URL (?q=…&cat=…&lang=nl#slug), so links can be shared.
// English is the default; Dutch is an option (remembered per visitor).
(() => {
  const $ = (s) => document.querySelector(s);
  const grid = $("#grid"), cats = $("#cats"), sortBtn = $("#sort");
  const count = $("#count"), empty = $("#empty"), dlg = $("#dlg");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const finePointer = matchMedia("(hover: hover) and (pointer: fine)");
  // what the next render() should animate: { type: "boot" | "page" | "flip", dir }; null = no animation (resize, language)
  let motion = null;

  // ---------- Interface texts ----------
  const UI = {
    en: {
      brand: "Web apps", title: "Pick an app",
      lead: "Everything I build and host, in one place. Every app runs right in your browser, nothing to install.",
      controls: "Search and filter", searchLabel: "Search for an app", searchPh: "Search apps",
      category: "Category", langLabel: "Language", all: "All", sortLabel: "Sort", sortRefined: "Most refined first", sortUpdated: "Recently updated", sortName: "Name (A–Z)",
      empty: "No apps found. Try another word or show", emptyAll: "Show all",
      footer: "Built and hosted on Cloudflare", close: "Close",
      pages: "Pages", prev: "Previous page", next: "Next page", pageN: (i) => `Page ${i}`,
      open: "Open", openApp: (n) => `Open ${n}`, isNew: "new", updated: "updated", newIn: (v) => `New in ${v}`, repo: "Source code on GitHub",
      countAll: (n) => `${n} apps`, countSome: (k, n) => `${k} of ${n} apps`,
      loadError: "The list of apps could not be loaded. Please reload the page.",
      docTitle: "Web apps · Julie Toussaint", locale: "en-GB",
    },
    nl: {
      brand: "Web-apps", title: "Kies een app",
      lead: "Alles wat ik bouw en host, op één plek. Elke app werkt meteen in je browser, zonder installeren.",
      controls: "Zoeken en filteren", searchLabel: "Zoek een app", searchPh: "Zoek apps",
      category: "Categorie", langLabel: "Taal", all: "Alle", sortLabel: "Sorteren", sortRefined: "Meest verfijnd eerst", sortUpdated: "Laatst bijgewerkt", sortName: "Naam (A–Z)",
      empty: "Geen apps gevonden. Probeer een ander woord of kies", emptyAll: "Toon alles",
      footer: "Gebouwd en gehost op Cloudflare", close: "Sluiten",
      pages: "Pagina's", prev: "Vorige pagina", next: "Volgende pagina", pageN: (i) => `Pagina ${i}`,
      open: "Open", openApp: (n) => `Open ${n}`, isNew: "nieuw", updated: "bijgewerkt", newIn: (v) => `Nieuw in ${v}`, repo: "Broncode op GitHub",
      countAll: (n) => `${n} apps`, countSome: (k, n) => `${k} van ${n} apps`,
      loadError: "De lijst met apps kon niet geladen worden. Herlaad de pagina.",
      docTitle: "Web-apps · Julie Toussaint", locale: "nl-BE",
    },
  };
  const LANGS = Object.keys(UI);
  const store = {
    get() { try { return localStorage.getItem("portal-lang"); } catch { return null; } },
    set(v) { try { localStorage.setItem("portal-lang", v); } catch {} },
  };

  let apps = [], categories = {};
  const params = new URLSearchParams(location.search);
  const state = {
    q: "", cat: "all", sort: "refined", page: 0,
    lang: [params.get("lang"), store.get()].find((l) => LANGS.includes(l)) || "en",
  };
  const T = () => UI[state.lang];
  // a text in apps.json is a string or { en, nl }; English is the fallback
  const tx = (v) => (v && typeof v === "object" ? v[state.lang] ?? v.en ?? Object.values(v)[0] : v) || "";

  const fmtDate = (iso) => {
    if (!iso) return "";
    const d = new Date(iso + "T12:00:00");
    return isNaN(d) ? "" : d.toLocaleDateString(T().locale, { day: "numeric", month: "short", year: "numeric" });
  };
  const norm = (s) => (s || "").toString().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const catLabel = (c) => tx(categories[c]) || (c ? c[0].toUpperCase() + c.slice(1) : "");
  const isNew = (a) => a.new === true || (a.updated && (Date.now() - new Date(a.updated + "T12:00:00")) / 864e5 <= 7);

  const el = (tag, props = {}, ...kids) => {
    const n = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (k === "class") n.className = v;
      else if (k === "text") n.textContent = v;
      else if (v !== undefined && v !== null && v !== false) n.setAttribute(k, v);
    }
    for (const k of kids.flat()) if (k) n.append(k);
    return n;
  };

  // ---------- Static texts ----------
  function applyLang() {
    const t = T();
    document.documentElement.lang = state.lang;
    document.title = t.docTitle;
    document.querySelectorAll("[data-i18n]").forEach((n) => { n.textContent = t[n.dataset.i18n]; });
    document.querySelectorAll("[data-i18n-ph]").forEach((n) => { n.placeholder = t[n.dataset.i18nPh]; });
    document.querySelectorAll("[data-i18n-label]").forEach((n) => n.setAttribute("aria-label", t[n.dataset.i18nLabel]));
    document.querySelectorAll("[data-lang]").forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.lang === state.lang)));
    $(".lang").dataset.active = state.lang;   // moves the sliding rainbow pill
  }
  document.querySelectorAll("[data-lang]").forEach((b) => b.addEventListener("click", () => {
    if (state.lang === b.dataset.lang) return;
    state.lang = b.dataset.lang; store.set(state.lang);
    applyLang(); paintSort(); update();
    // on a phone the button just used makes way for the other one: keep the keyboard focus there
    if (!b.checkVisibility()) document.querySelector('[data-lang][aria-pressed="false"]').focus({ preventScroll: true });
    const slug = location.hash.slice(1);
    if (dlg.open && slug) openApp(slug, false);
  }));

  // ---------- Cards ----------
  // ---------- Banner slideshow ----------
  // An app with `slides` in apps.json shows its banner and those extra banners in turn. Every card switches on one
  // shared clock (no per-card offsets, like the rainbow borders). The clock pauses while the pointer is over the
  // grid or a dialog is open, when the tab is hidden, and never runs with reduced motion (WCAG 2.2.2).
  // How long each slide stays: the first banner (meet the app) longest, the third (built and tested) shortest.
  const SLIDE_MS = [8000, 6000, 4000];
  let slideN = 0, slidePaused = false;
  // a small card (or a phone) gets the 640 px version from img/s/ (scripts/small-images.mjs); the browser picks by card size and pixel density
  const smallOf = (src) => (/^img\/[^/]+\.webp(\?|$)/.test(src) ? src.replace("img/", "img/s/") : "");
  function loadSlide(img) {
    if (img.dataset.src && smallOf(img.dataset.src)) {
      img.sizes = (img.closest('[role="listitem"]')?.style.getPropertyValue("--bw")) || "300px";
      img.srcset = `${smallOf(img.dataset.src)} 640w, ${img.dataset.src} 1200w`;
    }
    if (img.dataset.src) { img.src = img.dataset.src; delete img.dataset.src; }
  }
  function paintSlide(m) {
    const imgs = m.querySelectorAll("img.slide");
    if (!imgs.length) return;
    const k = slideN % imgs.length;
    loadSlide(imgs[k]);
    // the next banner is fetched a few seconds before its turn, so a visit only downloads what it gets to show
    if (imgs.length > 1 && !reduce.matches) setTimeout(() => loadSlide(imgs[(k + 1) % imgs.length]), 3000);
    imgs.forEach((im, i) => im.classList.toggle("on", i === k));
    m.querySelectorAll(".slide-dots i").forEach((d, i) => { d.classList.toggle("on", i === k); d.hidden = i >= imgs.length; });
  }
  const paintSlides = () => grid.querySelectorAll(".card__media.slides").forEach(paintSlide);
  (function nextSlide() {
    setTimeout(() => {
      if (!(slidePaused || dlg.open || document.hidden || reduce.matches)) { slideN++; paintSlides(); }
      nextSlide();
    }, SLIDE_MS[slideN % SLIDE_MS.length]);
  })();
  // only a mouse pauses it: a tap on a phone fires pointerenter too, and must not freeze the slideshow
  grid.addEventListener("pointerenter", (e) => { if (e.pointerType === "mouse") slidePaused = true; });
  grid.addEventListener("pointerleave", () => { slidePaused = false; });
  // the banner the card shows right now (the dialog opens with the same one, so the morph matches)
  function shownImage(a) {
    const list = [a.image, ...(a.slides || [])].filter(Boolean);
    return list[slideN % list.length];
  }

  // A low card trims the banner's height. Most covers carry their name at the top, so the trim comes off the bottom;
  // `focus: "bottom"` in apps.json turns that round for a cover with its name at the bottom.
  const coverClass = (a) => (a.focus === "bottom" ? "cover cover--low" : "cover");
  function media(a, cls) {
    const wrap = el("div", { class: cls });
    const list = [a.image, ...(a.slides || [])].filter(Boolean);
    if (list.length > 1) {
      wrap.classList.add("slides");
      list.forEach((src, i) => {
        const img = el("img", { "data-src": src, alt: "", width: 1200, height: 630, class: i ? "slide" : "slide " + coverClass(a) });
        img.addEventListener("error", () => { img.remove(); paintSlide(wrap); }, { once: true });
        wrap.append(img);
      });
      wrap.append(el("div", { class: "slide-dots", "aria-hidden": "true" }, ...list.map(() => el("i"))));
    } else if (a.image) {
      const img = el("img", { src: a.image, alt: "", width: 1200, height: 630, class: coverClass(a) });
      img.addEventListener("error", () => img.replaceWith(el("div", { class: "card__ph", text: a.emoji || "▦" })), { once: true });
      wrap.append(img);
    } else wrap.append(el("div", { class: "card__ph", text: a.emoji || "▦" }));
    return wrap;
  }

  function metaLine(a) {
    const parts = [catLabel(a.category), a.version, a.updated && `${T().updated} ${fmtDate(a.updated)}`].filter(Boolean);
    return el("p", { class: "meta", text: parts.join(" · ") });
  }

  // All rainbow borders share one clock: a new element starts its rotation at the same angle as
  // everything already on screen (negative delay = current time within one turn).
  const SPIN = 7;
  const sync = () => `-${((performance.now() / 1000) % SPIN).toFixed(3)}s`;
  const ARROW = '<svg class="ic" viewBox="0 0 20 20" aria-hidden="true"><path d="M6 14 14 6M7.5 6H14v6.5"/></svg>';
  function card(a, i) {
    // a real link, so search engines can follow it and Ctrl+click opens the app; a plain click opens the details
    const titleBtn = el("a", { href: a.url, role: "button", "aria-haspopup": "dialog", text: a.name });
    titleBtn.addEventListener("click", (e) => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault(); openApp(a.slug);
    });
    titleBtn.addEventListener("keydown", (e) => { if (e.key === " ") { e.preventDefault(); openApp(a.slug); } });
    // the ring is a rotating gradient layer (GPU transform), not repainted gradients; all on one shared clock
    const art = el("article", { class: "card", "data-slug": a.slug, style: `--delay:${sync()}` },
      el("div", { class: "card__ring", "aria-hidden": "true" }, el("i")),
      media(a, "card__media"),
      el("div", { class: "card__bar" },
        el("h2", { class: "card__title" }, titleBtn, isNew(a) && el("span", { class: "dot-new", title: T().isNew }, el("span", { class: "sr", text: T().isNew }))),
        a.version && el("span", { class: "tag", text: a.version })
      ),
      // shown only when the card's cell is too far off the banner shape: fills the rest of the cell
      el("div", { class: "card__info" },
        el("p", { class: "card__name", "aria-hidden": "true" }, el("span", { text: a.name }), a.version && el("span", { class: "tag", text: a.version })),
        el("p", { class: "card__sum", text: tx(a.summary) }),
        // more detail only when the panel has room for it (container queries in style.css)
        tx(a.whatsNew) && el("p", { class: "card__new" }, el("b", { text: a.version ? T().newIn(a.version) : T().isNew }), " ", tx(a.whatsNew)),
        tx(a.tests) && el("p", { class: "card__tests", text: "✓ " + tx(a.tests) }),
        a.tags?.length && el("p", { class: "card__tags" }, ...a.tags.slice(0, 5).map((t) => el("span", { text: tx(t) }))))
    );
    // the whole card (banner included) opens the details; the title button stays for keyboard users
    art.addEventListener("click", (e) => { if (!e.target.closest(".card__title a")) openApp(a.slug); });
    return el("div", { role: "listitem" }, art);
  }

  // search matches both languages, so a Dutch word still finds the app while reading English
  const allText = (v) => (v && typeof v === "object" ? Object.values(v) : [v]);
  function matches(a) {
    if (state.cat !== "all" && a.category !== state.cat) return false;
    if (!state.q) return true;
    const hay = norm([a.name, a.summary, a.details, categories[a.category], a.category, ...(a.tags || [])].flatMap(allText).join(" "));
    return norm(state.q).split(/\s+/).filter(Boolean).every((w) => hay.includes(w));
  }

  function sorted(list) {
    const byName = (x, y) => x.name.localeCompare(y.name, state.lang);
    // pinned apps (the portfolio, the centrepiece) always come first, whatever the sort
    const byPin = (x, y) => (y.pinned === true) - (x.pinned === true);
    // most refined first: every version is a round of refinement; equal versions go by how much is tested
    // effort stands in for the version number when one version holds the work of many
    const version = (a) => a.effort || parseInt((a.version || "").replace(/^v/i, ""), 10) || 0;
    const tested = (a) => (String(allText(a.tests)[0] || "").match(/\d+/g) || []).reduce((t, n) => t + +n, 0);
    if (state.sort === "refined") return [...list].sort((x, y) => byPin(x, y) || version(y) - version(x) || tested(y) - tested(x) || byName(x, y));
    if (state.sort === "name") return [...list].sort((x, y) => byPin(x, y) || byName(x, y));
    return [...list].sort((x, y) =>
      byPin(x, y) || (y.featured === true) - (x.featured === true) || (y.updated || "").localeCompare(x.updated || "") || byName(x, y));
  }

  let picked = null;   // the chip that was just clicked gets a one-off lock-on pulse
  function renderCats() {
    const counts = apps.reduce((m, a) => ((m[a.category] = (m[a.category] || 0) + 1), m), {});
    // order from apps.json, unknown categories at the end
    const keys = [...new Set([...Object.keys(categories), ...Object.keys(counts)])].filter((k) => counts[k]);
    const entries = [["all", T().all, apps.length], ...keys.map((k) => [k, catLabel(k), counts[k]])];
    cats.replaceChildren(...entries.map(([key, label, n]) => {
      const b = el("button", { type: "button", class: "chip" + (picked === key ? " pick" : ""), "aria-pressed": String(state.cat === key), style: `--delay:${sync()}` },
        label, el("span", { class: "chip__n", text: n }));
      b.addEventListener("click", () => {
        if (state.cat === key) return;
        state.cat = key; state.page = 0; picked = key; motion = { type: "flip" }; update(); picked = null;
      });
      return b;
    }));
    // the chosen chip is never left half hidden at an edge (a shared link, or a tap on a chip that was cut off)
    const on = cats.querySelector('[aria-pressed="true"]'), pad = 40;
    if (on) {
      const l = on.offsetLeft - cats.offsetLeft, r = l + on.offsetWidth;
      if (l - pad < cats.scrollLeft) cats.scrollLeft = l - pad;
      else if (r + pad > cats.scrollLeft + cats.clientWidth) cats.scrollLeft = r + pad - cats.clientWidth;
    }
    chipEdges();
  }

  // fade the chip row at an edge that has more chips behind it
  function chipEdges() {
    const max = cats.scrollWidth - cats.clientWidth;
    const atStart = cats.scrollLeft <= 2, atEnd = cats.scrollLeft >= max - 2;
    cats.dataset.more = max <= 2 ? "" : atStart ? "end" : atEnd ? "start" : "both";
  }
  cats.addEventListener("scroll", chipEdges, { passive: true });
  new ResizeObserver(chipEdges).observe(cats);

  // ---------- Layout: rows of banner-shaped cards that fill the screen ----------
  // Every card keeps the exact banner shape (1200×630). Apps are split into rows; each row is as wide as
  // the screen allows, rows with fewer apps (at the top: newest first) get bigger cards. Of all ways to
  // split them, the one that covers the most of the screen wins. If the apps cannot all fit with cards of
  // at least MIN_W wide, the rest goes to further pages.
  const stage = $("#stage"), pager = $("#pager"), dots = $("#dots"), prev = $("#prev"), next = $("#next");
  const main = $(".main"), coarse = matchMedia("(pointer: coarse)");
  // bottom bar (taller on touch) + the gap above it, only shown when there are pages
  const barSpace = () => (coarse.matches ? 44 : 38) + (parseFloat(getComputedStyle(main).rowGap) || 16);
  const GAP = 16, RATIO = 1200 / 630;
  let layout = { per: 1 };

  // The cards always tile the whole stage: every row is full width and the rows share the full height. A card
  // cell that is a little off the banner shape crops the banner slightly (at most CROP_W of its width or CROP_H of
  // its height, which stays inside the banners' margins); a cell that is further off shows the banner whole and
  // fills the rest with an info panel (below it, or beside it). Of all splits into rows (fewer cards on top), the
  // one that shows the most banner wins.
  // An info panel beside the banner narrower than SIDE_MIN has no room for the name, so such a split counts as a poor fit.
  const CROP_W = 0.08, CROP_H = 0.13, SIDE_MIN = 150;
  // max = most cards in a row, rows = most rows: without those limits 60 apps have about a million splits
  function partitions(n, min = 1, max = n, rows = n) {
    if (!n) return [[]];
    if (max * rows < n) return [];
    const out = [];
    for (let k = min; k <= Math.min(n, max); k++) for (const p of partitions(n - k, k, max, rows - 1)) out.push([k, ...p]);
    return out;
  }
  function fitCell(cw, ch) {
    const r = cw / ch;
    if (r >= RATIO * (1 - CROP_W) && r <= RATIO / (1 - CROP_H)) return { mode: "fill", bw: cw, bh: ch, shown: cw * ch };
    if (r < RATIO) { const bh = cw / RATIO; return { mode: "below", bw: cw, bh, shown: cw * bh }; }
    const bw = ch * RATIO; return { mode: "beside", bw, bh: ch, shown: bw * ch };
  }
  function arrange(count, w, h, minW = 0) {
    let best = null, any = null;
    // no more cards per row, and no more rows, than cards of at least minW can have
    const maxCols = minW ? Math.max(1, Math.floor((w + GAP) / (minW + GAP))) : count;
    const maxRows = minW ? Math.max(1, Math.floor((h + GAP) / ((minW * (1 - CROP_H)) / RATIO + GAP))) : count;
    for (const rows of partitions(count, 1, maxCols, maxRows)) {
      const R = rows.length, H = h - GAP * (R - 1);
      if (H <= 0) continue;
      const cellW = rows.map((c) => (w - GAP * (c - 1)) / c);
      const natural = cellW.map((cw) => cw / RATIO);
      const f = H / natural.reduce((t, x) => t + x, 0);              // stretch (or squeeze) every row by the same factor
      const cells = rows.map((c, i) => ({ cw: cellW[i], ch: natural[i] * f, ...fitCell(cellW[i], natural[i] * f) }));
      if (cells.some((x) => x.ch < 40)) continue;
      const shown = rows.reduce((t, c, i) => t + c * cells[i].shown, 0);
      const plan = { rows, cells, shown, minW: Math.min(...cells.map((x) => x.bw)) };
      if (!any || shown > any.shown + 1) any = plan;
      // cards smaller than minW only when no split can avoid it (perPage then moves apps to a next page)
      plan.ok = plan.minW >= minW && !cells.some((x) => x.mode === "beside" && x.cw - x.bw < SIDE_MIN);
      if (plan.ok && (!best || shown > best.shown + 1)) best = plan;
    }
    return best || any;
  }

  function stageSize(paged) {
    const hFull = stage.clientHeight + (main.classList.contains("main--paged") ? barSpace() : 0);
    return { w: stage.clientWidth, h: paged ? hFull - barSpace() : hFull };
  }

  const minCard = () => (stage.clientWidth < 560 ? 130 : 200);
  // on a very wide screen the smallest cards grow along where that is possible (it never adds pages)
  const roomyCard = () => Math.max(minCard(), Math.min(420, stage.clientWidth * 0.09));
  function perPage(n) {
    const MIN_W = minCard();
    let { w, h } = stageSize(false);
    const fits = (k) => !!arrange(k, w, h, MIN_W)?.ok;
    if (fits(n)) return { per: n, paged: false };
    ({ w, h } = stageSize(true));
    let per = n - 1;
    while (per > 1 && !fits(per)) per--;
    return { per: Math.max(1, per), paged: true };
  }

  // several resize steps within one frame (dragging a window, turning a phone) cost one layout
  let resizing = 0;
  new ResizeObserver(() => { if (apps.length && !resizing) resizing = requestAnimationFrame(() => { resizing = 0; render(true); }); }).observe(stage);

  // resized = only the space changed: the cards that are there move and resize, with their banners, instead of being rebuilt
  function render(resized = false) {
    const list = sorted(apps.filter(matches));
    if (!stage.clientWidth) return;
    const keepFirst = state.page * layout.per;            // keep the first visible app on screen after a resize
    const { per, paged } = perPage(Math.max(1, list.length));
    if (per !== layout.per) state.page = Math.floor(keepFirst / per);
    layout = { per };
    main.classList.toggle("main--paged", paged);
    const pages = Math.max(1, Math.ceil(list.length / per));
    state.page = Math.min(Math.max(0, state.page), pages - 1);
    const start = state.page * per;
    const shown = list.slice(start, start + per);
    const { w, h } = stageSize(paged);
    const plan = shown.length ? [roomyCard(), minCard(), 0].map((m) => arrange(shown.length, w, h, m)).find((p, i) => p && (p.ok || i === 2)) : { rows: [], cells: [] };
    // a re-render while the load sequence is still running (resize, font swap) keeps the sequence going
    if (!motion && performance.now() - bootStart < BOOT_MS) motion = { type: "boot", resume: true };
    const motion0 = motion;
    const m = reduce.matches ? null : motion; motion = null;
    const before = m?.type === "flip" ? rects() : null;
    const old = resized && !m ? new Map([...grid.querySelectorAll('[role="listitem"]')].map((n) => [n.firstChild.dataset.slug, n])) : new Map();
    // same rows as before: only the sizes change, nothing moves in the page
    const sameRows = old.size > 0 && [...grid.children].map((r) => r.children.length).join() === plan.rows.join()
      && [...old.keys()].join() === shown.map((a) => a.slug).join();
    let k = 0;
    const rows = plan.rows.map((c, r) => {
      const cell = plan.cells[r], width = Math.floor(cell.cw), bw = Math.floor(cell.bw);
      const items = shown.slice(k, (k += c)).map((a, i) => {
        const kept = old.get(a.slug), item = kept || card(a, start + k - c + i);
        if (kept) {
          item.classList.remove("small", "large");
          item.firstChild.classList.remove("card--fill", "card--below", "card--beside", "card--slim", "card--sliver");
          item.querySelectorAll("img[srcset]").forEach((im) => { im.sizes = bw + "px"; });   // grown a lot: the browser fetches the large banner
          if (!sameRows) item.firstChild.style.setProperty("--delay", sync());   // a moved card starts its border again
        }
        item.style.setProperty("--cw", width + "px");
        item.style.setProperty("--ch", Math.floor(cell.ch) + "px");
        item.style.setProperty("--bw", bw + "px");
        item.style.setProperty("--bh", Math.floor(cell.bh) + "px");
        item.firstChild.classList.add("card--" + cell.mode);
        // a strip too low for the normal name: small name, or none when even that would be cut off
        const strip = cell.ch - cell.bh;
        if (cell.mode === "below" && strip < 46) item.firstChild.classList.add(strip < 16 ? "card--sliver" : "card--slim");
        if (bw < 250) item.classList.add("small");
        if (bw >= 520) item.classList.add("large");
        paintSlide(item.querySelector(".card__media"));   // start on the slide every other card shows now, at the size of this card
        return item;
      });
      return sameRows ? null : el("div", { class: "row", role: "presentation" }, items);
    });
    if (!sameRows) {
      const focus = document.activeElement?.closest?.("#grid .card")?.dataset.slug;
      grid.replaceChildren(...rows);
      if (focus && old.size) grid.querySelector(`.card[data-slug="${CSS.escape(focus)}"] .card__title a`)?.focus({ preventScroll: true });
    }
    empty.hidden = list.length > 0;
    count.textContent = list.length === apps.length ? String(apps.length).padStart(2, "0") : `${String(list.length).padStart(2, "0")} / ${String(apps.length).padStart(2, "0")}`;
    renderPager(pages);
    warmPages(list, start, per);
    // tell screen readers what changed after a filter, sort or page change (not on load or resize)
    if (motion0 && motion0.type !== "boot") {
      const n = list.length === apps.length ? T().countAll(apps.length) : T().countSome(list.length, apps.length);
      $("#status").textContent = pages > 1 ? `${n} · ${T().pageN(state.page + 1)} / ${pages}` : n;
    }
    if (m) play(m, before);
  }

  // the banners of the next and previous page are fetched and decoded in a quiet moment, so paging never shows empty cards
  const warm = new Map();
  let warming = 0;
  function warmPages(list, start, per) {
    clearTimeout(warming);
    if (navigator.connection?.saveData) return;
    warming = setTimeout(() => {
      const size = grid.querySelector('[role="listitem"]')?.style.getPropertyValue("--bw") || "300px";
      [...list.slice(start + per, start + 2 * per), ...list.slice(Math.max(0, start - per), start)].forEach((a) => {
        const src = shownImage(a);
        if (!src || warm.has(src)) return;
        const im = new Image();
        warm.set(src, im);
        if (smallOf(src)) { im.sizes = size; im.srcset = `${smallOf(src)} 640w, ${src} 1200w`; }
        im.src = src;
        im.decode().catch(() => {});
      });
    }, 900);
  }

  // ---------- Motion ----------
  // card centres before a re-render, so cards that stay on screen can glide from their old spot (FLIP)
  function rects() {
    const map = new Map();
    grid.querySelectorAll(".card").forEach((c) => map.set(c.dataset.slug, c.parentElement.getBoundingClientRect()));
    return map;
  }
  // All cards animate at the same moment (no stagger), so the whole overview is there at once.
  const BOOT_MS = 800;
  let bootStart = -1e9;
  function play(m, before) {
    const cards = [...grid.querySelectorAll(".card")];
    const done = (c) => c.addEventListener("animationend", (e) => {
      if (e.target === c && (e.animationName === "boot" || e.animationName === "slide")) c.classList.remove("boot", "slide");
    });
    if (m.type === "boot") {
      // every card powers on together; a re-render mid-way continues at the same point
      if (!m.resume) bootStart = performance.now();
      const d = -Math.round(performance.now() - bootStart);
      cards.forEach((c) => { c.style.setProperty("--d", d + "ms"); c.classList.add("boot"); done(c); });
    } else if (m.type === "page") {
      cards.forEach((c) => {
        c.style.setProperty("--d", "0ms");
        c.style.setProperty("--dx", m.dir * 56 + "px");
        c.classList.add("slide"); done(c);
      });
    } else if (m.type === "flip") {
      cards.forEach((c) => {
        const o = before.get(c.dataset.slug);
        if (!o) { c.style.setProperty("--d", "0ms"); c.classList.add("boot"); done(c); return; }
        const n = c.parentElement.getBoundingClientRect();
        const dx = o.left + o.width / 2 - (n.left + n.width / 2), dy = o.top + o.height / 2 - (n.top + n.height / 2);
        const s = o.width / n.width;
        if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(s - 1) < 0.01) return;
        c.animate([{ translate: `${dx}px ${dy}px`, scale: s }, { translate: "0 0", scale: 1 }],
          { duration: 560, easing: "cubic-bezier(.2,.8,.2,1)", fill: "backwards" });
      });
    }
  }

  // 3D tilt + glare toward the pointer (mouse/trackpad only)
  let tilted = null, tiltFrame = 0, tiltAt = null;
  grid.addEventListener("pointermove", (e) => {
    if (!finePointer.matches || reduce.matches) return;
    tiltAt = e;
    if (!tiltFrame) tiltFrame = requestAnimationFrame(tilt);   // a fast mouse reports many moves per frame
  });
  function tilt() {
    tiltFrame = 0;
    const e = tiltAt;
    if (!e) return;
    const c = e.target.closest(".card");
    if (c && !c.isConnected) return;
    if (tilted && tilted !== c) untilt();
    if (!c) return;
    const r = c.parentElement.getBoundingClientRect();   // untransformed box
    const x = Math.min(1, Math.max(0, (e.clientX - r.left) / r.width));
    const y = Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    c.classList.add("tilt"); tilted = c;
    c.style.setProperty("--ry", ((x - 0.5) * 9).toFixed(2) + "deg");
    c.style.setProperty("--rx", ((0.5 - y) * 7).toFixed(2) + "deg");
    const m = c.querySelector(".card__media");
    m.style.setProperty("--mx", (x * 100).toFixed(1) + "%");
    m.style.setProperty("--my", (y * 100).toFixed(1) + "%");
  }
  function untilt() {
    tiltAt = null;
    if (!tilted) return;
    tilted.classList.remove("tilt");
    tilted.style.removeProperty("--rx"); tilted.style.removeProperty("--ry");
    tilted = null;
  }
  grid.addEventListener("pointerleave", untilt);

  // grid spotlight that follows the pointer across the background
  const bg = $(".bg");
  let spot = null;
  addEventListener("pointermove", (e) => {
    if (e.pointerType !== "mouse" || reduce.matches) return;
    const run = !spot;
    spot = [e.clientX, e.clientY];
    if (run) requestAnimationFrame(() => {
      bg.style.setProperty("--px", spot[0] + "px"); bg.style.setProperty("--py", spot[1] + "px"); spot = null;
    });
  }, { passive: true });
  document.documentElement.addEventListener("pointerleave", () => { bg.style.removeProperty("--px"); bg.style.removeProperty("--py"); });

  function renderPager(pages) {
    pager.hidden = pages <= 1;
    prev.disabled = state.page === 0;
    next.disabled = state.page >= pages - 1;
    if (pages > 9) {
      dots.replaceChildren(el("span", { class: "pager__num", text: `${state.page + 1} / ${pages}` }));
      return;
    }
    dots.replaceChildren(...Array.from({ length: pages }, (_, i) => {
      const d = el("button", { type: "button", class: "pager__dot", "aria-label": T().pageN(i + 1), "aria-current": i === state.page ? "page" : null });
      d.addEventListener("click", () => goPage(i));
      return d;
    }));
  }
  // the current page leaves against the direction of travel, then the new one slides in
  let leaving = null;
  function goPage(i) {
    const pages = Math.max(1, Math.ceil(apps.filter(matches).length / layout.per));
    const p = Math.min(Math.max(0, i), pages - 1);
    if (p === state.page) return;
    const dir = p > state.page ? 1 : -1;
    state.page = p;
    const show = () => { motion = { type: "page", dir }; render(); };
    if (leaving) { leaving.cancel(); leaving = null; show(); return; }   // pressed again mid-way: skip the exit
    if (reduce.matches || !grid.children.length) { show(); return; }
    const out = grid.animate([{ translate: "0 0", opacity: 1 }, { translate: `${-dir * 44}px 0`, opacity: 0 }],
      { duration: 170, easing: "cubic-bezier(.5,0,.75,0)", fill: "forwards" });
    leaving = out;
    out.finished.then(() => { if (leaving !== out) return; leaving = null; show(); out.cancel(); }, () => {});
  }
  prev.addEventListener("click", () => goPage(state.page - 1));
  next.addEventListener("click", () => goPage(state.page + 1));

  // swipe on touch screens
  let sx = null, sy = null;
  stage.addEventListener("pointerdown", (e) => { if (e.pointerType === "touch") { sx = e.clientX; sy = e.clientY; } });
  stage.addEventListener("pointerup", (e) => {
    if (sx === null) return;
    const dx = e.clientX - sx, dy = e.clientY - sy; sx = null;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) goPage(state.page + (dx < 0 ? 1 : -1));
  });
  stage.addEventListener("pointercancel", () => { sx = null; });
  // mouse wheel / trackpad pages instead of scrolling
  let wheelAcc = 0, wheelLock = 0;
  stage.addEventListener("wheel", (e) => {
    if (pager.hidden) return;
    e.preventDefault();
    const now = Date.now();
    if (now < wheelLock) return;
    wheelAcc += Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX;
    if (Math.abs(wheelAcc) >= 60) { goPage(state.page + Math.sign(wheelAcc)); wheelAcc = 0; wheelLock = now + 450; }
  }, { passive: false });

  function syncUrl() {
    const p = new URLSearchParams();
    if (state.q) p.set("q", state.q);
    if (state.cat !== "all") p.set("cat", state.cat);
    if (state.sort !== "refined") p.set("sort", state.sort);
    if (state.lang !== "en") p.set("lang", state.lang);
    const s = p.toString();
    history.replaceState(null, "", (s ? "?" + s : location.pathname) + location.hash);
  }

  function update() { renderCats(); render(); syncUrl(); }

  // ---------- Detail dialog ----------
  function openApp(slug, push = true) {
    const a = apps.find((x) => x.slug === slug);
    if (!a) return;
    const img = $("#dlg-img");
    // until the large banner is in, the dialog shows the version the card already has
    const seen = grid.querySelector(`.card[data-slug="${CSS.escape(slug)}"] img.on`)?.currentSrc;
    $(".dlg__media").style.background = seen ? `center / cover url("${seen}")` : "";
    img.hidden = !a.image; if (a.image) { img.src = shownImage(a); img.className = shownImage(a) === a.image ? coverClass(a) : ""; }
    $("#dlg-meta").textContent = metaLine(a).textContent;
    $("#dlg-title").textContent = a.name;
    $("#dlg-summary").textContent = tx(a.summary);
    const news = tx(a.whatsNew);
    $("#dlg-new").hidden = !news;
    $("#dlg-new-label").textContent = a.version ? T().newIn(a.version) : T().isNew;
    $("#dlg-new-text").textContent = news;
    const tests = tx(a.tests);
    $("#dlg-tests").hidden = !tests;
    $("#dlg-tests-text").textContent = tests;
    const repo = $("#dlg-repo");
    repo.hidden = !/^https:\/\/github\.com\//.test(a.repo || "");
    if (!repo.hidden) { repo.href = a.repo; repo.title = T().repo; }
    $("#dlg-tags").replaceChildren(...(a.tags || []).map((t) => el("li", { text: tx(t) })));
    $("#dlg-open").href = a.url;
    $("#dlg-open").style.setProperty("--app", /^#[0-9a-f]{6}$/i.test(a.color || "") ? a.color : "#3db4ff");
    $("#dlg-open").innerHTML = ""; $("#dlg-open").append(T().openApp(a.name)); $("#dlg-open").insertAdjacentHTML("beforeend", ARROW);
    if (push && location.hash !== "#" + slug) history.pushState(null, "", "#" + slug);
    dlgSlug = slug;
    if (!dlg.open || dlg.classList.contains("closing")) showDlg();
  }

  // The dialog grows out of the card that was clicked (its banner morphs into the dialog's banner) and shrinks
  // back into it on close. Without a card on screen it powers on like the cards do.
  // Two animations on the dialog: "move" (where the box is) and "clip" (how much of it shows). From a card, the banner
  // first travels and grows into place, and the details panel unfolds under it a beat later.
  let dlgSlug = null, dlgAnims = [];
  function dlgPlan() {
    const d = dlg.getBoundingClientRect();
    const media = $(".dlg__media"), mh = media.offsetParent ? media.offsetHeight : 0;
    const card = dlgSlug && grid.querySelector(`.card[data-slug="${CSS.escape(dlgSlug)}"]`);
    const open = "inset(-140px round 20px)";
    if (card && mh) {
      const c = card.parentElement.getBoundingClientRect(), s = c.width / d.width;
      return {
        move: [{ transformOrigin: "0 0", transform: `translate(${c.left - d.left}px, ${c.top - d.top}px) scale(${s})` },
               { transformOrigin: "0 0", transform: "none" }],
        clip: [{ clipPath: `inset(0 0 ${Math.max(0, d.height - mh - 3)}px 0 round ${(16 / s).toFixed(1)}px)` },
               { clipPath: open }],
      };
    }
    return {
      move: [{ transform: "scale(.97)", filter: "brightness(2.2)" }, { transform: "none", filter: "brightness(1)" }],
      clip: [{ clipPath: "inset(49.5% 0 49.5% 0 round 20px)" }, { clipPath: open }],
    };
  }
  function stopDlgAnims() { dlgAnims.forEach((a) => a.cancel()); dlgAnims = []; }
  function showDlg() {
    stopDlgAnims();
    dlg.classList.remove("closing");
    if (!dlg.open) { dlg.style.setProperty("--delay", sync()); dlg.showModal(); document.body.classList.add("still"); }
    if (reduce.matches) return;
    dlg.classList.add("opening");
    const p = dlgPlan(), ease = "cubic-bezier(.2,.8,.2,1)";
    dlgAnims = [
      dlg.animate(p.move, { duration: 520, easing: ease }),
      dlg.animate(p.clip, { duration: 440, delay: 170, easing: ease, fill: "backwards" }),
    ];
    Promise.all(dlgAnims.map((a) => a.finished)).then(() => dlg.classList.remove("opening"), () => {});
  }
  function closeDlg() {
    if (!dlg.open || dlg.classList.contains("closing")) return;
    if (reduce.matches) { dlg.close(); return; }
    stopDlgAnims();
    dlg.classList.remove("opening"); dlg.classList.add("closing");
    const p = dlgPlan(), ease = "cubic-bezier(.4,0,.2,1)";
    dlgAnims = [
      dlg.animate(p.clip.reverse(), { duration: 220, easing: ease, fill: "forwards" }),
      dlg.animate(p.move.reverse(), { duration: 340, delay: 90, easing: ease, fill: "forwards" }),
    ];
    const all = dlgAnims;
    Promise.all(all.map((a) => a.finished)).then(() => { dlg.close(); all.forEach((a) => a.cancel()); }, () => {});
  }
  dlg.addEventListener("cancel", (e) => { e.preventDefault(); closeDlg(); });   // Esc animates too
  dlg.addEventListener("close", () => {
    dlg.classList.remove("closing", "opening"); document.body.classList.remove("still");
    if (location.hash) history.pushState(null, "", location.pathname + location.search);
  });
  dlg.addEventListener("click", (e) => { if (e.target === dlg) closeDlg(); }); // click on the backdrop
  $("#dlg-close").addEventListener("click", closeDlg);
  window.addEventListener("popstate", () => {
    const slug = location.hash.slice(1);
    if (slug) openApp(slug, false); else closeDlg();
  });

  // ---------- Controls ----------
  const SORTS = { refined: "sortRefined", updated: "sortUpdated", name: "sortName" };
  function paintSort() {
    sortBtn.dataset.sort = state.sort;
    sortBtn.dataset.i18nLabel = SORTS[state.sort];
    sortBtn.setAttribute("aria-label", T()[sortBtn.dataset.i18nLabel]);
    sortBtn.title = T()[sortBtn.dataset.i18nLabel];
  }
  sortBtn.addEventListener("click", () => { const keys = Object.keys(SORTS); state.sort = keys[(keys.indexOf(state.sort) + 1) % keys.length]; state.page = 0; paintSort(); motion = { type: "flip" }; render(); syncUrl(); });
  $("#reset").addEventListener("click", () => { state.q = ""; state.cat = "all"; state.page = 0; motion = { type: "flip" }; update(); });
  document.addEventListener("keydown", (e) => {
    const typing = /^(INPUT|SELECT|TEXTAREA)$/.test(document.activeElement?.tagName);
    if (!dlg.open && !typing) {
      if (e.key === "ArrowRight" || e.key === "PageDown") { e.preventDefault(); goPage(state.page + 1); }
      if (e.key === "ArrowLeft" || e.key === "PageUp") { e.preventDefault(); goPage(state.page - 1); }
    }
  });

  // ---------- Load ----------
  applyLang();
  (window.appsJson || fetch("apps.json", { cache: "no-cache" }))   // started in the head of index.html
    .then((r) => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then((data) => {
      categories = data.categories || {};
      apps = (data.apps || []).filter((a) => a && a.slug && a.name && a.url);
      state.q = params.get("q") || "";
      state.cat = params.get("cat") || "all";
      state.sort = Object.hasOwn(SORTS, params.get("sort") || "") ? params.get("sort") : "refined"; paintSort();
      if (state.cat !== "all" && !apps.some((a) => a.category === state.cat)) state.cat = "all";
      motion = { type: "boot" };
      update();
      if (location.hash.length > 1) openApp(location.hash.slice(1), false);
    })
    .catch((e) => {
      console.error(e);
      main.classList.add("main--paged"); pager.hidden = true;   // the bar with this message only shows on a paged page
      count.textContent = T().loadError;
    });
})();
