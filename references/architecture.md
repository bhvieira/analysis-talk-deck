# Architecture

## Contents

- Files
- The slide object
- States and layers
- Interactive slides: chips, onKey, onState
- Animation
- Design canvas and layout
- Build, checks, export

## Files

```
deck/
├── index.html            page shell; the build inlines everything into it
├── src/
│   ├── plan.js           slide count, total seconds, builds, FORBIDDEN patterns
│   ├── main.js           entry: live deck or print mode; warns if the plan drifts
│   ├── deck.js           engine: navigation, states, overview, notes, presenter, print
│   ├── slides.js         main slides
│   ├── backup.js         backup slides (outside the clock)
│   ├── figures.js        SVG/text primitives in design pixels
│   ├── data.js           exported results and number formats
│   └── styles.css        the visual system
├── data/                 aggregates.json, source-manifest.json (+ any other exports)
├── assets/logos/         optional logos for the title slide, inlined by the build
├── scripts/
│   ├── data.mjs          runs export_data.py with $PYTHON or the first Python found
│   ├── export_data.py    results → data/*.json + manifest
│   ├── build.mjs         esbuild bundle → dist/presentation.html (fonts inlined)
│   ├── browser.mjs       finds and launches Chromium for the scripts below
│   ├── check.mjs         acceptance checks (headless Chromium, offline)
│   ├── shot.mjs          screenshots: one build (optionally after keys), a slide, or the deck
│   ├── notes.mjs         dump rendered titles, cues, notes, provenance
│   └── export-static.mjs PNGs per slide and a PDF
├── HANDOUT.md            slide-by-slide companion
└── README.md             how to present, rebuild, and where data comes from
```

The engine (`deck.js`, `build.mjs`, `check.mjs`, `browser.mjs`) rarely needs
editing. Most work is in `slides.js`, `figures.js` and the exporter. When a
new kind of figure appears on two slides, add a helper to `figures.js`
rather than copying code.

## The slide object

```js
const effects = {
  id: 'effects',                      // stable id: deep links, checks, shot.mjs
  title: bHigher ? 'Group B scores higher than group A' : 'Group B does not clearly differ from group A',
  tag: 'Difference in mean score against group A, with 95% intervals',   // one line under the title
  durationSeconds: 90,                // planned time; sums to PLAN.seconds
  sourceKeys: ['effects'],            // manifest keys: the notes panel lists these files and hashes
  provenance: `effects.csv: …`,       // one paragraph: which table, which rows, which method
  states: [                           // one per build, in order
    { id: 'b', show: ['axis', 'b'], cue: '…', notes: '…' },
    { id: 'c', show: ['axis', 'b', 'c'], cue: '…', notes: '…' },
    { id: 'takeaway', show: ['axis', 'b', 'c', 'takeaway'], dim: ['c'], cue: '…', notes: '…' },
  ],
  render(el) { … },                   // draws everything once, tagging elements with layers
  onState(el, build) { … },           // optional: behaviour layers can't express
  onKey(el, build, key) { … },        // optional: claim keys, return true if handled
};
```

Other fields: `bare: true` hides the title row (title slides);
`titleSize` overrides the title's font size; backups set `backup: true` and
`durationSeconds: 0` (use the `backup()` helper in `backup.js`).

## States and layers

`render(el)` draws every element the slide will ever show, once. Each element
a build reveals sits in a layer (`layer(s, 'name')` for SVG groups, `layer:
'name'` for `block()` text). A state lists the layers it shows and the layers
it dims. Applying a state is a pure function of (slide, build), so forward,
back, reload, deep links, the overview and the presenter previews all
reconstruct the same picture, and the checks can visit every build.

- Builds accumulate by listing the earlier layers again; dim what is no
  longer the point (`dim`), don't remove it.
- An element in several layers (`data-layer="a b"`) shows when any of them
  is shown, and fades only when every one of its shown layers is dimmed. To
  fade one row of a group while the others stay, give each row its own
  layer.
- Layers fade; `class 'wipe'` on a layer reveals it left to right instead.

## Interactive slides: chips, onKey, onState

Some slides let the presenter explore: choose datasets, step through
variables, switch subgroups. The conventions keep this compatible with builds:

- **Chips** (`<span class="chip" data-group="…" data-value="…">`) are never
  focusable, so Space and Enter keep driving the deck. A click changes only
  what the slide draws, never the build. Keep at least one item selected in
  a multi-select group.
- **Keep the slide's state on the element**: `el._x = { st, draw }`, where
  `draw()` clears and redraws the panels from `st`.
- **`onKey(el, build, key)`** claims keys such as `ArrowDown`/`ArrowUp` to
  step items; return `true` when handled so the deck doesn't also act.
- **`onState(el, build)`** runs after a build is applied. Use it when a
  build must change what `draw()` computes, for example when a build adds
  groups that must join the panels' shared scale: set `st.groups = build >=
  1` and call `draw()`. Layers alone cannot rescale axes.
- Show the item's position ("6 of 17 · ↓ ↑") and ‹ › chips so mouse users
  can step too.

The `by-age` slide in the template shows all of these.

## Animation

Animate only where it explains something (a normalization filling an area, a
sweep), only on the slide asked for, and only when stepping forward into that
build: deep links, reloads, the overview and print show the end state, and
`R` replays. Respect reduced motion (`M`, and the operating system setting):
the same states, no transitions. Give elements whose fill or transform
`onState` changes the class `tween`: they ease on the live stage and jump
everywhere else.

## Design canvas and layout

Everything is drawn in a 1600 × 900 design space, scaled to the window. The
title sits at y ≈ 66–120, the tag at y ≈ 130–150; content spans y ≈ 170–850.
At the default 48 px, a title line holds about 60 characters (fewer with
many wide letters); a longer title wraps onto the tag, which the checks
report as an overlap. Shorten it, or set `titleSize`.
Keep text inside x 70–1530 (the checks warn otherwise) and above y 880. A
left column for chips and legends works at x 96–456 with the plot area from
x ≈ 500; leave ≈ 30 px left of a panel grid for its rotated y title.

## Build, checks, export

- `npm run build` inlines fonts (Inter), CSS, data, code and logos into one
  HTML file. `npm run dev` rebuilds on change.
- Logos: put PNG, SVG, JPEG or WebP files in `assets/logos/`. `import logos
  from 'virtual:logos'` gives an object from file name (without extension)
  to data URI; the template's title slide shows them in a row, in file-name
  order, and shows nothing when the folder is empty.
- `npm run check` loads the file offline in Chromium at 1600 × 900 and
  1280 × 720, visits every build, and fails on text off the canvas, text
  overlapping text, overflowing blocks, text with too little contrast (see
  `references/figures.md`), a plan mismatch, forbidden patterns,
  remote requests, broken controls or print mode. Treat margin warnings as
  failures.
- `npm run export` writes PNGs and a PDF of the final (or every) build.
- Chromium comes from `$CHROMIUM`, then Playwright's own browser (install it
  once per machine with `npx playwright-core install chromium`), then, for
  offline machines, any other Chromium in Playwright's cache. If none is
  found, the scripts stop and print the install command.
