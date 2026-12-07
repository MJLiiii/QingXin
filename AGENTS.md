# AGENTS.md

This file provides guidance to coding agents (Claude Code and others) when working with code in this repository.

## What this is

情心 (QingXin) — a static, **no-backend** classical-Chinese poetry reading site. React 19 + TypeScript, built
with Vite 8 into a plain static `dist/`; Tailwind CSS v4 is there only because the glass components use its
utilities. The floating controls are [Liquid Glass UI](https://github.com/bilalgursen/liquid-glass) (MIT,
WebGL2 refraction of the real page behind them). The site is fully data-driven from the
[chinese-poetry](https://github.com/chinese-poetry/chinese-poetry) dataset (~78,660 poems: 全唐诗 + 宋词).
**No poem text is hardcoded in HTML** — the app pages are only header/footer + empty page containers;
everything else is `fetch`ed from `data/`.

**One design: app-style liquid glass.** The root `index.html` is the Vite entry (`src/main.tsx` → chrome in
`src/app/chrome.tsx`, renderers in `src/app/pages.tsx`, glass controls in `src/app/parts.tsx`, behaviour in
the plain-JS `src/lib/*.js`). The site once served two designs (Kyne at `kyne/`, liquid glass at
`liquidglass/`); `kyne/index.html` and `liquidglass/index.html` are now identical `noindex` redirect stubs that
`location.replace('../' + location.hash)`, so old shared links (including `#/…` routes and `?q=`) land on the
same page at the root — keep them (the build copies them into `dist/`). When a stub was reached from the site
root itself (same-origin referrer `…/` or `…/index.html`), the root is an old worker's cached chooser forwarding
`#/…` back, so the stub goes to `'../?'` instead (a URL no old cache holds); the root's `<head>` script strips
that empty `?` again. Keep both halves, or the two pages can bounce.

## Commands

Two `package.json`s: the root one is the front end (`npm install` at the root), `tools/package.json` is the
data/annotation tooling and the test runner.

- **Develop**: `npm run dev` → Vite on http://localhost:5173. Vite serves `data/` straight from the repo root
  (not watched — reload after editing a JSON). No service worker in dev (`src/main.tsx` registers it only in
  production builds).
- **Build**: `npm run build` = `tsc --noEmit` + `vite build` → `dist/`. The `qingxin-static-site` plugin in
  `vite.config.ts` then copies `data/` (skipping iCloud conflict copies), both redirect stubs and `.nojekyll`
  into `dist/`, and writes `dist/sw.js` from the root `sw.js` template (see below). `base: './'`: every URL is
  relative, so it works under `/QingXin/`.
- **Preview the build**: `npm run preview` = `node tools/server/serve.mjs dist` → http://localhost:8080
  (`PORT=…` to change; like Pages it 301s `/kyne` → `/kyne/` and serves a directory's `index.html`). The server
  refuses to start without `dist/index.html`. `.claude/launch.json` has both (`qingxin-dev`, `qingxin-dist`).
  Do NOT use `python -m http.server` — it crashes under the preview launcher (`os.getcwd`).

- **Check** (the closest thing to lint+tests — run after touching `src/lib/**`, `sw.js`, `tools/**` or `data/**`;
  run `npm run typecheck`/`build` after touching `src/app/**` or `vite.config.ts`):
  `npm run check` (= `cd tools && npm run check` = `node check.mjs`; needs Node ≥ 22.7: the tests and tools import
  the package.json-less `src/lib/*.js` modules and rely on module-syntax detection). It walks the tree and
  `node --check`s every `src/lib/**/*.js`, `sw.js` and `tools/**/*.mjs` (new or deleted files are picked up
  automatically; `node_modules/`, `.cache/` and iCloud conflict copies with a space+digit in the name are skipped),
  runs the unit tests (`node --test 'tests/*.test.mjs'` — a glob, because Node 24 treats a directory argument as one
  test file: search ranking + line search in `search-core.test.mjs`, shared HTML helpers + utils in
  `templates.test.mjs`, the content fragments in `glass-templates.test.mjs`, the `sw.js` template, the build
  plugin's copy list and redirect-stub parity in `shell.test.mjs`, the two 夜读 token blocks in
  `glass-css.test.mjs`, the annotation matcher/parsers in `annotate-lib.test.mjs` + `gushiwen-parse.test.mjs`,
  the poem-page parts, 今日一诗 pick and weather pool in `pages.test.mjs`, the route keys in `router.test.mjs`, the
  weather-code mapping in `weather.test.mjs`, the weather lexicon in `weather-tags.test.mjs`, the id/bucket/shard
  formulas against `data/manifest.json` plus the argv/readJson helpers in `ids.test.mjs`, the sun math and 夜读
  rules in `daylight.test.mjs`, the inline copies of those rules in the `index.html` head script and the redirect
  stubs (run in `node:vm`, compared with `themeFor` point by point) in `theme-script.test.mjs`, the tzdata parser in
  `tzdata.test.mjs`), then
  runs `node data/validate.mjs`, a read-only data-consistency audit (manifest counts vs search/index
  rows, id→shard round-trip for every poem, author slug→bucket hits, annotation shape + `source` rules,
  `featured.json` rows vs search/index (missing or empty = error, the home page fetches it directly),
  `lines.json` rows vs annotations and poem text, `weather.json` shape/tags/ids vs `featured.json`,
  `timezones.json` shape and coordinate ranges (≥ 400 names; Asia/Shanghai and the legacy Asia/Calcutta must be there),
  `manifest.subChunkSize`/`pageSize` vs the `data.js` constants;
  exits 1 on any error; warnings only for annotated poems not yet in `lines.json`, a missing `lines.json`,
  `weather.json` or `timezones.json`, a `weather.json` that no longer matches the lexicon, time zones Node's ICU
  reports that `timezones.json` lacks, and the poem-shard coverage estimate). `npm run validate` / `npm run featured` /
  `npm run timezones` (in `tools/`) run the validator / `build-featured.mjs` / `build-timezones.mjs` alone.

- **Regenerate the data** (only when refreshing/rebuilding `data/**`):
  ```bash
  git clone --depth 1 https://github.com/chinese-poetry/chinese-poetry ../chinese-poetry-src
  cd tools && npm install && node data/prep.mjs --src ../../chinese-poetry-src && node data/build-featured.mjs
  ```
  `prep.mjs` deletes `featured.json`, `lines.json` and `weather.json` (they are derived by `build-featured.mjs` and would
  otherwise keep stale position-based ids) and does **not** rebuild them, so `build-featured.mjs` must follow —
  until it does the home page 404s and `npm run check` errors. `--include-song-shi` is not implemented:
  passing it exits 1 (宋诗 ~255k was never wired up).

- **Refresh the timezone table** (only to pick up a newer tzdata): `cd tools && npm run timezones` rewrites
  `data/timezones.json` from `/usr/share/zoneinfo` (`zone.tab` + `zone1970.tab` coordinates, `tzdata.zi` links) or
  from `--zoneinfo <dir>` (an IANA source tree, links in `backward` etc.); a zoneinfo without link data (macOS) is
  refused, since the legacy names V8 reports (Asia/Calcutta, Asia/Saigon, Europe/Kiev…) would be missing.
  `prep.mjs` leaves the file alone.

- **Fetch annotations** (optional, only when expanding 注释/译文/赏析/创作背景 coverage):
  `cd tools && node annotations/annotate-scrape.mjs <backfill|expand|id|authors …>` scrapes 古诗文网;
  `node annotations/crawl-all-authors.mjs [--pause 30] [--workers N]` is the long-running driver that
  crawls every eligible author with a pause between each — `--workers` runs N authors concurrently
  (child processes off one shared queue, each keeping its own 2.5s throttle, per-worker
  `scrape-report-w<k>.json`; a block on any worker pauses all of them for 60 min; keep N ≤ 3)
  (resumable; `touch tools/.cache/annotate/STOP` to stop gracefully after the current author)
  (see the web-scraped-annotations note under Conventions). Long, polite (2.5s/request), and
  fully resumable via `tools/.cache/`. Start with `--dry-run`/`--limit`.

## Architecture

**Three-layer static data model** (all produced by `tools/data/prep.mjs`, committed under `data/`):
1. `data/index/page-*.json` — lightweight paginated browse index (500/page): id, title,
   author, dynasty, kind, excerpt. Also `data/search.json` (compact `[id,title,author]` for
   global search) and `data/manifest.json` (counts/pagination).
2. `data/poems/<chunk>-<sub>.json` — **read-only** full 原文 detail, **100 poems/file**
   (each 1000-poem id-block is split into ten 100-poem sub-files so one poem view fetches ~40KB,
   not a ~470KB whole chunk; `flushChunk()` in `tools/data/prep.mjs` writes them).
3. `data/annotations/<id>.json` — **hand-editable** overlay carrying 注释/译文/赏析/创作背景.
   Plus `data/authors/bucket-<000..255>.json` (author records `{slug: {bio, up to 50 works, …}}`,
   bundled into 256 hash-shards by `prep.mjs` — `loadAuthor` resolves `slug`→bucket with the same `authorBucket()`),
   `data/authors-index.json`
   (all poets sorted by output, for the 诗人 browse page), `data/about.json` (关于 page copy),
   `data/featured.json` (home-page pool: index rows of the ~3,200 poems whose annotation has
   赏析 + 注释/译文) and `data/lines.json` (`[[id, text]]` body text of every non-AI annotated poem,
   identical (author, text) siblings collapsed — the corpus for 名句 line search) and `data/weather.json`
   (`{tags: {rain|snow|fog|wind|cloud|clear|moon|cold|heat: [featured id, …]}}`, the weather sub-pools of the
   home page, tagged by the keyword lexicon in `tools/lib/weather-tags.mjs`). All three derived files
   come from `node tools/data/build-featured.mjs`; rerun it after coverage or lexicon changes. Separately,
   `data/timezones.json` (`{tzdata, zones: {name: [lat, lon]}}`, one compact line: 542 IANA zone names, legacy
   aliases included, → the zone's representative city from `zone.tab`, 0.1°; built by `tools/data/build-timezones.mjs`
   via `tools/lib/tzdata.mjs`, where a zone's own coordinates always beat a link) lets 夜读 follow the local sun.

**Poem IDs encode storage location:** `t<chunk>-<i>` (唐) / `c<chunk>-<i>` (宋词), where `i` is the
0–999 position within the id-block, resolves to `data/poems/<chunk>-<⌊i/100⌋>.json[i%100]` — no
lookup table. Ids are unchanged by the sub-file split, so annotations/index/search still key off them.
See `parseId()`/`loadPoem()` in `src/lib/data.js`. The flagship 水调歌头 is `c59-66`.

**Front end** (`src/`). `src/main.tsx` mounts the chrome once (`mountChrome()`), then `startRouter(RENDERERS)`
with `src/app/pages.tsx`'s map, then `initGlassUI()`, and registers `sw.js` in production builds only. The split:
`src/lib/*.js` are the plain-JS, React-free modules (router, data, search, reader, weather, daylight, content
templates) — the Node tests import them, so they must not touch `window`/`document`/`localStorage` at import
time; `src/app/*.tsx` is React (page structure and the glass controls); `src/components/liquid-glass/` is the
third-party kit, copied **verbatim** from bilalgursen/liquid-glass (commit 6dedc5d, MIT, `LICENSE` beside it) —
never edit it; customise through props, `className` and the `--glass-tint` CSS variable, and update it only by
re-copying the upstream folder.
- `router.js` — hash router: `#/home | #/list/:page | #/poem/:id | #/author/:slug | #/authors/:page
  | #/about`, plus an optional `?q=` live-search query → the renderer map passed to `startRouter(renderers)`
  (unknown routes fall back to home). `parseHash(hash, now)` is exported (no arguments = the current hash and
  today) so `tools/tests/router.test.mjs` can pin the render-cache keys. Navigation uses real
  `<a href="#/…" data-nav="…">` links (hrefs from `hashPath()`/`hrefFor()` in `utils.js`); one delegated
  click handler intercepts plain left clicks and lets modifier/middle clicks through (new tab). The same
  handler dispatches
  `data-action` (`shuffle` re-renders home at random; `copy/share/vertical/scale-up/scale-down/theme/
  gloss-all` go to `reader.js`) and `data-gloss` (note popover; Enter/Space/Escape via delegated keydown) —
  React components only have to put the attribute on their button.
  **Render cache:** the six `#page-<name>` containers stay in the DOM and `rendered[name]` holds the
  canonical route key each one shows, so Back to the same key only re-shows it (search box, results
  and DOM survive). A render is cached only on success; renderers call `ctx.noCache()` when they had
  to degrade (e.g. an annotation fetch failed with a non-404). **Stale renders:** every navigation
  bumps a sequence number — renderers must check `ctx.isCurrent()` right before mounting.
  **Scroll:** `history.scrollRestoration='manual'`; each history entry gets an id in `history.state.qx`
  — new entries scroll to top, Back/Forward restore the saved offset instantly (explicitly overriding
  the CSS `scroll-behavior: smooth`, which would otherwise drag the restored position). Renderers set
  titles with `ctx.setTitle(...)`; `show()` applies `document.title`, `hidden` and `aria-current` (on every
  `.site-nav__link[data-nav]`, via `NAV_OF`: home/list/authors/about, poem → list, author → authors), so
  cached re-shows are correct too. After each render it idle-preloads the JSON the next click will likely need.
- `src/app/mount.tsx` — `mount(host, tree)`: unmounts the container's previous React root, empties it, creates a
  fresh root and renders with `flushSync`, i.e. the same semantics as the old `host.innerHTML = …` (every render
  starts from fresh DOM, so the native listeners `wireLiveSearch`/`wirePager` attach are never doubled) and the DOM
  is ready when `mount` returns (renderers call `initPin`, `wireLiveSearch`, `focus()` right after). `html(markup)`
  wraps a string for `dangerouslySetInnerHTML`.
- `src/app/pages.tsx` — the six renderers, all `(param, ctx)` (`renderHome/renderList/renderPoem/renderAuthor/
  renderAuthors/renderAbout`). They fetch, check `ctx.isCurrent()`, then `mount()` a tree into `#page-<name>`.
  Content fragments stay HTML strings from the tested pure functions (`poemCard`/`hitCard`/`workCard`/`poetTile`/
  `metaChips`/`errorCard`/`proseBody`/`seal` in `glass-templates.js`, `notesHTML`/`poemParts().original` in
  `pages.js`, `emptyState` in `templates.js`) injected with `dangerouslySetInnerHTML` — so live search can keep
  replacing `#list-rows`/`#authors-rows` innerHTML. 诗集 paginates `LIST_PAGE_SIZE` (25, exported by `data.js` and
  shared with `preloadListPage()`; `manifest.pageSize` must be divisible by it) over the 500-row index files; 诗人
  lists all poets from `authors-index.json`. Home is two centred, stacked cards — the 今日一诗 hero (`featured.json`,
  `weather.json` when the weather is known, and that poem are loaded; see `weather.js` below) and the 寻章摘句
  search form (→ `#/list?q=`, plus hint links); 诗集/诗人 are card grids with the same search/pager wiring; the poem
  page is a two-column layout (`.poem-aside[data-pin]` with title, fact chips, the reading toolbar and the 原文 card;
  `.poem-main` with the AI note, segmented tabs and the author card; poems over 60 lines get `.poem-layout--long`,
  no `data-pin` and no 竖排 button; each 原文 line arrives from `poemParts()` wrapped in a block `.original__line`
  (hanging indent when it wraps) and the card gets `--line-chars`, the longest line's length, which sizes the
  stanza text to fit the card); the author page is a pinned profile card + bio + works grid; about is a card grid.
  Not-found poem/author pages use `errorCard()` (an h1 plus links to 诗集/诗人 and 首页).
- `src/app/parts.tsx` — the glass controls inside pages: `ReaderTools` (a `GlassButtonGroup` toolbar of
  `[data-action]` items 复制/分享/竖排/A−/A+ plus the `.reader-tools__status` live region `reader.js` flashes into),
  `PoemTabs`, `Pager` (a `GlassCard` keeping `#pager`/`#pager-input[data-route][max]`/`#pager-go` for
  `wirePager()`; `wireLiveSearch()` sets `#pager.hidden` while searching), `SearchBox` (a `GlassCard` with the
  same ids/aria as `templates.js searchBoxHTML()`; input events are bound natively by `wireLiveSearch`),
  `HeroCard` (a large `GlassCard`; 品读全文 is a tinted `GlassButton asChild` link, 换一首 a clear `GlassButton`
  with `data-action="shuffle"`) and `FindCard` (form `[data-find]`; its submit is handled by `glass-ui.js`).
  **Tabs (`PoemTabs`):** `role=tablist/tab/tabpanel`, roving tabindex, ←/→/Home/End, inside a sticky `GlassCard`
  (`.tabs`), with Liquid Glass's `GlassLens` as the first child of `.tabs__list` — the selected tab holds the
  `data-glass-highlight` pill (`.tabs__highlight`, colour `--seg-lens-bg`, which must be opaque or the lens
  covers the label) and the lens travels between tabs. Panels keep `class="tab-panel entry" data-section`
  (hidden panels stay in the DOM, so `openGloss` and `expandNotes` work unchanged). The initial tab is `prefs.tab`
  if that section has content, else the first non-empty one, else 注释 (`pickTab()`); fallbacks never overwrite
  the pref. A user's choice writes `prefs.tab` and the history entry (`history.state.qxTab`, via `rememberTab`), and
  a Back/Forward re-render prefers the latter so the restored scroll offset matches the panel; when the tab bar is
  stuck the new panel is scrolled under it. `reader.js`'s 查看全部注释 dispatches `qx:expand-notes` on the notes
  panel; `PoemTabs` listens on its group, switches to 注释 synchronously (without persisting) and focuses the panel.
- `src/app/chrome.tsx` — mounted once into `<header id="site-header">` and `<div id="site-tabbar">`: brand
  (`GlassButton asChild` link), the nav capsule (`GlassCard role=navigation`), the 夜读 button (`GlassButton`,
  `data-action="theme"`, `aria-pressed` written by `reader.js syncControls()`; pressed = a solid fill drawn by
  `.theme-btn[aria-pressed="true"]::after` above the glass), and the phone tab bar (`GlassCard`). Links that
  should get `aria-current` must be `.site-nav__link[data-nav]` (used by both the header nav and the tab bar; only
  one of the two is displayed at any width).
- `glass-ui.js` — delegated, React-independent behaviour: the home search submit (ignores the IME-confirm Enter),
  `rememberTab()`, and pinning — `initPin(host)` watches the page's `[data-pin]` column (ResizeObserver +
  `(min-width: 1200px)` + resize) and sets `data-pinned` (CSS makes it sticky) on wide screens; a column that
  fits the viewport sticks under the header (`--sticky-top`), a taller one gets an inline negative `top` so it
  scrolls until its bottom is in view (16 px above the viewport's bottom) and then sticks there, keeping the 原文
  on screen while the right column scrolls; a rAF scroll handler keeps an open popover on a pinned term (`repositionGloss()`, closes it if the term
  leaves the viewport) and toggles `.site-header[data-scrolled]`.
  It also re-measures every glass host (the kit's `glass-measure` event) 120 ms and 480 ms after `<html data-theme>`
  or the system colour scheme changes: the kit re-snapshots the page only on the frame of the change, while card and
  button colours are still mid-transition, and would otherwise keep the old theme's picture behind the glass.
- `pages.js` — data and wiring helpers the renderers share (no page layout): `wirePager()` (page-number
  input + 跳转 button: Enter or click, clamped to range); `wireLiveSearch()` — debounced,
  stale responses ignored, pager hidden while active, query written to `?q=` from the debounce (never per
  keystroke or during IME composition) and restored via `start(q)`, with loading/result status — and
  `wireSearch(host, entries, onQuery, { entry, hit })`, the 诗集 title/author/line search on top of it (诗人
  runs a name-only search through `wireLiveSearch` directly; both cap results at `SEARCH_LIMIT`, 120, exported by
  `search-core.js`); `pickFeatured()` — 今日一诗 is
  `data/featured.json` shuffled with `seededRandom('qingxin:' + localDateKey())` (stable for the local day;
  换一首 shuffles with `Math.random`; an optional third `salt` — the weather tag — joins the seed);
  `weatherPool(entries, weatherIndex, tags)` (the first tag with ≥ `WEATHER_MIN_POOL` featured poems, else null);
  `loadPoemData()`; `poemParts()` (the 原文 with note terms linked inside 词序 + 原文 via `glossLines()`, each line
  wrapped in a block `.original__line`, plus `longPoem` = more than 60 lines); `notesHTML(notes)`; `aiNotice()`.
- `glass-templates.js` — pure HTML content fragments (cards, `seal()` glyph avatars — first code point of the
  name, never the data's `seal` field, which is a lone surrogate for astral names — `metaChips`, `pageTitle`,
  `errorCard`, `proseBody`, `pickTab`).
- `reader.js` — browser-only reading layer: preferences in localStorage `qingxin:prefs`
  (`theme` + `themeUntil`, `scale`, `vertical`, `tab`; `readPrefs`/`writePrefs` merge, a key patched to
  `undefined` is deleted, and when `setItem` throws (private mode, site data blocked) the merged prefs live in
  memory for the session; an `open` key left by Kyne is ignored), the automatic 夜读 (`applyTheme()` writes or
  removes `<html data-theme>` from `themeFor()`, clearing an expired or old permanent `theme`; it runs at start-up,
  every 60 s, on `visibilitychange`/`pageshow` and on `storage` events; `learnPlace()` fetches
  `data/timezones.json` once per zone per session and caches the zone's coordinates in localStorage
  `qingxin:place` = `{zone, lat, lon}`; nothing is cached for zones without coordinates; the 夜读 button writes
  `toggleOverride()`), toolbar actions (it finds the buttons by `[data-action]` and sets `aria-pressed`/`disabled`
  directly — React never re-renders those props), and the single note popover (`openGloss`/`closeGloss`/
  `repositionGloss`; the k-th `.gloss` term maps to the k-th `.notes__row`; the popover is absolute in document
  coordinates, or `fixed` when its term sits inside a `[data-pinned]` column; it keeps clear of
  `--pop-inset-top/-bottom`, lengths `glass.css` registers with `@property` for the floating header and tab bar).
  `expandNotes` (查看全部注释) dispatches a bubbling `qx:expand-notes` event on the notes section before scrolling
  to it. The inline `<head>` script in `index.html` applies theme/scale/vertical before first paint, carrying its
  own copy of `themeFor`/`matchPlace`/`isNight` (the modules have not loaded yet); the redirect stubs apply only the
  theme, with the clock rule instead of the sun. Keep the keys and fields in sync with `reader.js` and the rules in
  sync with `daylight.js` — `tools/tests/theme-script.test.mjs` runs the inline scripts and fails on any drift.
- `daylight.js` — the automatic 夜读, all pure functions: `sunAltitude()` (USNO approximate solar
  coordinates, sunrise/sunset within a minute), `isNight(ms, place)` (sun below −0.833°; without coordinates the
  local clock, 18:00–6:00), `nextChange()` (the next sunrise/sunset, or `null` in polar day/night),
  `localZone()`, `matchPlace()` (a cached place counts only for the zone it was looked up for), `chosenTheme()`
  (a manual choice counts only while `now < themeUntil ≤ now + 48 h`), `themeFor(prefs, place, now)` (valid
  manual choice, else `'dark'` at night, else `null` = leave it to `prefers-color-scheme`) and
  `toggleOverride()` (the 夜读 button: pressing to the side the automatic rule would pick right now clears the
  choice; otherwise it holds until the next sunrise/sunset, 24 h in polar day/night). So 夜读 turns on when the
  system is dark or the sun has set at the representative city of the device's time zone; no request leaves the
  site. To preview, pick a time zone in DevTools' Sensors panel; a place cached for another zone is ignored and
  refetched.
- `data.js` — `fetchJSON()` (memoized via a `Map`; errors carry `status`; `data/…` paths resolve against
  `dataRoot()`: the page's `document.baseURI` in the browser — the bundle lives in `assets/` with a hashed name,
  so `import.meta.url` can't be used — and the repo root from the module's own location under Node),
  `parseId()`/`loadPoem()` (`SUB_CHUNK` = poems per sub-file, must equal `manifest.subChunkSize`),
  `loadAnnotation()`/`loadAuthor()` (slug→bucket hash) — both return `null` only on 404 and rethrow
  other failures. `parseId()`, `authorBucket()` and `SUB_CHUNK` are re-exported by `tools/lib/ids.mjs` so the
  tool scripts share the browser's formulas; `tools/tests/ids.test.mjs` pins them.
- `search-core.js` + `search.js` + `search-worker.js` — shared ranked exact/fuzzy matching for
  poems and authors, with punctuation and Traditional→Simplified query normalization via the local
  OpenCC browser module. Poem search also scans `data/lines.json`: exact substring for queries of 2+
  characters, one substituted character for 5+ (全唐诗 texts differ from popular versions, e.g.
  静夜思 reads 床前看月光); body hits rank below every title/author direct match, and their excerpt
  offsets are mapped per line (OpenCC phrase conversion makes whole-body offsets unreliable). If
  `lines.json` fails to load, search degrades to title/author. The 诗集 scan runs inside a module Web
  Worker (Vite bundles it from the `new Worker(new URL('./search-worker.js', import.meta.url))` pattern; the main
  thread sends `dataRoot()` as `root` with each message, since the worker's own URL is a hashed asset) and
  transparently uses the same core on the main thread if Workers fail.
- `weather.js` — the home page's local weather, the only cross-origin requests the app makes (the worker
  ignores them). `currentWeather(budgetMs)` locates the visitor by IP with GeoJS (`get.geojs.io`, rounded
  to 0.1°, cached 24 h in `localStorage['qingxin:geo']`) and reads the current conditions from Open-Meteo
  (`api.open-meteo.com`, cached in `localStorage['qingxin:wx']`: < 1 h used as is, 1–3 h used while it
  refreshes in the background, otherwise waited on for at most `budgetMs`, 1.5 s). Any failure resolves to
  null and `renderHome` falls back to the plain date pick with no weather chip (so does 换一首). `weatherTag()`
  maps the WMO code to `{tags, label, temp}` — tags are ordered preference, e.g. `['wind', 'cold', 'moon']` —
  and `WEATHER_TAGS` is the one list of tag names (`tools/lib/weather-tags.mjs` re-exports it). To preview a
  weather, write a fresh `qingxin:wx` entry (`{"tags":["snow"],"label":"小雪","temp":-2,"at":Date.now()}`) and reload.
- `templates.js` — low-level HTML helpers (`navHref`, `displaySize`, `heroLines`, `highlighted`,
  `emptyState`, `glossTerm`/`glossLines`, `errorSection` (the router's render-failure fallback),
  `searchBoxHTML`); `utils.js` — `esc()`, `hashPath()`/`hrefFor()`, `groupStanzas()`, `idle()`,
  `localDateKey()`, `seededRandom()`.

**`sw.js` service worker** — the root `sw.js` is a **template**: `npm run build` writes `dist/sw.js` with `SHELL`
replaced by this build's shell (`./`, `./index.html`, `./kyne/`, `./liquidglass/` + every emitted hashed JS/CSS)
and `SHELL_CACHE` suffixed with a hash of that list, so every deploy precaches a new shell (with
`cache: 'reload'`, bypassing the HTTP cache; one missing entry fails the whole install) and activate deletes
every cache except the new shell and `DATA_CACHE` (`qingxin-data-v1`, kept across deploys — bump it if a cached
data format changes; activate also purges the old `qingxin-v1…v14` caches). Navigations and shell URLs go to the
shell cache, every other same-origin GET (the `data/**` JSON) to the data cache, all stale-while-revalidate:
the cached copy returns instantly and a background `fetch(req, { cache: 'no-cache' })` (a conditional request)
refreshes it, so content updates lag at most one reload — remember this when previewing `dist/`. Nothing in the
template lists modules by hand any more; `tools/tests/shell.test.mjs` pins the template's four shell pages, the
two cache names and the plugin's copy list. `src/main.tsx` registers `sw.js` (relative, so it works under the
`/QingXin/` subpath) only when `import.meta.env.PROD`. Old workers (≤ v14) may serve the old page once more after a
deploy; the next load is current. Drop the stubs' `'../?'` branch (with the root's `?` strip) once those workers
have aged out — `shell.test.mjs` pins the pair, so update that test in the same commit.

**Detail-page invariant:** all five sections (原文/注释/译文/赏析/创作背景) always
render. Only 原文 + author bio come from source data; the other four come from the annotation
overlay (`loadAnnotation()` merges it over the read-only poem) and show a
"尚未收录，敬请期待。" faint placeholder when absent.
原文 is a card with its own heading; the four overlay sections are always-present segmented tabs (one panel
visible, see `PoemTabs` in `src/app/parts.tsx`); an empty tab gets a faded label, a dashed outline and a screen-reader-only
（未收录）. Annotations with `source:"ai"` additionally get a
faint AI disclaimer line (`aiNotice()` in `pages.js`).

## Conventions & gotchas

- **Project layout:** root keeps the app shell, build/deploy config and docs (`index.html`, `sw.js` template,
  `vite.config.ts`, `package.json`, `tsconfig.json`, `.github/workflows/deploy.yml`, `README.md`, `.nojekyll`);
  `kyne/` and `liquidglass/` only hold the old-path redirect stubs; `src/` holds the front end (`app/` React,
  `lib/` plain JS, `components/liquid-glass/` the vendored kit, `styles/`); `data/` holds committed static content;
  `dist/` is the gitignored build output; `tools/server/`, `tools/data/`, and `tools/annotations/` hold the
  build-preview server, data generation, and annotation-import tooling respectively; `tools/lib/` holds the helpers
  those scripts share (paths, id/bucket/shard formulas re-exported from `src/lib`, argv parsing) and `tools/tests/`
  the node:test suites; `tools/check.mjs` is `npm run check`.
- **App shell** (`index.html`, the Vite entry): the `<head>` prefs script, `viewport-fit=cover`, the `.ambient`
  backdrop, `<header class="site-header" id="site-header">` (filled by `chrome.tsx`), the six `#page-*`
  containers, `#boot`, a compact footer card (no nav; credits chinese-poetry; Liquid Glass UI is credited in README.md),
  `<div id="site-tabbar">` and the module script `/src/main.tsx`. If you edit the stubs, keep `kyne/index.html` and
  `liquidglass/index.html` identical (`shell.test.mjs` asserts they are byte-equal).
- **Liquid-glass design system** lives in `src/styles/glass.css` `:root` (imported, unlayered, after Tailwind by
  `src/styles/index.css`, so it beats every Tailwind layer) — app-style liquid glass, light by default.
  **Layers:** a fixed `.ambient` backdrop (three soft radial-gradient blobs `--blob-1/2/3` in Rosé Pine tones —
  rose/iris/gold light, iris/pine/rose dark; **static**, and gradients only, no `filter: blur`: the WebGL glass
  repaints the page into its texture with `dom-snapshot.ts`, which ignores CSS filters, transforms in motion,
  `::before/::after`, masks and shadows, and a moving backdrop would need a per-frame `live` repaint) → translucent
  content cards (`.gcard`, `.pcard`, `.ptile`, `.tab-panel`, footer card: `--card-bg`/`--card-strong`, no
  backdrop-filter — plain panels, never glass) → floating glass controls. **Real glass** is Liquid Glass UI on
  floating controls only: the three header capsules, the phone `.tabbar`, the sticky `.tabs` (with the `GlassLens`),
  the reading toolbar (`GlassButtonGroup .reader-tools`), the `.pager` dock, the sticky `.search`, the home hero
  card and its buttons. Each is a `[data-glass-host]`: before its first frame (and without WebGL2) it shows the
  kit's CSS frosted look; once ready the kit clears the host's background/border/shadow/backdrop-filter with
  `!important`, so a host's own fill can't be done with `background` (see the 夜读 button's `::after`). The glass
  is tinted with the inherited `--glass-tint` token (Dawn surface / Moon base, so 夜读 recolours it); the amount
  comes from `src/app/glass.ts` (`HEADER`, `FLOAT`, `HERO`, `BUTTON_TINT`: tint, frost and extra refraction/dispersion
  `optics`, kept light enough that the page reads through while labels stay legible). Tailwind's `dark:`
  variant is redefined in `index.css` to follow 夜读 (`data-theme="dark"`, or system dark without
  `data-theme="light"`). `.gloss-pop` stays a CSS blur. They never stack by construction (z-index: header/tab bar
  30, tabs/pager/search 20, popover 40). `prefers-reduced-transparency` and `forced-colors` hide the WebGL canvases
  and give hosts an opaque `--surface` / `Canvas` fill (overriding the kit's `!important`).
  Token groups (the [Rosé Pine](https://rosepinetheme.com/) palette: **Dawn** light, **Moon** for 夜读; official
  hex values wherever they meet the contrast floors below, same-hue darkened (Dawn) / lightened (Moon) shades
  only where they don't — muted text, accent text, seal glyphs): ground/ink `--paper` #FAF4ED (Dawn base),
  `--surface` #FFFAF3 (opaque fallback), `--ink` #464261 (+`--ink-rgb`), `--body` #575279, `--muted` #605C7A
  (text on cards/chips/glass only, ≥5.2:1 there), `--muted-ambient` #464261 (small text sitting directly on the
  backdrop, ≥5.6:1 even where all three blobs overlap), `--muted-3`, `--line`, `--mark-bg`, `--selection`;
  iris `--accent`/`--accent-rgb`/`--accent-text`/`--accent-halo` (#907AA9 light with `--accent-text` #60567A;
  #C4A7E7 dark for both — accent text only on cards); `--blob-*`; glass `--glass-*` (`--glass-tint` also colours
  the WebGL glass), `--pop-*`, `--seg-selected-*`, `--seg-lens-bg` (opaque: the tab lens colour); surfaces `--card-*` (dark cards are a Moon surface
  tint, `rgba(42,39,63,.55)`),
  `--row-hover-bg`, `--chip-*`, `--tile-bg`, `--input-bg`, `--nav-hover-bg`; seals `--seal-*`,
  `--tang-*`, `--song-*`; buttons `--btn-*`/`--btn2-*`; radii `--r-*`; motion `--ease`/`--dur`; layout
  `--max` 1360, `--gutter`, `--measure`, `--capsule-h`, `--header-h/gap/space`, `--sticky-top` (sticky
  controls and pinned columns), `--tabs-h`, `--tabbar-h/gap/space` (`--tabbar-space` is 0 on desktop; body
  bottom padding, pager offset and scroll padding use it), `--bento-gap`, `--content-w` (safe-area aware).
  Three font roles: `--serif` Noto Serif SC for anything containing Chinese (display 600, reading text 400),
  `--latin` Inter, upright, for Latin letters and digits only, and `--sans` Noto Sans SC for labels, nav and
  buttons — keep `--sans` Chinese-first: Inter's Google subset covers `·` and `—…“”`. Only the loaded
  weights exist (Inter 400–600, Sans 400/500/600, Serif 400/500/600/700).
  **Iris is an accent, never the only signal:** current nav/tab-bar item = raised pill + underline (tab
  bar: filled icon), selected tab = raised pill + underlined label, pressed 夜读 = filled capsule + flipped
  icon, pressed toolbar buttons = fill + underline, empty tabs = dashed outline, 唐/宋 swatches differ in
  shape (circle/square), search hits = tint + underline, open note terms = dotted → solid underline.
  **Root rules:** keep `html` background-less and `body` `position: static` with no transform/filter/
  backdrop-filter/contain/will-change (the `.ambient` layer sits at z-index −1 over body's canvas
  background, and `reader.js positionGloss()` uses document coordinates). `body` is a column flex container
  with `padding-bottom: var(--tabbar-space)`. Fallbacks live in `@supports not (backdrop-filter…)`,
  `prefers-reduced-transparency` (no backdrop, opaque `--surface` cards and controls) and `forced-colors`
  (Canvas + CanvasText borders, Highlight outline on current/selected items). Build new UI from these tokens.
  **夜读 (dark theme)** only redefines tokens, in two identical blocks —
  `@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) {…} }` and
  `:root[data-theme="dark"] {…}` — so never hard-code a color: add a token to `:root` and to both dark
  blocks (`tools/tests/glass-css.test.mjs` asserts the two blocks declare the same tokens with the same values).
  Nothing in CSS knows about the automatic switch: with no `data-theme` the system decides, and the head script /
  `reader.js` write `data-theme="dark"` after local sunset or `dark`/`light` for a manual choice (see `daylight.js`).
  Reading text sizes are `calc(<px> * var(--reading-scale))` (including the mobile media
  queries). Vertical 原文 is `:root[data-vertical="1"] .original__body` — the scroll container itself is
  `vertical-rl`, so it opens on the first column (left-aligned, `margin: 0`), and a left-edge shadow
  hints at columns still hidden inside the card.
- **Display headings** use `.display[data-size]`, the tier coming from `displaySize()` in
  `templates.js`; sizes use `cqi`, so the heading's parent sets `container-type` (glass: `.poem-head`,
  `.gpage-head`, `.profile-card__id`, `.about-hero`); the home hero sizes itself from `--hero-chars` + `cqi`
  (its lines come from `heroLines()`). CJK needs `line-height ≥ 1.05` and tracking no tighter than `-0.03em`.
  Glass breakpoints: `(min-width: 1200px)` (two-column poem/author pages, 5-column grids), 810–1199 (single
  centred column, 3-column grids), `(max-width: 809px)` (tab bar replaces the header nav, the home search card
  stacks, 1-column grids; 600–809 gets 2-column grids), `(max-width: 389px)` (no «/» pager edges, notes stack,
  创作背景 tab shows 背景 with the full name kept for screen readers) and `(max-width: 359px)` (tighter search
  card, toolbar and tabs; the 试试 hint label is visually hidden). The home hero's `min-height` and, on short
  viewports, its line size (`(100svh - …) / 2.3`) subtract the header, search card, the footer
  (`--home-footer-space`; on home the footer's top margin shrinks to 24px) and on phones the tab bar, so both home
  cards and the footer fit the first screen from about 720px (desktop) / 760px (phones) of height; below that
  the hero lines shrink first and the page scrolls only when they hit their minimum.
- **`glass-templates.js` markup is frozen by `tools/tests/glass-templates.test.mjs`** (and the
  `templates.js` helpers by `templates.test.mjs`) — restyle from CSS or add a new builder instead. Decorative
  pseudo-content is written as `content: "x" / ""` so screen readers skip it. Page structure belongs in
  `src/app/*.tsx` and `index.html`, which have no markup tests (only `index.html`'s `?` strip and the stubs are
  pinned by `shell.test.mjs`) — verify those in a browser (`npm run dev`, then `npm run build && npm run preview`).
- **Liquid Glass UI rules** (from the kit's own guide): never edit `src/components/liquid-glass/`; import
  `GlassSelect`/`GlassMenu`/… from their own files, only the index's components from the index; no glass inside a
  `GlassButtonGroup` item (items are plain); clear glass needs something to bend (over a flat colour use
  `material="tinted"` with a background); keep separate glass buttons ≥ 8 px apart or they melt into one body; add
  no WebGL / reduced-motion fallbacks of your own — the kit has them.
- **`tools/data/prep.mjs`**: converts 全唐诗 繁→简 via `opencc-js` (宋词 is already simplified); strips
  lone UTF-16 surrogates; synthesizes ci titles/ids. On re-run it **preserves
  `data/annotations/`** (your hand-written overlays) and `data/about.json`; it regenerates `index/`, `poems/`,
  `authors/`, `manifest.json`, `search.json`, `authors-index.json` and the seed `c59-66.json`; it deletes but does
  **not** regenerate `featured.json`, `lines.json` and `weather.json` (run `node tools/data/build-featured.mjs` next).
  `data/annotations/README.md` is hand-maintained docs —
  prep writes its built-in starter copy only when the file is missing, so edit the README itself.
- **To annotate a poem:** create `data/annotations/<id>.json` (id is in the URL `#/poem/<id>`);
  fill `notes:[{term,def}]`, `translation:[…]`, `appreciation:[…]`, `background:[…]`,
  optional `preface`/`prefaceTranslation`. Save + reload; no rebuild. See
  `data/annotations/README.md`. (Detail pages need no rebuild; only the home-page featured pool and
  the line-search corpus do — run `node tools/data/build-featured.mjs` when coverage changes so the
  poem joins `featured.json` and `lines.json`; until then `validate.mjs` just warns.) Note terms are
  linked in 原文 when they occur verbatim in 词序/正文 after stripping （pinyin） parentheticals, so keep
  `term` as the original wording.
- **Bulk-imported annotations:** ~1,045 famous 唐诗/宋词 have 译文/注释/赏析 imported from the
  chinese-gushiwen dataset via `node tools/annotations/annotate-import.mjs` (fuzzy-matches by author +
  body-text Dice similarity; caches downloads in gitignored `tools/.cache/`). Imported files
  carry `"source": "gushiwen"` and `background: []` (dataset has no 创作背景). The script skips
  existing files; `--force` only overwrites `source:"gushiwen"` files — hand-written annotations
  (e.g. the c59-66 seed) are never clobbered. To hand-improve an imported poem, edit its JSON and
  drop the `source` field.
- **Web-scraped annotations:** `node tools/annotations/annotate-scrape.mjs <backfill|expand|id|authors …>`
  pulls fuller 注释/译文/赏析/**创作背景** live from 古诗文网 (gushiwen.cn), tagged
  `"source": "gushiwen-web"`. `backfill` refreshes the dataset-imported files section-by-section;
  `expand` crawls 唐/宋 catalog listings to annotate new poems (only writes ids with no existing
  file, unless `--force`); `authors [作者名…] [--top N]` crawls each poet's `astr=` listing (same
  `default.aspx` endpoint/parser as `expand`, per-author resumable `catalog-author-<name>.json`) to
  reach the long tail beyond the featured catalog — author names are explicit and/or the top-N most
  prolific from `authors-index.json` (unioned, deduped by `normAuthor`; skips 无名氏/不详); `id
  <poemId>` does one. Shares the corpus matcher / field transforms
  with the importer (both in `annotate-lib.mjs`). Three collaborating files under
  `tools/annotations/`: `gushiwen-client.mjs` (polite cached HTTP: 2.5s throttle, retries,
  `BlockedError` on login-wall/403, disk cache = resume), `gushiwen-parse.mjs` (pure HTML→struct
  parser), `annotate-scrape.mjs` (CLI orchestration). Zero third-party deps. Caches pages +
  `resolved.json` (poemId→hexid) under gitignored `tools/.cache/gushiwen-web/`; report at
  `.cache/annotate/scrape-report.json`. Requests carry a `gsw2017user=1` cookie — the site's own
  boolean presence-flag (not a credential; no login/account) that its JS sets to unlock search and
  serve un-scrambled text. **赏析投毒:** the site scrambles some 赏析 AJAX full-text via
  character substitution (的→屈, 一→楼, 情→隋); the scraper detects this by diffing each AJAX
  fragment against the always-inline preview and **drops any diverging section**, so 赏析 is either
  complete-and-clean or absent — never garbled. 译文/注释/创作背景 are unaffected. Precedence:
  the importer's `--force` only overwrites `source:"gushiwen"`, so `gushiwen-web` files are never
  back-filled by the (thinner) dataset version. **Current coverage:** 4,120 poems annotated
  (`data/annotations/`): 4,079 `gushiwen-web`, 40 residual `gushiwen` (乐府/歌辞 titles search
  can't resolve), 1 hand-written seed; **2,740 carry 创作背景** (the dataset had none). The full
  by-author crawl (all 5,053 eligible authors, `crawl-all-authors.mjs --workers 3 --pause 1`,
  2026-07) is **complete** — gushiwen's annotated stock for this corpus is essentially exhausted;
  re-running the driver is cheap (done authors skip instantly) and only picks up site additions.
  **Duplicate annotations are intentional:** 148 id-groups share one gushiwen page because 全唐诗
  re-collects 乐府 poems under both category juan (t0/t1/t2) and per-poet juan; the scraper's
  fanout writes all sibling ids so every poem page renders annotations. Before hand-editing any
  annotation, run `node annotations/check-dups.mjs` (read-only) — it lists sibling groups and
  flags content divergence (exit 1) so hand edits can be applied to all siblings together.
- **Annotation `source` precedence** (see `data/annotations/README.md`; enforced by the tools and
  `validate.mjs`): hand-written (no `source` field) > `gushiwen-web` > `gushiwen` > `ai`. Nothing may
  overwrite a hand-written file. The `"ai"` tier (LLM-generated annotations) is plumbed end-to-end
  but so far unused — no generator tool or `ai` files exist yet: `renderPoem` shows an AI disclaimer,
  `build-featured.mjs` excludes them from the home pool and from `lines.json` (keeping both
  human-sourced), `validate.mjs` requires their `background` to stay `[]`, and both import/scrape
  scripts treat existing `ai` files as freely overwritable (human sources always win).
- `data/**` (~67MB) is committed and is what the site serves; `tools/node_modules` and the
  external `../chinese-poetry-src` clone are gitignored.
- **Deploy** is GitHub Pages from **GitHub Actions** (Settings → Pages → Source: GitHub Actions):
  `.github/workflows/deploy.yml` runs on every push to `main` — `npm ci`, `npm ci --prefix tools && npm run check`,
  `npm run build`, then uploads `dist/` with `actions/upload-pages-artifact` and deploys it. Live at
  https://mjliiii.github.io/QingXin/ (the old `/kyne/` and `/liquidglass/` URLs redirect there). The root's source
  `index.html` is not a working page on its own (it loads `/src/main.tsx`), so "Deploy from a branch" no longer
  works. `.nojekyll` is copied into `dist/` (harmless with Actions, needed by any branch-based host).
  All paths are relative and routing is hash-based, so the site works under the `/QingXin/`
  subpath with no 404 fallback.
- This repo sits under iCloud-synced `~/Documents`: re-running `tools/data/prep.mjs` can spawn conflict
  copies like `data/poems 2/`. Clean with `find data -name '* [0-9]*' -exec rm -rf {} +`.
