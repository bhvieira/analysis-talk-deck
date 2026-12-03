// SVG and text primitives in design pixels (1600 × 900). Every element a
// state can reveal carries a data-layer; deck.js decides what is visible.
import { select } from 'd3-selection';
import { scaleLinear } from 'd3-scale';
import { line, area } from 'd3-shape';

export { scaleLinear };

// One colour per group, the same on every slide (matches styles.css).
// g1 is the reference or control group; g2 and g3 the groups compared with it.
export const C = {
  text: '#20262D',
  sec: '#67717C',
  accent: '#0072B2',
  accentLight: '#7DB3D8',
  highlight: '#D55E00',
  // Each group colour has 3:1 contrast or more on bg, and the three stay
  // apart in normal and colour-deficient vision.
  g1: '#848B93',
  g1Light: '#C6CBD0',
  g2: '#5B3FA8',
  g2Light: '#B9ACDC',
  g3: '#A8325A',
  g3Light: '#DDA7B9',
  axis: '#9AA1A8',
  rule: '#E3E6E9',
  bg: '#FAFAF8',
};

export const SIZE = { body: 30, label: 28, tick: 24, note: 22 };

export function svg(slide) {
  return select(slide)
    .append('svg')
    .attr('class', 'fig')
    .attr('viewBox', '0 0 1600 900')
    .attr('width', 1600)
    .attr('height', 900);
}

export function layer(parent, name, cls) {
  const g = parent.append('g');
  if (name) g.attr('data-layer', name);
  if (cls) g.attr('class', cls);
  return g;
}

// An HTML text block. x/y is the top-left corner unless right is given.
export function block(slide, o) {
  const d = select(slide).append('div').attr('class', `txt ${o.cls ?? ''}`.trim()).style('top', `${o.y}px`);
  if (o.right != null) d.style('right', `${1600 - o.right}px`).style('text-align', 'right');
  else d.style('left', `${o.x}px`);
  if (o.w) d.style('width', `${o.w}px`);
  if (o.align) d.style('text-align', o.align);
  if (o.color) d.style('color', o.color);
  if (o.size) d.style('font-size', `${o.size}px`);
  if (o.layer) d.attr('data-layer', o.layer);
  d.html(o.html);
  return d;
}

// One shared SVG filter per document (the presenter window is a second
// document): flood the element's box with the background, then draw it.
function haloFilter(doc) {
  if (!doc.getElementById('deck-halo')) {
    const defs = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
    defs.setAttribute('width', '0');
    defs.setAttribute('height', '0');
    defs.setAttribute('aria-hidden', 'true');
    defs.style.position = 'absolute';
    defs.innerHTML = `<filter id="deck-halo" x="-0.04" y="-0.1" width="1.08" height="1.2"><feFlood flood-color="${C.bg}"/><feComposite in="SourceGraphic" operator="over"/></filter>`;
    doc.body.appendChild(defs);
  }
  return 'url(#deck-halo)';
}

export function text(parent, x, y, str, o = {}) {
  const t = parent
    .append('text')
    .attr('x', x)
    .attr('y', y)
    .attr('font-size', o.size ?? SIZE.label)
    .attr('font-weight', o.weight ?? 400)
    .attr('text-anchor', o.anchor ?? 'start')
    .attr('dominant-baseline', o.baseline ?? 'middle')
    .style('fill', o.fill ?? C.text)
    // Tabular figures keep numbers aligned, but Inter's tabular set also
    // widens hyphens ("one-page"), so they apply only to text with digits;
    // o.tnum forces them on or off.
    .style('font-variant-numeric', (o.tnum ?? /\d/.test(String(str))) ? 'tabular-nums' : 'normal');
  if (o.italic) t.attr('font-style', 'italic');
  // A halo hides the line behind a label that must sit on a reference line or
  // a grid line: the label's box is filled with the background colour.
  if (o.halo) t.attr('filter', haloFilter(parent.node().ownerDocument));
  t.text(str);
  return t;
}

export function hline(parent, x1, x2, y, o = {}) {
  return parent
    .append('line')
    .attr('x1', x1)
    .attr('x2', x2)
    .attr('y1', y)
    .attr('y2', y)
    .style('stroke', o.color ?? C.axis)
    .attr('stroke-width', o.width ?? 2)
    .attr('stroke-dasharray', o.dash ?? null);
}

