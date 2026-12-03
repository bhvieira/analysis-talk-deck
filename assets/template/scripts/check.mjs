// Acceptance checks against dist/presentation.html.
//   node scripts/check.mjs
// Plan (src/plan.js): main slide count, total seconds, builds per slide.
// Payload: no forbidden identifiers or remote URLs. Every build at 1600 × 900
// and 1280 × 720: no text off the canvas, no overlapping text, no overflowing
// text blocks; text inside the 70 px side margins is a warning. Text
// contrast (WCAG AA) against what is behind it: 4.5:1 below 24 px, 3:1 from
// 24 px; dimmed layers are skipped, and SVG text drawn over a filled shape
// names that shape's colour with data-bg="#rrggbb" on itself or a parent. Controls:
// deep links, forward and back, reload, rapid presses, Home and End, number
// entry, overview, notes, black screen, reduced motion, replay, typing
// suppression, presenter window. Print mode.
//
// These checks see text against text only. Text crossing a curve, a legend
// running into a chip row, or a title wrapping into a panel all pass: look at
// screenshots (scripts/shot.mjs) of every build you changed.
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PLAN, FORBIDDEN } from '../src/plan.js';
import { launch, deckUrl, offlinePage } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = join(root, 'dist', 'presentation.html');
const failures = [];
const warnings = [];
const check = (ok, msg) => ok || failures.push(msg);

// ---------------------------------------------------------- payload scan
{
  const html = readFileSync(file, 'utf8');
  for (const pattern of FORBIDDEN) check(!pattern.test(html), `payload matches ${pattern}`);
}

const browser = await launch();
let plan = [];

