# Data and provenance

## Contents

- The exporter
- The manifest
- Finding a data source
- Data about individual people
- Adding an analysis for a slide

## The exporter

`scripts/export_data.py` is the only bridge between the analysis and the
deck. It reads result tables and writes `data/aggregates.json` (and any
other JSON the slides import), plus `data/source-manifest.json`.

- Read every table through `table(name, key)`: it records the file under the
  slide's source key, which the manifest hashes and the notes panel lists.
  A slide's `sourceKeys` names those keys. Record a source that is not a
  table (the plan whose decision rule a slide quotes, a protocol) with
  `record(path, key)`, so it is hashed and listed too.
- Select rows with `one(rows, **match)`, which fails unless exactly one row
  matches, so a renamed column or a duplicated row stops the export instead
  of silently exporting the wrong number.
- Store estimates as `{est, lo, hi}` (`est()`), proportions as shares, and
  round only for size, at a precision finer than any slide shows.
- **Reproduce before you write.** When the exporter recomputes something the
  analysis already published (group counts, a calibration histogram, a
  median), compare and raise on a mismatch. If two tables disagree at the
  precision shown, record it in the manifest's `discrepancies` and say which
  one the slide uses.
- Do not fit models or redefine statistics in the exporter: compute new
  results in the analysis code, then export them. Arithmetic that only
  rearranges exported values for display (totals across groups, counts left
  out of a table, the range of a series) is fine here; write each such step
  in `extraction_notes`.
- If an export needs heavy computation (model draws on a GPU), cache it
  under `.cache/` keyed by its parameters, and keep anything with identifiers
  there too, never in `data/`.

In a real project the exporter usually runs in the analysis's environment
with pandas; the template's standard-library version shows the pattern.
`npm run data` runs it with the first of `python3`, `python` and `py -3`
that works, or with the command in `PYTHON` when it is set, for example
`PYTHON="uv run --project ../.. python" npm run data`, or the path to the
analysis's virtual-environment or conda Python.

## The manifest

`data/source-manifest.json` lists, for each source file: its path, SHA-256,
size, modification time and the source keys that read it; plus the
generator, extraction notes (one line per non-obvious choice: which rule,
which subset, which rounding), discrepancies, and an `individual_level`
statement. The notes panel shows each slide's files with short hashes, so a
number on screen can be traced while presenting.

## Finding a data source

Before searching, read the repository's own code and configuration for the
path: the scripts that built the analysis's dataset usually name the raw
source (for example a path or a `source = "…"` setting in a config file), and
the same source tends to hold related tables (other measures recorded beside
the ones already used). Then look there, directly, rather than searching
whole drives.

If a variable is missing for part of the data (one source reports only a
total where the others report the component the slide needs), say so
before going further: list where you looked, run what is available, and ask
for the rest. Never substitute a different variable under the same name.

When matching records taken at different times (a measurement to the
observation it describes), use the dataset's own linking keys where they
exist, a stated time window otherwise (for example the nearest record within
6 months), and report the gaps you accepted.

## Data about individual people

The default is aggregates only: counts, means, intervals, bins, quantiles.
This holds for any data about people: study participants, patients,
customers, users, employees. If the presenter asks for individual points:

- export the minimum: no IDs, values rounded (ages to 0.1 year, for
  example), no more columns than the slide draws;
- state it in the manifest's `individual_level` and in the README;
- add every identifier format to `FORBIDDEN` in `src/plan.js` so the checks
  scan the built file;
- tell the user to check the data use agreements, consent terms or privacy
  policy that cover the data before sharing the HTML.

Records that describe no one (sensor readings, simulation runs, benchmark
timings) can be plotted individually when a slide needs them; say so in
`individual_level`.

## Adding an analysis for a slide

When a slide needs a result the analysis doesn't have yet:

1. **Write the specification first**, in the analysis's own plan document
   (a roadmap, protocol, preregistration or design document), marked post
   hoc, with the date: what is computed, on which data, how, which
   estimands, and the reading rule if
   the result will be read as support or not. Write it before running
   anything. If the repository has no such document, ask the user where to
   keep one rather than inventing it.
2. **Implement it in the analysis code** as its own stage, with checks that
   reproduce existing numbers (the unchanged controls give the saved scores;
   a new curve agrees with an older estimate within Monte Carlo error) and
   unit tests for new functions.
3. **Run it**, in the background for long jobs and within any limits the
   project or the user sets on memory, GPU and threads; cache expensive
   intermediate results keyed by their parameters.
4. **Record the results** in the analysis's findings document: the numbers
   with intervals, what they establish, and what they don't.
5. **Then export and plot.** The slide's provenance names the new tables
   and says "post hoc"; the notes say when the analysis was added.

If the user changes the definition midway (a different summary statistic,
a different set of bins), update the
specification to say what changed and why, remove the superseded outputs, and
keep only the current version on the slides.

If the analysis is not in this repository, or you may not edit or run it (a
collaborator's results, a folder you were told to leave unchanged, a
pipeline whose data or environment you don't have), stop after step 1:
write the specification in the deck's README under a "Requested analyses"
heading, tell the user, and leave the slide out until its results exist.
Never compute the result in the deck or the exporter instead.
