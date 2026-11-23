// Dump every slide's title, tag, duration and each build's cue and notes as
// rendered, with the numbers filled in, for writing the handout. Quote the
// handout's numbers from here rather than retyping them.
//   node scripts/notes.mjs                 all slides, Markdown
//   node scripts/notes.mjs by-age closing  only these slide ids
//   node scripts/notes.mjs --json          JSON instead
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, deckUrl, offlinePage } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'dist', 'presentation.html');
const args = process.argv.slice(2);
const json = args.includes('--json');
const ids = args.filter((a) => !a.startsWith('--'));
const browser = await launch();
const page = await offlinePage(browser, { width: 1600, height: 900 });
await page.goto(deckUrl(file, '', '#/1/1'));
const slides = await page.evaluate(() => {
  const main = window.deckSlides.filter((s) => !s.backup).length;
  return window.deckSlides.map((s, i) => ({
    label: s.backup ? `B${i - main + 1}` : String(i + 1),
    id: s.id, title: s.title, tag: s.tag ?? '', seconds: s.durationSeconds, provenance: s.provenance ?? '',
    states: s.states.map((st) => ({ id: st.id, cue: st.cue, notes: st.notes ?? '' })),
  }));
});
await browser.close();
const chosen = ids.length ? slides.filter((s) => ids.includes(s.id)) : slides;
if (json) {
  console.log(JSON.stringify(chosen, null, 1));
} else {
  for (const s of chosen) {
    console.log(`### Slide ${s.label}: ${s.title} (${s.seconds} s)\n`);
    if (s.tag) console.log(`Tag: "${s.tag}".\n`);
    s.states.forEach((st, b) => console.log(`${b + 1}. **${st.id}.** Cue: ${st.cue}\n   Narration: ${st.notes}\n`));
    console.log(`Provenance: ${s.provenance}\n`);
  }
}
