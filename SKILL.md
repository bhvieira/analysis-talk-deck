---
name: analysis-talk-deck
description: Build or revise a presenter-controlled, data-driven HTML talk deck from analysis results — a single offline HTML file (esbuild + d3) with builds per slide, speaker cues and notes, a presenter window, a provenance manifest of every source table, a handout, and Playwright layout checks. Use this whenever the user wants a talk, slides, a presentation, a lab-meeting, conference, team or client talk built from their own analysis results, or wants to add, change, fix or restyle slides, plots, builds, notes or the handout of such a deck (a folder with src/slides.js and src/plan.js) — even when they only say "make a slide showing X", "update slide 22", "add the other two groups to that plot" or "the axis labels look wrong". Not for PowerPoint/Google Slides files or generic marketing decks.
---

# Analysis talk deck

A talk built as code: one self-contained `dist/presentation.html` that runs
offline, where every number on every slide is read from the analysis's
exported results, every slide is a list of explicit states, and every claim
can be traced to a hashed source file. The starter in `assets/template/`
holds the complete engine and a four-slide example to copy from.

Read the reference that fits the task before writing code:

| Task | Read |
| --- | --- |
| Starting a deck, or the slide/state/layer model, interactivity, `onState`, `onKey` | `references/architecture.md` |
| Any plot: axes, panels, bins, colours, intervals, legends, icons | `references/figures.md` |
| The exporter, the manifest, data about individual people, post hoc analyses | `references/data-and-provenance.md` |
| Cues, speaker notes, the handout, keeping text in sync | `references/notes-and-handout.md` |

For figures on slides, `references/figures.md` takes precedence over general
charting guidance from other skills: a talk is driven by the presenter, so it
has no hover or tooltips, it keeps one light theme, and a value label may
take its group's colour when it is 24 px or larger.

## Start a new deck

1. **Settle the brief.** Audience, length, the analysis's results folder, the
   story (the question, the evidence in order, the caveats), and whether any
   values about individual people may appear (default: no). Ask only what the
   conversation and the repository cannot answer.
2. **Scaffold.** Copy the starter to a deck folder that doesn't exist yet,
   for example `talks/lab-meeting`:
   `cp -R "${CLAUDE_SKILL_DIR}/assets/template" talks/lab-meeting`. In it,
   run `npm install`, and `npx playwright-core install chromium` if the
   machine has no Chromium for Playwright yet (the checks, screenshots and
   export need one). Point `RESULTS` in `scripts/export_data.py` at the
   analysis, then `npm run data`, `npm run build`, `npm run check`. The
   example slides are there to copy from; replace them. If `npm install`
   cannot reach the network, symlink `node_modules` from an existing deck
   with the same dependencies.
3. **Write the exporter before the slides.** Each slide's numbers enter
   `data/aggregates.json` through `table()`, which records the file under the
   slide's source key so the manifest can hash it. Make the exporter
   reproduce a count the analysis already published, and stop on a mismatch.
4. **Plan the talk in `src/plan.js`:** main slide count, total seconds, and
   builds per slide (2–5 for content slides works well). It is the only place
   these numbers live; `main.js` and the checks read it.
5. **Write the slides** (`src/slides.js`, `src/backup.js`), one object per
   slide with explicit states. Write each title that states a result as a
   condition on the exported numbers.
6. **Verify every change** with the loop below.
7. **Write the handout** from `npm run notes`, and the README.

## Change an existing deck

Read the slide's code, its handout section and `src/plan.js` before editing.
Make the change, then run the verification loop on every build you touched.
If the change adds, removes or moves a slide, or changes a result the talk
relies on, follow "Keep everything in sync" below.

## The verification loop

After every change, in order:

1. `npm run data` if results or the exporter changed, then `npm run build`.
2. `npm run check`. It must report no failures and no warnings.
3. Screenshot every build you changed, then **look at the image**:
   `npm run shot -- <slide-id> all <dir>` takes every build of a slide,
   `npm run shot -- all <dir>` every build of the deck, both in one browser;
   `npm run shot -- <slide-id> <build> <png> [keys...]` takes one build,
   after key presses that step an interactive slide. The checks see text against text only: a label crossing a
   curve, a legend running into a chip row, a wrapped axis note sitting on a
   panel title, a tick label lost in a lookup all pass the checks and are
   obvious in a screenshot.