export function vline(parent, x, y1, y2, o = {}) {
  return parent
    .append('line')
    .attr('x1', x)
    .attr('x2', x)
    .attr('y1', y1)
    .attr('y2', y2)
    .style('stroke', o.color ?? C.axis)
    .attr('stroke-width', o.width ?? 2)
    .attr('stroke-dasharray', o.dash ?? null);
}

// Both axis helpers draw their title at o.labelSize, SIZE.tick by default,
// so the x and y titles of one plot match.
export function xAxis(parent, x, y, o = {}) {
  const [r0, r1] = x.range();
  hline(parent, r0, r1, y, { color: C.axis });
  for (const t of o.ticks ?? []) {
    vline(parent, x(t), y, y + 8, { color: C.axis });
    text(parent, x(t), y + 30, (o.format ?? String)(t), { size: o.size ?? SIZE.tick, anchor: 'middle', fill: C.sec });
  }
  if (o.label) text(parent, (r0 + r1) / 2, y + (o.labelDy ?? 70), o.label, { size: o.labelSize ?? SIZE.tick, anchor: 'middle', fill: C.text });
}

// Axis titles run along the axis, centred on it, left of the tick labels.
// Never put a y title above the plot. The tick labels' width is estimated
// from their characters, because slides can render while hidden, when text
// cannot be measured.
export function yAxis(parent, y, x, o = {}) {
  const [r0, r1] = y.range();
  vline(parent, x, r0, r1, { color: C.axis });
  for (const t of o.ticks ?? []) {
    hline(parent, x - 8, x, y(t), { color: C.axis });
    text(parent, x - 14, y(t), (o.format ?? String)(t), { size: o.size ?? SIZE.tick, anchor: 'end', fill: C.sec });
  }
  if (o.label) {
    const size = o.labelSize ?? SIZE.tick;
    const labels = (o.ticks ?? []).map((t) => String((o.format ?? String)(t)));
    const width = (s) => [...s].reduce((w, ch) => w + (/[0-9.,+−-]/.test(ch) ? 0.58 : ch === '%' ? 0.85 : 0.6), 0);
    const tickWidth = labels.length ? Math.max(...labels.map(width)) * (o.size ?? SIZE.tick) + 14 : 0;
    const lx = x - tickWidth - 16 - size / 2 + (o.labelDx ?? 0);
    const cy = (r0 + r1) / 2;
    text(parent, lx, cy, o.label, { size, anchor: 'middle', fill: C.text }).attr('transform', `rotate(-90, ${lx}, ${cy})`);
  }
}

// Axis titles for a grid of panels that share their axes: the y title
// rotated down the grid's left edge, the x title centred under it. Leave
// about 30 px left of area.x0 free for it.
export function gridTitles(parent, area, yTitle, xTitle, xTitleY) {
  const cy = (area.y0 + area.y1) / 2;
  text(parent, area.x0 - 14, cy, yTitle, { size: SIZE.note, anchor: 'middle', fill: C.text }).attr('transform', `rotate(-90, ${area.x0 - 14}, ${cy})`);
  if (xTitle) text(parent, (area.x0 + area.x1) / 2, xTitleY ?? area.y1 + 28, xTitle, { size: SIZE.note, anchor: 'middle', fill: C.text });
}

// Panels in a grid: cols, rows, and each panel's box, for k panels.
export function panelGrid(area, k, { gapX = 36, gapY = 26 } = {}) {
  const cols = k <= 2 ? k : 2;
  const rows = Math.ceil(k / cols);
  const w = (area.x1 - area.x0 - (cols - 1) * gapX) / cols;
  const h = (area.y1 - area.y0 - (rows - 1) * gapY) / rows;
  return Array.from({ length: k }, (_, n) => ({
    x: area.x0 + (n % cols) * (w + gapX),
    y: area.y0 + Math.floor(n / cols) * (h + gapY),
    w,
    h,
  }));
}

export function curve(parent, pts, x, y, o = {}) {
  const gen = line()
    .x((d) => x(d[0]))
    .y((d) => y(d[1]));
  return parent
    .append('path')
    .attr('d', gen(pts))
    .style('fill', 'none')
    .style('stroke', o.color ?? C.text)
    .attr('stroke-width', o.width ?? 4)
    .attr('stroke-dasharray', o.dash ?? null)
    .attr('stroke-linejoin', 'round')
    .attr('stroke-linecap', o.dash ? 'butt' : 'round')
    .style('opacity', o.opacity ?? 1);
}

