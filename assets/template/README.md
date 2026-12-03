# Talk title

A presenter-controlled talk on the analysis in `RESULTS` (see
`scripts/export_data.py`). It's planned at the time in `src/plan.js`, over its
main slides, plus backup slides outside the clock.

## Present the talk

Open `dist/presentation.html` in Chrome, Edge, or Firefox. The file is
self-contained: fonts, styles, data, and code are inlined, so it works offline
and without a server.

1. Press `F` for fullscreen.
1. Press `P` to open the presenter window on your own screen. If the browser
   blocks the pop-up, the deck shows the notes panel instead, which `N` also
   toggles.
1. Advance with the right arrow, `Space`, or `PageDown`. Most clickers send
   these keys.

The talk timer starts at the first advance or when you open the presenter
window. Press `T` to restart it. Press `?` to list every control.

| Key | Action |
| --- | --- |
| Right arrow, `Space`, `PageDown` | Advance one build. After the last build, open the next slide. |
| Left arrow, `PageUp` | Go back one build. From the first build, open the previous slide at its last build. |
| `Home`, `End` | Open the first main slide, or the completed last one. |
| A number, then `Enter` | Open that slide. Numbers past the last main slide open the backups. |
| `F` | Toggle fullscreen. |
| `B` or `.` | Toggle a black screen. |
| `O` | Open the overview. |
| `N` | Toggle the notes panel: cue, notes, next cue, timing, and sources. |
| `P` | Open the presenter window. |
| `R` | Replay the current build's transition. |
| `M` | Toggle reduced motion. |
| `T` | Restart the talk timer. |

The main sequence stops on its last slide for questions; advancing past it
does nothing. The URL keeps the slide and build, for example
`presentation.html#/3/2`, so a reload or bookmark opens that exact state.

## Edit and rebuild

You need Node.js 20 or later and Python 3. The checks, screenshots, and static
export also need a Chromium that Playwright can drive; install it once per
machine with the second command in the following block.

```sh
npm install            # versions pinned by package-lock.json
npx playwright-core install chromium   # once per machine
npm run data           # result tables -> data/*.json and the source manifest
npm run build          # src/ + data/ -> dist/presentation.html
npm run dev            # rebuild on every change; reload the file to see it
npm run check          # acceptance checks
npm run shot -- by-age 2 /tmp/by-age.png   # screenshot a slide and build
npm run shot -- all /tmp/shots              # screenshot every build of every slide
npm run notes          # every slide's cues and notes, as rendered
npm run export         # static PNGs and a PDF in dist/static/
```

| Path | Contents |
| --- | --- |
| `src/plan.js` | Slide count, total seconds, builds per slide, forbidden patterns. |
| `src/slides.js` | The main slides: states, cues, notes, and drawing. |
| `src/backup.js` | Backup slides. |
| `src/figures.js` | SVG and text primitives, in design pixels (1600 × 900). |
| `src/data.js` | Number formats and access to the exported results. |
| `src/deck.js` | Navigation, states, overview, notes panel, presenter window, print. |
| `src/styles.css` | The visual system. |
| `data/` | Exported results and the source manifest. |
| `assets/logos/` | Optional logos for the title slide (PNG, SVG, JPEG, or WebP). |
| `scripts/` | Data export, build, checks, screenshots, notes, static export. |

`npm run data` runs `scripts/export_data.py` with the first of `python3`,
`python`, and `py -3` that works. To use the analysis's own environment, set
`PYTHON` to the command that starts its Python, for example
`PYTHON="uv run --project ../.. python" npm run data`.

## Data and provenance

Every number on a slide comes from `data/aggregates.json`, which
`scripts/export_data.py` writes from the analysis's result tables.
`data/source-manifest.json` lists each source file with its SHA-256 hash,
size, modification time, and the slides that use it; the notes panel shows
each slide's sources. Slide claims that depend on a result are written as
conditions on the exported numbers, so the text follows the data.

The deck holds aggregates only. If a slide ever needs values about individual
people, record it in the manifest's `individual_level` and here, and check the
data use agreements or privacy terms that cover the data before sharing
`presentation.html`.

## Checks

`npm run check` tests `dist/presentation.html` in headless Chromium with the
network disabled: the plan in `src/plan.js`; every build at 1600 × 900 and
1280 × 720 for text off the canvas, overlapping text, overflowing blocks, and
text with too little contrast to read;
the controls; print mode; and the payload for forbidden identifiers and remote
requests. The geometry checks see text against text only, so look at
screenshots of every build you change.
