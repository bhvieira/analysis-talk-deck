// Static export: one PNG per main slide at its final build, and a PDF.
//   node scripts/export-static.mjs                 main slides, final builds
//   node scripts/export-static.mjs --builds        every build of every main slide
//   node scripts/export-static.mjs --backup        add the backup slides
//   node scripts/export-static.mjs --out DIR       output folder (default dist/static)
import { mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch, deckUrl, offlinePage } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const args = process.argv.slice(2);
const builds = args.includes('--builds');
const backup = args.includes('--backup');
const outIndex = args.indexOf('--out');
const out = outIndex >= 0 ? args[outIndex + 1] : join(root, 'dist', 'static');

const query = `?print=${builds ? 'builds' : 'final'}${backup ? '&backup=1' : ''}`;
const browser = await launch();
const page = await offlinePage(browser, { width: 1600, height: 900 });
await page.goto(deckUrl(join(root, 'dist', 'presentation.html'), query));
await page.evaluate(() => document.fonts.ready);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const pages = await page.$$('.page');
for (const p of pages) {
  const label = await p.getAttribute('data-slide');
  const b = await p.getAttribute('data-build');
  const name = `slide-${label.padStart(2, '0')}${builds ? `-build-${b}` : ''}.png`;
  await p.screenshot({ path: join(out, name) });
}
await page.pdf({ path: join(out, builds ? 'presentation-builds.pdf' : 'presentation.pdf'), width: '1600px', height: '900px', printBackground: true });
if (page.remoteRequests.length) console.error('remote requests blocked:', page.remoteRequests);
console.log(`exported ${pages.length} pages to ${out}`);
await browser.close();