// Geometry of every build at one viewport. Boxes are in design pixels.
async function geometry(viewport) {
  const page = await offlinePage(browser, viewport);
  await page.goto(deckUrl(file, '', '#/1/1'));
  await page.evaluate(() => document.fonts.ready);
  plan = await page.evaluate(() => window.deckSlides.map((s) => ({ id: s.id, backup: Boolean(s.backup), n: s.states.length, d: s.durationSeconds })));
  const main = plan.filter((s) => !s.backup);
  if (viewport.width === 1600) {
    check(main.length === PLAN.mainSlides, `${main.length} main slides; src/plan.js expects ${PLAN.mainSlides}`);
    const total = main.reduce((t, s) => t + s.d, 0);
    check(total === PLAN.seconds, `main durations sum to ${total} s; src/plan.js expects ${PLAN.seconds}`);
    for (const s of main) check(s.n >= PLAN.minBuilds && s.n <= PLAN.maxBuilds, `${s.id}: ${s.n} builds`);
  }
  for (let i = 0; i < plan.length; i++) {
    for (let b = 0; b < plan[i].n; b++) {
      const issues = await page.evaluate(
        ([i, b, contrast]) => {
          window.deck.show(i, b);
          const stage = document.querySelector('#viewport .stage');
          const sr = stage.getBoundingClientRect();
          const k = sr.width / 1600;
          const toDesign = (r) => ({ x0: (r.left - sr.left) / k, y0: (r.top - sr.top) / k, x1: (r.right - sr.left) / k, y1: (r.bottom - sr.top) / k });
          const visible = (el) => {
            const l = el.closest('[data-layer]');
            return !l || l.classList.contains('on');
          };
          const items = [];
          const slide = stage.querySelector('.slide');
          for (const t of slide.querySelectorAll('svg text')) {
            if (visible(t) && t.textContent.trim()) items.push({ key: t, label: t.textContent.slice(0, 40), boxes: [toDesign(t.getBoundingClientRect())] });
          }
          const walker = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
          for (let n = walker.nextNode(); n; n = walker.nextNode()) {
            const host = n.parentElement;
            if (host.closest('svg') || !n.textContent.trim() || !visible(host)) continue;
            const range = document.createRange();
            range.selectNodeContents(n);
            const boxes = [...range.getClientRects()].map(toDesign).filter((r) => r.x1 - r.x0 > 1);
            if (boxes.length) items.push({ key: host.closest('.txt, .slide-title, .slide-tag, .slide-num, td, th') ?? host, label: n.textContent.trim().slice(0, 40), boxes });
          }
          const out = [];
          for (const it of items) {
            for (const r of it.boxes) {
              if (r.x0 < 0 || r.y0 < 0 || r.x1 > 1600 || r.y1 > 900) out.push(`off canvas: "${it.label}"`);
              else if (r.x0 < 70 || r.x1 > 1530 || r.y1 > 880) out.push(`margin: "${it.label}" [${r.x0.toFixed(0)}, ${r.y0.toFixed(0)}, ${r.x1.toFixed(0)}, ${r.y1.toFixed(0)}]`);
            }
          }
          for (let p = 0; p < items.length; p++) {
            for (let q = p + 1; q < items.length; q++) {
              if (items[p].key === items[q].key) continue;
              for (const r of items[p].boxes) {
                for (const s of items[q].boxes) {
                  const w = Math.min(r.x1, s.x1) - Math.max(r.x0, s.x0);
                  const h = Math.min(r.y1, s.y1) - Math.max(r.y0, s.y0);
                  if (w > 2 && h > 4) out.push(`overlap: "${items[p].label}" × "${items[q].label}"`);
                }
              }
            }
          }
          for (const d of slide.querySelectorAll('.txt, .slide-title')) {
            if (visible(d) && d.scrollWidth > d.clientWidth + 1) out.push(`overflow: "${d.textContent.trim().slice(0, 40)}"`);
          }
          // Text contrast, once per build (it does not depend on the window).
          if (contrast) {
            const rgb = (s) => {
              if (s.startsWith('#')) return { r: parseInt(s.slice(1, 3), 16), g: parseInt(s.slice(3, 5), 16), b: parseInt(s.slice(5, 7), 16), a: 1 };
              const m = s.match(/[\d.]+/g).map(Number);
              return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 };
            };
            const mix = (fg, bg, a) => ({ r: fg.r * a + bg.r * (1 - a), g: fg.g * a + bg.g * (1 - a), b: fg.b * a + bg.b * (1 - a) });
            const lum = (c) => [c.r, c.g, c.b]
              .map((v) => v / 255)
              .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4))
              .reduce((sum, v, j) => sum + v * [0.2126, 0.7152, 0.0722][j], 0);
            const behind = (el) => {
              const hint = el.closest('[data-bg]');
              if (hint) return rgb(hint.dataset.bg);
              for (let e = el.closest('svg') ?? el; e; e = e.parentElement) {
                const c = rgb(getComputedStyle(e).backgroundColor);
                if (c.a > 0) return mix(c, { r: 255, g: 255, b: 255 }, c.a);
              }
              return { r: 255, g: 255, b: 255 };
            };
            const texts = new Set(slide.querySelectorAll('svg text'));
            const tw = document.createTreeWalker(slide, NodeFilter.SHOW_TEXT);
            for (let n = tw.nextNode(); n; n = tw.nextNode()) {
              if (n.textContent.trim() && !n.parentElement.closest('svg')) texts.add(n.parentElement);
            }
            for (const el of texts) {
              if (!el.textContent.trim() || !visible(el) || el.closest('.dim') || !el.getClientRects().length) continue;
              const cs = getComputedStyle(el);
              const isSvg = el instanceof SVGElement;
              const paint = isSvg ? cs.fill : cs.color;
              if (!paint.startsWith('rgb')) continue;
              const fg = rgb(paint);
              const bg = behind(el);
              const alpha = fg.a * parseFloat(cs.opacity) * (isSvg ? parseFloat(cs.fillOpacity) : 1);
              const [l1, l2] = [lum(mix(fg, bg, alpha)), lum(bg)];
              const ratio = (Math.max(l1, l2) + 0.05) / (Math.min(l1, l2) + 0.05);
              const size = parseFloat(cs.fontSize);
              const need = size >= 24 ? 3 : 4.5;
              if (ratio < need) out.push(`contrast: "${el.textContent.trim().slice(0, 40)}" ${ratio.toFixed(2)}:1 at ${Math.round(size)} px; needs ${need}:1`);
            }
          }
          return [...new Set(out)];
        },
        [i, b, viewport.width === 1600],
      );
      const label = plan[i].backup ? `B${i - main.length + 1}` : `${i + 1}`;
      for (const msg of issues) (msg.startsWith('margin') ? warnings : failures).push(`${viewport.width}×${viewport.height} ${label}.${b + 1} ${msg}`);
    }
  }
  if (page.remoteRequests.length) check(false, `remote requests: ${page.remoteRequests.join(', ')}`);
  await page.context().close();
}

await geometry({ width: 1600, height: 900 });
await geometry({ width: 1280, height: 720 });

