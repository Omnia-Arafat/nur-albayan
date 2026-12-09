# Plan: bring the nur-albayan-dataset text, colours and fonts into the site

Status: **implemented** (2026-12-09). The drawing now comes from nur-bayan v1.0, the dataset's own package
(`public/nur-bayan`, copied by `pnpm book:import-dataset`), which draws in a shadow root; the Phase 0 notes below
describe the first, hand-wired version and are kept for the reasoning.

## Goal

Every book card on the site looks exactly like the same card in the dataset viewer
(https://kamalyaser31.github.io/nur-albayan-dataset/viewer/): the same text, the same colour on every
letter and every mark, the same fonts, the same shaping. Not "close to": identical. The site keeps its
own page chrome (navigation, games, scoring, Tajawal UI); what is drawn inside a card comes from the dataset.

## Decisions taken (Kamal, 2026-12-09)

1. **One-time import.** The site is not launched; there is no learner progress or admin edit to keep. The
   book content is replaced wholesale and the database is re-seeded from scratch. No id mapping, no sync.
2. **The viewer is the reference.** Colours, fonts and shaping must match it letter for letter.
3. **Fonts as in the viewer:** KFGQPC Uthmanic Hafs v3.0 for Quranic text (with the viewer's exceptions
   in `fonts.json`), Simplified Arabic Bold for imlaei text, Lalezar for section titles.
4. Work happens on this branch. Nothing is pushed or opened as a PR without an explicit request.

## The gap

| Area | Site today | Dataset viewer |
|---|---|---|
| Colour model | Segments with a teaching role (`target`, `contrast`, `base`, `secondary`) | A colour per position: `[index, base or mark, colour]`, ten colours |
| Marks | One colour for all marks of a word, drawn by splitting marks into spans | Each mark in its own colour |
| Rendering | HTML spans with CSS colour; Chromium merges a mark into its letter | HarfBuzz shaping, one SVG per word, each glyph filled with its colour, hidden text for screen readers |
| Imlaei font | Noto Naskh Arabic | Simplified Arabic Bold |
| Titles | Tajawal | Lalezar |

All ten dataset colours exist as tokens in both site themes.

## How "identical" is guaranteed

The viewer's drawing code is not rewritten; it is reused. `viewer/render.js` (HarfBuzz via harfbuzzjs
0.10.3) and the same font files are brought into the site, so the same input through the same code with
the same fonts gives the same glyphs. Porting the logic by hand would invite small drifts.

## Phases

Each phase ends with a check before the next one starts.

### Phase 0: research (no code)

- Read `node_modules/next/dist/docs/` as `AGENTS.md` requires.
- Decide how the reused `render.js` runs in Next.js: in a client component (as in the viewer), or on the
  server producing SVG. Check harfbuzzjs in Node and the bundle cost.
- List what in `render.js` depends on the viewer page (globals, `assets.js`) and how it maps to the site.

**Check:** a short note in this file with the chosen approach and its sources.

#### Phase 0 findings (2026-12-09)

Sources: `node_modules/next/dist/docs` for Next 16.3.8 (`05-server-and-client-components.md`,
`03-api-reference/02-components/script.md`, `02-guides/content-security-policy.md`); the dataset's
`viewer/render.js`, `viewer/index.html`, `scripts/build_viewer.py` and `fonts/fonts.json`.

- **`render.js` is browser code.** It has no framework and no build step, and it builds DOM nodes
  (`document.createElementNS` for the SVG, `FontFace` for the space widths). It exposes
  `window.NurBayan` with `init`, `renderCard`, `renderPage`, `fitRows`, `shapeWord`.
- **Chosen: run it unchanged in a Client Component.** The Next docs place browser APIs and `useEffect`
  in Client Components. A `"use client"` card or page component loads the scripts, waits for
  `NurBayan.init`, then appends `renderCard` or `renderPage` output to a ref. The output is the viewer's
  output by construction.
- **Rejected: shaping on the server.** harfbuzzjs runs in Node, but `render.js` builds DOM. Server use
  would need jsdom or a rewrite of the drawing code, and a rewrite is the drift this plan avoids.
- **Loading.** `hb.js` and `hbjs.js` load with `next/script` (`afterInteractive`, the default).
  `beforeInteractive` is not needed: the cards draw after `init` resolves anyway.
- **Assets.** The viewer bakes the wasm and the fonts into `assets.js` as base64 (1.7 MB). The site serves
  them as plain files under `public/nur/` instead. This needs one small upstream change in the dataset's
  `render.js`: `init` also accepts `ArrayBuffer` fonts and wasm. The site and the viewer keep sharing one
  file, and an import script copies it, `viewer.css`, `fonts.css`, `fonts.json`, `vendor/` and the four
  fonts byte for byte.
- **Fonts.** Four fonts: KFGQPC Uthmanic Hafs v3.0, Simplified Arabic Bold (`simpbdo.ttf`, taken from
  Windows), Noto Naskh Arabic as fallback, and Lalezar. The site's existing
  `kfgqpc-uthmanic-hafs.woff2` is not used for cards; the cards use the dataset's
  `UthmanicHafs-v-3.0.ttf`, which the shaping was verified with.
- **Content Security Policy.** The site sets none today (`next.config.ts`, `vercel.json`). If one is added,
  it must allow `'wasm-unsafe-eval'` (CSP guide, WebAssembly).
- **Offline.** `public/sw.js` must cache `public/nur/` so lessons still draw offline (checked in Phase 2).
- **Reach.** `Word` is used in 11 places (lesson, book reader, games, ladder, mistakes, board, home and
  others). Lesson and book reader take the new card component in Phase 2; the rest in Phase 3.

### Phase 1: data

- Store the dataset card as is: `text`, `script`, `colours`, and the fields the viewer reads (`cells`,
  `forms`, `lone_marks`, `number`, `picture`, `pill`), plus section `kind` and `options`.
- Replace `seed/content` with a one-time import from the dataset's `pages/*.json`; drop the old book
  content and re-seed the database. `seed/book` is retired for the covered pages.
- Fill colours as `var(--nb-color-*)` so `check-hardcoded.ts` passes and the night theme works.

**Check:** the seeded database holds 2262 cards, page by page equal to the dataset.

### Phase 2: rendering

- A card component that calls the reused `render.js` and lays the card out as the viewer does (section
  kinds, cells, rows, stories).
- Fonts added to `seed/fonts.json` and served by the site: KFGQPC v3.0, Simplified Arabic Bold, Lalezar.

**Check:** for every page, the site's SVG output for each card equals the viewer's (same glyph ids,
positions and fills), by an automated comparison script; then a visual check of sample pages.

### Phase 3: the rest of the site

- Games and search read the new card fields (plain text for search, letters for the games).
- Vitest, Playwright, axe, `check-hardcoded.ts`; a screen-reader pass: each card is read once, as text.

## Out of scope

Scoring, dashboards and the site's page chrome.
