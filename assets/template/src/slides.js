// The main slides. Each slide is { id, title, tag, durationSeconds,
// sourceKeys, provenance, states, render(el) }, optionally bare (no title
// row), onState(el, build) for behaviour layers cannot express, and
// onKey(el, build, key) to claim keys. A state is { id, show, dim, cue,
// notes }: the layers it shows, the layers it dims, the presenter's one-line
// cue and the spoken notes. Numbers come from ./data.js, never typed; titles
// that state a result are conditions on those numbers.
import logos from 'virtual:logos';
import { res, num, signed, ci, span } from './data.js';
import {
  C, SIZE, svg, layer, block, text, hline, vline, xAxis, yAxis, gridTitles, panelGrid, curve, interval, meanDot, scaleLinear,
} from './figures.js';

// Presenter attribution for the title slide; empty shows none.
export const ATTRIBUTION = '';
// Logos for the title slide: every image in assets/logos/, in file-name
// order; an empty folder shows none.
const LOGOS = Object.keys(logos).sort().map((name) => `<img src="${logos[name]}" alt="${name}">`).join('');
const CI_NOTE = 'Intervals: 95% percentile bootstrap.';

// ---------------------------------------------------------------- slide 1
const opening = {
  id: 'opening',
  bare: true,
  title: 'Example talk: group differences in a score',
  durationSeconds: 30,
  sourceKeys: [],
  provenance: 'Title slide; no data.',
  states: [
    {
      id: 'title',
      show: ['title'],
      cue: 'The question: does group B differ from group A, and at which ages?',
      notes: 'Introduce the groups and the score. Everything after this slide reads exported results.',
    },
  ],
  render(el) {
    block(el, { x: 96, y: 300, w: 1300, cls: 'title-xl', layer: 'title', html: opening.title });
    block(el, { x: 96, y: 400, w: 1300, cls: 'question sec', layer: 'title', html: 'Does group B differ from group A, and at which ages?' });
    if (LOGOS) block(el, { x: 96, y: 620, w: 1300, cls: 'logos', layer: 'title', html: LOGOS });
    if (ATTRIBUTION) block(el, { x: 96, y: 760, w: 1300, cls: 'label', layer: 'title', html: ATTRIBUTION });
  },
};

// ---------------------------------------------------------------- slide 2
const E = res.effects;
const ROWS = [
  { key: 'B - A', label: 'Group B − group A', color: C.g2, layer: 'b' },
  { key: 'C - A', label: 'Group C − group A', color: C.g3, layer: 'c' },
];
// The title states the result only when the interval supports it.
const bHigher = E['B - A'].lo > 0;
const cClear = E['C - A'].lo > 0 || E['C - A'].hi < 0;

const effects = {
  id: 'effects',
  title: bHigher ? 'Group B scores higher than group A' : 'Group B does not clearly differ from group A',
  tag: 'Difference in mean score against group A, with 95% intervals',
  durationSeconds: 90,
  sourceKeys: ['effects'],
  provenance: `effects.csv: mean differences against group A (n = ${E['B - A'].n_control}). ${CI_NOTE}`,
  states: [
    {
      id: 'b',
      show: ['axis', 'b'],
      cue: `B − A: ${ci(E['B - A'], 2, { sign: true })}.`,
      notes: `Group B against group A, ${E['B - A'].n_case} against ${E['B - A'].n_control} participants. The dot is the estimate, the bar its 95% interval; the dashed line is no difference.`,
    },
    {
      id: 'c',
      show: ['axis', 'b', 'c'],
      cue: `C − A: ${ci(E['C - A'], 2, { sign: true })}.`,
      notes: cClear ? 'Group C differs from A too.' : 'Group C’s interval includes zero: no clear difference from A.',
    },
    {
      id: 'takeaway',
      show: ['axis', 'b', 'c', 'takeaway'],
      dim: ['c'],
      cue: bHigher ? 'The difference is specific to group B.' : 'Neither group clearly differs from A.',
      notes: 'State the result once, with its interval. The next slide asks at which ages it appears.',
    },
  ],
  render(el) {
    const s = svg(el);
    const x = scaleLinear().domain([-0.5, 1.5]).range([700, 1400]);
    const ys = [330, 450];
    const ax = layer(s, 'axis');
    xAxis(ax, x, 560, { ticks: [-0.5, 0, 0.5, 1, 1.5], format: (t) => signed(t, 1), label: 'Difference in mean score (units)', labelDy: 68 });
    vline(ax, x(0), 250, 560, { color: C.axis, width: 1.5, dash: '3 6' });
    ROWS.forEach((r, i) => {
      const g = layer(s, r.layer);
      text(g, 660, ys[i], r.label, { size: SIZE.label, anchor: 'end' });
      interval(g, x, ys[i], E[r.key], { color: r.color });
      text(g, x(E[r.key].hi) + 22, ys[i], ci(E[r.key], 2, { sign: true }), { size: SIZE.tick, fill: r.color });
    });
    block(el, {
      x: 96, y: 700, w: 1400, cls: 'label', layer: 'takeaway',
      html: bHigher
        ? `Group B is <b>${num(E['B - A'].est, 2)} units</b> above group A; group C is ${cClear ? 'also different' : 'not clearly different'}.`
        : 'Neither difference is clear at this sample size.',
    });
  },
};

