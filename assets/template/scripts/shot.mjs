// Screenshot slides to check what the checks cannot: text crossing marks,
// crowded legends, layout. Every form uses one browser.
//   node scripts/shot.mjs <slide id or number> <build> <out.png> [keys...]
//   node scripts/shot.mjs <slide id or number> all <dir>   every build of one slide
//   node scripts/shot.mjs all <dir>                        every build of every slide
//   node scripts/shot.mjs by-age 2 /tmp/by-age-2.png
//   node scripts/shot.mjs by-age 1 /tmp/step.png ArrowDown ArrowDown
//   node scripts/shot.mjs by-age all /tmp/shots
// Builds are 1-based, as in the URL. The "all" forms name files
// <number>-<id>-<build>.png, for example 03-by-age-2.png or
// B1-backup-sources-1.png. Read the PNGs back and look at them.
import { mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, deckUrl, offlinePage } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'dist', 'presentation.html');
const args = process.argv.slice(2);
const usage = () => {
  console.error('usage: node scripts/shot.mjs <slide id or number> <build> <out.png> [keys...]\n'
    + '       node scripts/shot.mjs <slide id or number> all <dir>\n'
    + '       node scripts/shot.mjs all <dir>');
  process.exit(2);
};
const wholeDeck = args[0] === 'all';
const oneSlide = !wholeDeck && args[1] === 'all';
if (wholeDeck ? !args[1] : oneSlide ? !args[2] : !(args[0] && args[2])) usage();

const browser = await launch();
const page = await offlinePage(browser, { width: 1600, height: 900 });
await page.goto(deckUrl(file, '', '#/1/1'));
await page.evaluate(() => document.fonts.ready);
const slides = await page.evaluate(() => {
  const main = window.deckSlides.filter((s) => !s.backup).length;
  return window.deckSlides.map((s, i) => ({ id: s.id, n: s.backup ? `B${i - main + 1}` : String(i + 1), builds: s.states.length }));
});
const find = (target) => {
  const s = slides.find((x) => x.n === target || x.id === target);
  if (!s) {
    console.error(`no slide with id or number ${target}`);
    process.exit(2);
  }
  return s;
};

async function shoot(s, build, out, keys = []) {
  await page.goto(deckUrl(file, '', `#/${s.n}/${build}`));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(800);
  for (const k of keys) await page.keyboard.press(k);
  if (keys.length) await page.waitForTimeout(800);
  await page.screenshot({ path: out });
  console.log(`slide ${s.n}, build ${build}${keys.length ? `, after ${keys.join(' ')}` : ''}: ${out}`);
}

if (wholeDeck || oneSlide) {
  const dir = wholeDeck ? args[1] : args[2];
  mkdirSync(dir, { recursive: true });
  for (const s of wholeDeck ? slides : [find(args[0])]) {
    for (let b = 1; b <= s.builds; b++) await shoot(s, b, join(dir, `${s.n.padStart(2, '0')}-${s.id}-${b}.png`));
  }
} else {
  const [target, build, out, ...keys] = args;
  await shoot(find(target), build, out, keys);
}
await browser.close();
