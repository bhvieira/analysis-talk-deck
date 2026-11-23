# Figures

Each rule below fixed a figure that confused an audience or the presenter.
The helpers in `src/figures.js` already implement the mechanical parts.

## Contents

- Axes and titles
- Panels
- Comparing groups: bins and means
- Model curves and their spread
- Transformed scales
- Choosing what to plot
- Intervals, numbers and ticks
- Colour, legends and small diagrams
- Lines that mislead

## Axes and titles

- **Y titles run along the axis, rotated, left of the tick labels**, never
  as a line of text above the plot. `yAxis(..., { label })` does this; for
  a grid of panels use one rotated title down the grid's left edge and one x
  title under it (`gridTitles`). Leave room: shift the plot right rather than
  push the title into the margin.
- **Units in every title**: "Response time (ms)", "Concentration (mg/L)".
- **X titles under the axis**, centred.

## Panels

- **Panels that are compared share their axis limits, x and y.** Compute
  the domain over every visible panel (and every series a build shows), then
  build each panel's scale from it. Different scales per panel make a small
  change in one dataset look as large as a big change in another.
- When a build adds data outside the current range, recompute the shared
  domain in `onState` so the scale widens on that build; say so in the notes.
- Lay panels out with `panelGrid(area, k)`: one row for one or two panels,
  two columns otherwise. Title each panel (dataset, sex) inside its box.
- Each panel's own summary line (for example "oldest − youngest bin: −2.4
  [−2.7, −2.0]") fits on at most two short lines; long lines run past the
  margin on the right-hand panels.

## Comparing groups: bins and means

- **Groups compared along a continuous variable use the same bins.** Define
  the bins once, on the reference group (equal-count, or fixed widths such as
  5-year age bins), and assign every other group's participants to them, with
  boundaries halfway between neighbouring reference bins. Separate bins per
  group put their points at different ages and invite false comparisons.
- Drop bins with too few participants (for example fewer than 5) rather than
  plot noise, and say how many were left out.
- Plot each group's **mean at its own mean age in the bin, with a vertical
  interval only** (`meanDot`); horizontal spans clutter when several groups
  share a bin. The reference group may keep a faint horizontal line showing
  the bin's age range.
- **No individual points unless asked.** Means with intervals carry the
  comparison; participant-level points raise data-use questions and, with
  long tails, force a scale that flattens everything else.

## Model curves and their spread

- A curve estimated by Monte Carlo jitters if each x gets independent draws.
  Use **the same base draws at every x** (common random numbers) and enough
  of them; check the smooth curve against an independent estimate (the mean
  difference should be about zero and the spread consistent with that
  estimate's standard error). Cache the draws keyed by their count, seed and
  grid.
- Show the model's spread around its mean with **thin percentile lines**
  (5th, 50th, 95th of the model's own distribution), the mean thick. For two
  groups pooled (both sexes), take percentiles of the pooled, weighted draws,
  not the average of each group's percentiles.

## Transformed scales

When a score is plotted on a transformed scale to spread its extremes (a
normal score of a probability, a log), **keep the spacing but label the ticks
with the original quantity**: ticks at Φ⁻¹(p) labelled "5%", "50%", "99.9%".
Name the axis by what the numbers mean ("Share of the predicted distribution
above the observed value"), not by the transform. Mark and explain any cap (values clipped at
1 − 10⁻⁶ sit in a row at the top). `probit()` is in `src/data.js`.

## Choosing what to plot

- **The summary must mean something as a whole.** Summing variances across
  incommensurable measures, or averaging scores on different scales, gives a
  number nobody can interpret; prefer a joint quantity the model defines (for
  a probabilistic model, the joint log likelihood of each observation) and
  per-variable views on the same footing.
- When the question is about change across a variable, show the model's
  curve, the held-out data's binned means and the change from the first to
  the last bin with its interval.
- If a variable's natural zero matters (a spread, a count), start the axis
  at zero; otherwise fit the data with `nice()`.
- Mark boundaries that explain a pattern (the edge of the training data's
  range, past which estimates behave differently) with a light dashed line
  and a note.

## Intervals, numbers and ticks

- Every estimate carries its interval; the notes give n.
- Use `num`, `signed`, `pct`, `ci`, `span` from `src/data.js`: true minus
  signs, no "−0.0", signs on differences, "1.4–2.6" for one-sided ranges and
  "−0.2 to +0.3" when a range crosses zero. Describe a fall as a positive
  magnitude ("falls by 1.4–2.6") rather than a double negative.
- Ticks must not repeat after rounding: when a scale's `ticks()` gives
  halves but the format shows integers, filter to integers. Rounding keys
  (`Math.round(x * 1e5) / 1e5`) before using floats as lookup keys.

## Colour, legends and small diagrams

- One colour per group on every slide (the reference group grey; the others
  from `C.g2`, `C.g3`); a highlight colour for thresholds and flags; light
  variants for secondary marks.
- Legends sit in the left column, a few short rows; check they don't wrap
  into the next element at both checked sizes. A legend that changes with
  the view (all variables together against one variable) should say which
  model the line is.
- Where several scores are compared (rows of performance metrics), a **small
  diagram per row** showing what each score measures (a shaded distribution,
  a point cloud with a contour, a fitted line with a residual) helps an
  audience more than a longer label. Draw them in the row's layer so they
  appear with it.

## Lines that mislead

Every line on a slide must help answer its title's question. A comparison
line whose meaning needs three caveats (for example an intervention that
changes more than it claims to) does more harm than good on a main slide:
move it to a backup and explain it there.