// ---------------------------------------------------------------- slide 3
// Panels per site, all on the same axes. Thin lines: the model's 5th, 50th
// and 95th percentiles; thick: its mean. Dots: held-out group means in the
// reference group's age bins (the same bins for every group), with 95%
// intervals and no age span. Build 2 adds groups B and C and rescales.
const BA = res.by_age;
const GROUPS = [['A', C.g1], ['B', C.g2], ['C', C.g3]];
const AREA = { x0: 500, x1: 1500, y0: 190, y1: 730 };
const bAboveEverywhere = BA.sites.every((site) => BA.bins[site].B.values.every((v, i) => v[1] > BA.bins[site].A.values[i][2]));

const byAge = {
  id: 'by-age',
  title: bAboveEverywhere ? 'Group B sits above group A at every age' : 'Where group B departs from group A',
  tag: 'Score by age: the reference model and held-out group means',
  durationSeconds: 120,
  sourceKeys: ['by-age'],
  provenance: `curves.csv and bins.csv: the model's mean and 5th, 50th and 95th percentiles by age; held-out means per age bin of group A, with groups B and C in A's bins. ${CI_NOTE}`,
  states: [
    {
      id: 'reference',
      show: ['explorer', 'reference'],
      cue: 'Group A by age: the model and the held-out means agree.',
      notes: 'One panel per site, on the same axes. The thick line is the model’s mean, the thin lines its 5th, 50th and 95th percentiles: the band widens with age. The grey dots are held-out group A means per age bin. The chips choose the sites.',
    },
    {
      id: 'groups',
      show: ['explorer', 'reference', 'groups'],
      cue: `Groups B and C in the same bins: B ${bAboveEverywhere ? 'above A in every bin' : 'departs from A'}.`,
      notes: 'Groups B and C, averaged in group A’s age bins so they compare at the same ages. The scale widens to fit them.',
    },
  ],
  render(el) {
    const s = svg(el);
    const frame = layer(s, 'explorer');
    block(el, {
      x: 96, y: 200, w: 340, layer: 'explorer',
      html: '<div class="cc-label">Site</div>' + BA.sites.map((d) => `<span class="chip" data-group="sites" data-value="${d}">${d}</span>`).join(''),
    });
    block(el, {
      x: 96, y: 330, w: 360, layer: 'explorer',
      html:
        `<div class="cc-key"><svg width="44" height="10"><line x1="2" y1="5" x2="42" y2="5" stroke="${C.accent}" stroke-width="4"/></svg>Model: mean</div>` +
        `<div class="cc-key"><svg width="44" height="10"><line x1="2" y1="5" x2="42" y2="5" stroke="${C.accent}" stroke-width="1.5"/></svg>5th, 50th and 95th percentiles</div>`,
    });
    for (const [g, colour, name] of [['A', C.g1, 'reference'], ['B', C.g2, 'groups'], ['C', C.g3, 'groups']]) {
      block(el, {
        x: 96, y: 420 + 34 * GROUPS.findIndex(([k]) => k === g), w: 360, layer: name,
        html: `<div class="cc-key"><svg width="22" height="22"><circle cx="11" cy="11" r="6" fill="${colour}"/></svg>Group ${g}, mean and 95% CI</div>`,
      });
    }
    gridTitles(frame, AREA, 'Score (units)', 'Age (years)', 760);
    const gPanels = frame.append('g');
    const gLayers = { reference: layer(s, 'reference'), groups: layer(s, 'groups') };
    const st = { sites: new Set(BA.sites), groups: false };
    const draw = () => {
      for (const chip of el.querySelectorAll('.chip[data-group]')) chip.classList.toggle('on', st.sites.has(chip.dataset.value));
      const cells = BA.sites.filter((d) => st.sites.has(d));
      const shown = (site) => GROUPS.filter(([g]) => g === 'A' || st.groups).map(([g, colour]) => [BA.bins[site][g], colour, g === 'A' ? 'reference' : 'groups']);
      // One age range and one scale for every visible panel.
      const ages = cells.flatMap((d) => BA.curves[d].ages);
      const values = cells.flatMap((d) => [
        ...['q05', 'q95'].flatMap((q) => BA.curves[d][q]),
        ...shown(d).flatMap(([b]) => b.values.flatMap((v) => [v[1], v[2]])),
      ]);
      const xDom = [Math.min(...ages), Math.max(...ages)];
      const yDom = [Math.min(...values), Math.max(...values)];
      gPanels.selectAll('*').remove();
      for (const g of Object.values(gLayers)) g.selectAll('*').remove();
      panelGrid(AREA, cells.length).forEach((box, n) => {
        const site = cells[n];
        const x = scaleLinear().domain(xDom).range([box.x + 60, box.x + box.w - 8]);
        const y = scaleLinear().domain(yDom).nice(4).range([box.y + box.h - 34, box.y + 30]);
        const g = gPanels.append('g');
        xAxis(g, x, box.y + box.h - 30, { ticks: x.ticks(5), size: 18 });
        yAxis(g, y, box.x + 54, { ticks: y.ticks(4), format: (t) => signed(t, 0), size: 18 });
        text(g, box.x + 62, box.y + 12, site, { size: 20, weight: 600 });
        const cur = BA.curves[site];
        for (const q of ['q05', 'q50', 'q95']) curve(g, cur.ages.map((a, i) => [a, cur[q][i]]), x, y, { color: C.accent, width: 1.5, opacity: 0.7 });
        curve(g, cur.ages.map((a, i) => [a, cur.mean[i]]), x, y, { color: C.accent, width: 4 });
        for (const [b, colour, name] of shown(site)) {
          const gp = gLayers[name].append('g');
          b.values.forEach(([v, lo, hi], i) => meanDot(gp, x(b.age[i]), y, { est: v, lo, hi }, { color: colour }));
        }
      });
    };
    el.addEventListener('click', (e) => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      // Clicks change only what the slide draws, never the build; keep at
      // least one site.
      const value = chip.dataset.value;
      if (st.sites.has(value)) {
        if (st.sites.size > 1) st.sites.delete(value);
      } else st.sites.add(value);
      draw();
    });
    el._byAge = { st, draw };
    draw();
  },
  // The groups join the scale from build 2.
  onState(el, build) {
    const v = el._byAge;
    if (!v) return;
    v.st.groups = build >= 1;
    v.draw();
  },
};

