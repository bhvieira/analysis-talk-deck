// Screenshot one slide at one build, after optional key presses, to check
// what the checks cannot: text crossing marks, crowded legends, layout.
//   node scripts/shot.mjs <slide id or number> <build> <out.png> [keys...]
//   node scripts/shot.mjs by-age 2 /tmp/by-age-2.png
//   node scripts/shot.mjs by-age 1 /tmp/step.png ArrowDown ArrowDown
// Builds are 1-based, as in the URL. Read the PNG back and look at it.
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, deckUrl, offlinePage } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'dist', 'presentation.html');
const [target, build = '1', out, ...keys] = process.argv.slice(2);
if (!target || !out) {
  console.error('usage: node scripts/shot.mjs <slide id or number> <build> <out.png> [keys...]');
  process.exit(2);
}
const browser = await launch();
const page = await offlinePage(browser, { width: 1600, height: 900 });
await page.goto(deckUrl(file, '', '#/1/1'));
const n = /^B?\d+$/.test(target)
  ? target
  : await page.evaluate((id) => {
      const i = window.deckSlides.findIndex((s) => s.id === id);
      if (i < 0) return null;
      const main = window.deckSlides.filter((s) => !s.backup).length;
      return window.deckSlides[i].backup ? `B${i - main + 1}` : String(i + 1);
    }, target);
if (!n) {
  console.error(`no slide with id ${target}`);
  process.exit(2);
}
await page.goto(deckUrl(file, '', `#/${n}/${build}`));
await page.evaluate(() => document.fonts.ready);
await page.waitForTimeout(800);
for (const k of keys) await page.keyboard.press(k);
await page.waitForTimeout(keys.length ? 800 : 0);
await page.screenshot({ path: out });
console.log(`slide ${n}, build ${build}${keys.length ? `, after ${keys.join(' ')}` : ''}: ${out}`);
await browser.close();
