# Notes and handout

## Contents

- Cues and notes
- The handout
- Keeping text in sync
- Style

## Cues and notes

Each state carries a **cue** and **notes**; the notes panel and the presenter
window show them with the next cue, the plan's timing and the slide's
sources.

- **Cue:** one line the presenter can glance at: what this build shows and
  its key number. "B − A: +0.82 [0.55, 1.09]." Built from the data.
- **Notes:** what is on screen and how to read it (axes, marks, colours), the
  result with its interval and n, the caveat that applies, and the bridge to
  the next build or slide. Speakable sentences, no bullet lists.
- Explain each new metric the first time it appears, in plain words, and the
  first time an axis uses a transformed scale.
- Refer to other slides by what they show ("the group-difference slide"), not
  by number, so renumbering can't break the notes.
- When a reading is post hoc, or a family of results was added after the
  prespecified ones, the notes say so once.

## The handout

`HANDOUT.md` is the slide-by-slide companion for readers who weren't there
and for the presenter's rehearsal. Generate its raw material with
`npm run notes` (rendered titles, tags, cues, notes and provenance, numbers
filled in) and write from that; never retype numbers.

Structure:

```markdown
### Slide 5: Group B scores higher than group A (90 s)

Tag: "Difference in mean score against group A, with 95% intervals". One
sentence on the plot's layout: axes, ranges, what each mark is.

1. **B.** On screen: "Group B − group A", +0.82 [0.55, 1.09] (purple).
   Narration: …
2. **C.** On screen: …
   Narration: …

Sources: `effects.csv`.
```

- "On screen" quotes visible text verbatim, including its spelling; describe
  marks and colours briefly.
- "Narration" paraphrases the notes, with the same numbers.
- Interactive slides: say what the controls are and what the default view is.
- Open with how to read the handout, an "About the talk" section (question,
  data, format, total slides and time), key terms, and close with backups and
  a "Provenance, caveats, and known discrepancies" section that names every
  post hoc analysis and where it is recorded.

## Keeping text in sync

After any change that alters what a slide shows or says:

1. Rebuild and run `npm run notes -- <slide-id>`.
2. Update that slide's handout section: on-screen text, builds, narration,
   sources.
3. If slides were added, removed or moved: renumber the handout's headings,
   search all text (`slides.js`, `backup.js`, `HANDOUT.md`, `README.md`) for
   "slide N" and "slides N–M" and fix them, and update the totals in the
   handout and README to match `src/plan.js`.
4. If a result changed: reread every cue and note that quotes it, and every
   slide that builds on it (the conclusion, the "next slide shows" notes, the
   backups).

## Style

Write notes, the handout and the README in plain, direct prose: active
voice, present tense, short sentences, defined terms, sentence-case headings,
the serial comma, no "simply" or "just". If the user has a writing-style
skill (for example a Google developer documentation style skill), apply it to
this prose. Code, identifiers and quoted on-screen text keep their own form.
