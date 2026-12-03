# Analysis talk deck

A [Claude Code](https://code.claude.com/docs) skill that turns your analysis
results into a talk: one self-contained HTML file that runs offline, with
builds on every slide, speaker notes, a presenter window, and a record of the
result file behind every number. Use it for a lab meeting, a conference, a
team review, or a client presentation.

![A slide from the example deck: score by age at two sites, with a model's
mean and percentile lines and three groups' means with 95%
intervals.](docs/by-age.png)

## What the skill does

When you ask Claude Code for a talk on your results, the skill has Claude do
the following:

- Scaffold a deck from the starter in `assets/template/`: an esbuild and d3
  project that builds `dist/presentation.html` with its fonts, styles, data,
  and code inlined.
- Export every number from your result tables through one script, which also
  writes a manifest with each source file's SHA-256 hash. Slides read their
  numbers from that export instead of having them typed in, and a title that
  states a result is computed from the result's interval.
- Write each slide as a list of builds, each with a one-line cue and spoken
  notes. The deck has a presenter window, an overview, a notes panel, links
  to every build, and a print mode.
- Check the built file in headless Chromium at two window sizes for text off
  the canvas, overlapping text, and overflowing blocks, and check the planned
  slide count and timing, the controls, and the payload for identifiers and
  remote requests. Claude also screenshots every build it changes and looks
  at it.
- Write a slide-by-slide handout from the rendered notes.

The skill's rules came from mistakes in earlier talks: compared panels share
their axes, a group keeps its color on every slide, every estimate carries its
interval, the deck holds no records about individual people unless you ask
for them, and a post hoc analysis is written down before it runs. The details are in
[`references/`](references/).

## Requirements

- Claude Code. Building a deck needs `npm install` and a local browser, so the
  skill doesn't work as an uploaded skill in the Claude apps or the Claude
  API.
- Node.js 20 or later.
- Python 3 for the export script. The analysis itself can use any language:
  the exporter reads its result tables.
- Chromium for Playwright, installed once per machine with
  `npx playwright-core install chromium`. Claude runs this command when a deck
  needs it.

## Install

Install the skill as a plugin, or clone it as a personal skill.

### Install as a plugin

In Claude Code, run the following commands:

```text
/plugin marketplace add bhvieira/analysis-talk-deck
/plugin install analysis-talk-deck@analysis-talk-deck
```

To get later changes, run
`claude plugin update analysis-talk-deck@analysis-talk-deck`, or turn on
auto-update for the marketplace under `/plugin`.

### Install as a personal skill

Clone the repository into your skills folder:

```sh
git clone https://github.com/bhvieira/analysis-talk-deck ~/.claude/skills/analysis-talk-deck
```

To get later changes, run `git pull` in that folder. To use the skill in one
project only, clone it into that project's `.claude/skills/` folder instead.

## Use the skill

Open Claude Code in the repository that holds your analysis and ask in your
own words, for example:

- "Make a 15-minute lab-meeting talk from the results in `analysis/results/`."
- "Make a 10-minute talk for the product review from the A/B test results in
  `reports/checkout-test/`."
- "Add a slide that compares the three groups by age."
- "The axis labels on the group-difference slide overlap. Fix them."

Claude asks only for what the conversation and the repository don't answer:
the audience, the length, the story, and whether any values about individual
people can appear.

To try the starter without Claude, copy `assets/template/` to a new folder and
run the following commands in it:

```sh
npm install
npx playwright-core install chromium
npm run data
npm run build
npm run check
```

Then open `dist/presentation.html` in a browser and press `?` to list the
controls.

## Repository layout

| Path | Contents |
| --- | --- |
| `SKILL.md` | The skill: when it applies, the workflow, the verification loop, and the principles. |
| `references/` | Detail that Claude reads when a task needs it: architecture, figures, data and provenance, and notes and the handout. |
| `assets/template/` | The starter deck, with four example slides and synthetic example results. |
| `.claude-plugin/` | The plugin manifest and a marketplace that lists this one plugin. |
| `docs/` | The screenshot in this README. |

## License

This project is licensed under the MIT License. For details, see
[`LICENSE`](LICENSE).