// ---------------------------------------------------------------- slide 4
const gap = BA.sites.flatMap((site) => BA.bins[site].B.values.map((v, i) => v[0] - BA.bins[site].A.values[i][0]));

const closing = {
  id: 'closing',
  title: 'What these results show',
  durationSeconds: 60,
  sourceKeys: [],
  provenance: 'Summary of slides 2–3.',
  states: [
    {
      id: 'one',
      show: ['s1'],
      cue: bHigher ? 'Group B scores higher than group A.' : 'No clear difference between B and A.',
      notes: `The overall difference, ${ci(E['B - A'], 2, { sign: true })} units.`,
    },
    {
      id: 'two',
      show: ['s1', 's2'],
      cue: `Across age bins, B − A ranges ${span(gap, 1)} units.`,
      notes: 'Stop here for questions; backups follow by number or overview.',
    },
  ],
  render(el) {
    block(el, { x: 160, y: 300, w: 1300, cls: 'body', layer: 's1', html: bHigher ? 'Group B scores higher than group A.' : 'Group B does not clearly differ from group A.' });
    block(el, { x: 160, y: 420, w: 1300, cls: 'body', layer: 's2', html: `The difference holds across age bins: ${span(gap, 1)} units.` });
  },
};

export const mainSlides = [opening, effects, byAge, closing];