// --------------------------------------------------------------- controls
{
  const main = plan.filter((s) => !s.backup);
  const backups = plan.length - main.length;
  const multi = main.findIndex((s, i) => i > 0 && s.n >= 2);
  const page = await offlinePage(browser, { width: 1280, height: 720 });
  const state = () => page.evaluate(() => window.deck.state);
  const key = (k) => page.keyboard.press(k);
  if (multi > 0) {
    await page.goto(deckUrl(file, '', `#/${multi + 1}/2`));
    let s = await state();
    check(s.index === multi && s.build === 1, `deep link #/${multi + 1}/2 opened ${s.label}.${s.build + 1}`);
    await key('ArrowLeft');
    await key('ArrowLeft');
    s = await state();
    check(s.index === multi - 1 && s.build === main[multi - 1].n - 1, `back from the first build should open the previous slide at its last build, got ${s.label}.${s.build + 1}`);
    await key('Space');
    s = await state();
    check(s.index === multi && s.build === 0, 'Space after the last build should open the next slide');
    check((await page.evaluate(() => location.hash)) === `#/${multi + 1}/1`, 'hash does not follow the state');
    await page.reload();
    s = await state();
    check(s.index === multi && s.build === 0, 'reload did not restore the state');
    for (let n = 0; n < 6; n++) await key('ArrowRight');
    await page.waitForTimeout(900);
    const settled = await page.evaluate(() => {
      const st = window.deckSlides[window.deck.state.index].states[window.deck.state.build];
      const show = new Set(st.show);
      return [...document.querySelectorAll('#viewport .stage .slide [data-layer]')].every((el) => {
        const on = el.getAttribute('data-layer').split(/\s+/).some((n) => show.has(n));
        const op = Number(getComputedStyle(el).opacity);
        return on ? op > 0.15 : op === 0;
      });
    });
    check(settled, 'layers did not settle to the requested state after rapid presses');
  }
  await key('End');
  let s = await state();
  check(s.index === main.length - 1 && s.build === main[main.length - 1].n - 1, 'End should open the completed last main slide');
  await key('ArrowRight');
  check((await state()).index === main.length - 1, 'advancing past the last main slide should not enter the backups');
  await key('Home');
  check((await state()).index === 0, 'Home did not open slide 1');
  for (const d of String(main.length)) await key(d);
  await key('Enter');
  check((await state()).index === main.length - 1, 'number + Enter did not open the last main slide');
  if (backups) {
    for (const d of String(main.length + 1)) await key(d);
    await key('Enter');
    check((await state()).label === 'B1', 'number + Enter did not open backup B1');
  }
  await key('Home');
  await key('o');
  check((await page.$$eval('#overview.open .ov-item', (els) => els.length)) === plan.length, 'overview does not show every slide');
  await key('Escape');
  await key('n');
  const cue = await page.$eval('#notes-panel .np-cue', (el) => el.textContent);
  const expected = await page.evaluate(() => window.deckSlides[window.deck.state.index].states[window.deck.state.build].cue);
  check(cue === expected, 'notes panel does not show the current cue');
  await key('n');
  await key('b');
  check(Boolean(await page.$('#black.open')), 'B did not black the screen');
  await key('b');
  await key('m');
  check(await page.evaluate(() => document.documentElement.classList.contains('reduced')), 'M did not enable reduced motion');
  await key('m');
  await page.evaluate(() => {
    const input = document.createElement('input');
    input.id = 'probe-input';
    document.body.appendChild(input);
    input.focus();
  });
  const before = await state();
  await key('ArrowRight');
  const after = await state();
  check(before.index === after.index && before.build === after.build, 'navigation keys were not suppressed while typing');
  await page.evaluate(() => document.getElementById('probe-input').remove());
  const [popup] = await Promise.all([page.waitForEvent('popup', { timeout: 5000 }).catch(() => null), key('p')]);
  if (popup) {
    await popup.waitForSelector('#pv-cue');
    check(Boolean(await popup.$('#pv-now .slide')), 'presenter preview missing');
  } else {
    check(Boolean(await page.$('#notes-panel.open')), 'blocked presenter window did not fall back to the notes panel');
  }
  await page.context().close();
}

// ------------------------------------------------------------ print mode
{
  const page = await offlinePage(browser, { width: 1600, height: 900 });
  await page.goto(deckUrl(file, '?print=final'));
  check((await page.$$('.page')).length === PLAN.mainSlides, `print mode does not render ${PLAN.mainSlides} main slides`);
  await page.context().close();
}

await browser.close();
for (const w of warnings) console.log(`warning ${w}`);
for (const f of failures) console.log(`FAIL ${f}`);
console.log(failures.length ? `${failures.length} failures, ${warnings.length} warnings` : `all checks passed (${warnings.length} warnings)`);
process.exit(failures.length ? 1 : 0);
