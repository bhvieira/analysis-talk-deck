# Figures

Each rule below fixed a figure that confused an audience or the presenter.
The helpers in `src/figures.js` already implement the mechanical parts.
Where general charting guidance disagrees (hover, tooltips, dark mode, text
in text colours only), these rules win for slides: nobody hovers over a
projected slide, and a value label at 24 px or larger may take its group's
colour, since every group colour has 3:1 contrast on the background.

## Contents

- Axes and titles
- Panels
- Comparing groups: bins and means
- Transformed scales
- Choosing what to plot
- When you plot a fitted model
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
- **Both titles the same size.** `xAxis` and `yAxis` draw their titles at
  24 px by default; on a crowded slide, pass the same `labelSize` to both.
- **No line through a label.** When a label must sit on a reference line or a
  grid line (a group name crossing the zero line), pass `halo: true` to
  `text()`: a stroke in the background colour hides the line behind it.

## Panels

- **Panels that are compared share their axis limits, x and y.** Compute
  the domain over every visible panel (and every series a build shows), then
  build each panel's scale from it. Different scales per panel make a small
  change in one dataset look as large as a big change in another.
- When a build adds data outside the current range, recompute the shared
  domain in `onState` so the scale widens on that build; say so in the notes.
- Lay panels out with `panelGrid(area, k)`: one row for one or two panels,
  two columns otherwise. Title each panel (dataset, site, segment) inside its
  box.
- Each panel's own summary line (for example "oldest − youngest bin: −2.4
  [−2.7, −2.0]") fits on at most two short lines; long lines run past the
  margin on the right-hand panels.

## Comparing groups: bins and means

- **Groups compared along a continuous variable use the same bins**, whether
  the variable is age, dose, time or price. Define the bins once, on the
  reference group (equal-count, or fixed widths such as 5-year age bins), and
  assign every other group's observations to them, with boundaries halfway
  between neighbouring reference bins. Separate bins per group put their
  points at different x values and invite false comparisons.
- Drop bins with too few observations (for example fewer than 5) rather than
  plot noise, and say how many were left out.
- Plot each group's **mean at its own mean x value in the bin, with a
  vertical interval only** (`meanDot`); horizontal spans clutter when several
  groups share a bin. The reference group may keep a faint horizontal line
  showing the bin's range.
- **No individual points unless asked.** Means with intervals carry the
  comparison. Points that describe individual people raise privacy and
  data-use questions (see `references/data-and-provenance.md`), and with long
  tails any individual points force a scale that flattens everything else.

## Transformed scales

When a quantity is plotted on a transformed scale to spread its extremes (a
log, a normal score of a probability), **keep the spacing but label the ticks
with the original quantity**: a log axis labelled 1, 10, 100; a probit axis
with ticks at Φ⁻¹(p) labelled "5%", "50%", "99.9%". Name the axis by what the
numbers mean, not by the transform. Mark and explain any cap (values clipped
at a limit sit in a row at the edge). `probit()` is in `src/data.js`.

## Choosing what to plot

- **The summary must mean something as a whole.** Summing variances across
  incommensurable measures, or averaging scores on different scales, gives a
  number nobody can interpret; prefer a quantity defined on all of them at
  once, and per-variable views on the same footing.
- If a variable's natural zero matters (a spread, a count), start the axis
  at zero; otherwise fit the data with `nice()`.
- Mark boundaries that explain a pattern (a policy change, the edge of the
  range a model was fitted on) with a light dashed line and a note.

## When you plot a fitted model

These rules apply when a slide shows a model's predictions with their spread:
a regression curve with its bands, a forecast, a reference distribution that
observations are compared against.

- When the question is about change across a variable, show the model's
  curve, the held-out data's binned means and the change from the first to
  the last bin with its interval.
- A curve estimated by Monte Carlo jitters if each x gets independent draws.
  Use **the same base draws at every x** (common random numbers) and enough
  of them; check the smooth curve against an independent estimate (the mean
  difference should be about zero and the spread consistent with that
  estimate's standard error). Cache the draws keyed by their count, seed and
  grid.
- Show the model's spread around its mean with **thin percentile lines**
  (5th, 50th, 95th of the model's own distribution), the mean thick. For two
  subgroups shown as one, take percentiles of the pooled, weighted draws, not
  the average of each subgroup's percentiles.
- To show where observations fall in the model's predicted distribution, plot
  the share of that distribution above each observed value on a probit axis
  labelled in percent (see "Transformed scales"), named "Share of the
  predicted distribution above the observed value". Values clipped at
  1 − 10⁻⁶ sit in a row at the top: mark and explain the cap.
- For a summary across several modelled variables, prefer a joint quantity
  the model defines (for a probabilistic model, the joint log likelihood of
  each observation) over sums or averages of per-variable scores.

## Intervals, numbers and ticks

- Every estimate carries its interval; the notes give n.
- Use `num`, `signed`, `pct`, `money`, `ci`, `span` from `src/data.js`: true
  minus signs, no "−0.0", signs on differences, "1.4–2.6" for one-sided
  ranges and "−0.2 to +0.3" when a range crosses zero. Amounts take their
  currency symbol after the sign ("−€0.75"): `money(v, '€')`, or
  `ci(v, 2, { sign: true, symbol: '€' })` for "+€0.35 [0.13, 0.58]". Describe a fall as a positive
  magnitude ("falls by 1.4–2.6") rather than a double negative.
- Ticks must not repeat after rounding: when a scale's `ticks()` gives
  halves but the format shows integers, filter to integers. Rounding keys
  (`Math.round(x * 1e5) / 1e5`) before using floats as lookup keys.

## Colour, legends and small diagrams

- One colour per group on every slide (the reference group grey; the others
  from `C.g2`, `C.g3`); a highlight colour for thresholds and flags; light
  variants (`C.g1Light`, `C.g2Light`, `C.g3Light`) for secondary marks.
  Any colour you add needs 3:1 contrast or more on the background and must
  stay distinct from the others in colour-deficient vision.
- **Text contrast.** `npm run check` fails text below 4.5:1 contrast with
  what is behind it, or below 3:1 at 24 px or larger, so coloured text under
  24 px (a group colour, the highlight) fails. For SVG text drawn over a
  filled shape, set `data-bg` to the shape's colour on the text or its group,
  so the check compares against the shape.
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