4. For interactive slides, screenshot the states a presenter will reach (each
   chip combination that changes the layout, the first and a later item).

Report what you checked and what you saw; don't claim a slide looks right
without having read its screenshot.

## Principles

These came from mistakes; the reasons matter more than the rules.

- **Numbers come from data, never from the keyboard.** A typed number goes
  stale the next time the analysis reruns, and then the slide, the notes and
  the handout disagree. Read every value from `res`; format it with `num`,
  `signed`, `pct`, `money`, `ci` and `span` from `src/data.js` (true minus
  signs, no "−0.0"); quote the handout's numbers from `npm run notes`.
  Arithmetic that only rearranges exported values for display (a total, a
  count, a range, the gap between two numbers on screen) may happen in the
  exporter or a slide. A new estimate, interval, test or fit may not: it
  belongs in the analysis.
- **Claims follow the intervals.** A title that says "B is higher" must be
  computed from the interval excluding zero, with a neutral fallback. Name the
  metric and coordinate system a number lives in: the same quantity can
  differ a lot between, for example, raw and standardized units.
- **If a source cannot be found, say so.** Never substitute a proxy (a total
  for the component the slide needs, one dataset's file for another's)
  or fill a gap silently. Report where you looked, run what is available, and
  ask for the rest.
- **New analyses are written down before they run.** When a slide needs a
  result the analysis doesn't have, add the analysis to the repository's
  specification first (what, how, the reading rule), label it post hoc, run
  it in the analysis code (not in the deck), record its results, and only
  then export and plot it. If the user redefines it midway, say so in the
  specification rather than rewriting history. If the repository has no
  specification document, ask where to keep one. If the analysis lives
  elsewhere, or you may not edit or run it, write the specification in the
  deck's README under "Requested analyses", tell the user, and leave the
  slide out until the results exist; never compute the result in the deck or
  the exporter instead.
- **When a result changes the story, change every place that tells it.** The
  headline slide, the conclusion slide, earlier slides' "the next slide shows"
  notes, the backups and the handout. Search for the old claim.
- **Same axes, same bins, same colours.** Panels that are compared share
  their x and y limits; groups compared along the same variable (age, dose,
  time) use the same bins; a group keeps its colour on every slide. See `references/figures.md`.
- **No records about individual people by default.** Export aggregates. If
  the presenter asks for individual points about people (study participants,
  patients, customers, users), export the minimum (no IDs, rounded values),
  state it in the manifest's `individual_level` and the README, keep
  identifiers out of the payload (`FORBIDDEN` in `plan.js`), and remind the
  user to check the data use agreements or privacy terms that cover the data
  before sharing the file. Records that describe no one (sensor readings,
  simulation runs) can be plotted individually when a slide needs them.
- **Be honest in the narration.** Notes give the estimate with its interval,
  the caveat that applies, and what a result does not show. Do not oversell
  a post hoc finding or bury one that contradicts the story.

## Keep everything in sync

A structural change touches more than the slide:

- **Adding, removing or retiming a slide:** update `src/plan.js`, then the
  handout's totals ("N main slides, T seconds") and its slide headings.
- **Renumbering:** search the slides, backups, handout and README for
  "slide N" and "slides N–M" references and fix every one; prefer naming a
  slide by what it shows ("the group-difference slide") in notes, which survives
  renumbering.
- **Changing a result:** rerun the exporter, rebuild, and reread every cue
  and note that quotes it (`npm run notes`), plus the handout.

## Running analyses for a slide

Heavy computations (model draws, bootstraps, GPU work) belong in the
analysis code, with their outputs cached by the parameters that determine
them so a rerun of a downstream step doesn't recompute them. Run long jobs in
the background, and follow any limits the project or the user sets on memory,
GPU and threads.