export function fillUnder(parent, pts, x, y, o = {}) {
  const gen = area()
    .x((d) => x(d[0]))
    .y0(y(0))
    .y1((d) => y(d[1]));
  return parent
    .append('path')
    .attr('d', gen(pts))
    .style('fill', o.color ?? C.accent)
    .style('opacity', o.opacity ?? 0.2)
    .style('stroke', 'none');
}

// A filled band between two curves, from [x, lo, hi] triples.
export function band(parent, pts, x, y, o = {}) {
  const gen = area()
    .x((d) => x(d[0]))
    .y0((d) => y(d[1]))
    .y1((d) => y(d[2]));
  return parent
    .append('path')
    .attr('d', gen(pts))
    .style('fill', o.color ?? C.g1Light)
    .style('opacity', o.opacity ?? 0.5)
    .style('stroke', 'none');
}

export function marker(parent, kind, cx, cy, o = {}) {
  const color = o.color ?? C.text;
  const r = o.r ?? 10;
  let m;
  if (kind === 'diamond') {
    const s = r * 1.25;
    m = parent.append('path').attr('d', `M${cx},${cy - s}L${cx + s},${cy}L${cx},${cy + s}L${cx - s},${cy}Z`);
  } else if (kind === 'square') {
    m = parent.append('rect').attr('x', cx - r).attr('y', cy - r).attr('width', 2 * r).attr('height', 2 * r);
  } else {
    m = parent.append('circle').attr('cx', cx).attr('cy', cy).attr('r', r);
  }
  return m
    .style('fill', o.open ? (o.fill ?? C.bg) : color)
    .style('stroke', color)
    .attr('stroke-width', o.strokeWidth ?? 3);
}

// A point estimate and its interval, always drawn together; v is {est, lo, hi}.
export function interval(parent, x, y, v, o = {}) {
  const color = o.color ?? C.accent;
  const l = hline(parent, x(v.lo), x(v.hi), y, { color, width: o.width ?? 5 });
  l.attr('stroke-linecap', o.dash ? 'butt' : 'round');
  if (o.dash) l.attr('stroke-dasharray', o.dash);
  for (const end of [v.lo, v.hi]) vline(parent, x(end), y - 9, y + 9, { color, width: 3 });
  marker(parent, o.marker ?? 'circle', x(v.est), y, { color, r: o.r ?? 11, open: o.open, strokeWidth: 3.5 });
}

// A vertical interval for a group mean in a panel: no horizontal span.
export function meanDot(parent, x, y, v, o = {}) {
  const color = o.color ?? C.g1;
  vline(parent, x, y(v.lo), y(v.hi), { color, width: 2.5 });
  return parent.append('circle').attr('cx', x).attr('cy', y(v.est)).attr('r', o.r ?? 6).style('fill', color);
}

export function arrow(parent, x1, y1, x2, y2, o = {}) {
  const color = o.color ?? C.text;
  const head = o.head ?? 13;
  const ang = Math.atan2(y2 - y1, x2 - x1);
  const bx = x2 - head * Math.cos(ang);
  const by = y2 - head * Math.sin(ang);
  parent
    .append('line')
    .attr('x1', x1)
    .attr('y1', y1)
    .attr('x2', bx)
    .attr('y2', by)
    .style('stroke', color)
    .attr('stroke-width', o.width ?? 2.5)
    .attr('stroke-dasharray', o.dash ?? null);
  const w = head * 0.55;
  const px = -Math.sin(ang) * w;
  const py = Math.cos(ang) * w;
  parent
    .append('path')
    .attr('d', `M${x2},${y2}L${bx + px},${by + py}L${bx - px},${by - py}Z`)
    .style('fill', color);
}

export function bracket(parent, x, y1, y2, o = {}) {
  const d = o.dir ?? -1;
  const w = o.w ?? 12;
  parent
    .append('path')
    .attr('d', `M${x - d * w},${y1}H${x}V${y2}H${x - d * w}`)
    .style('fill', 'none')
    .style('stroke', o.color ?? C.sec)
    .attr('stroke-width', o.width ?? 2);
}
