// The presenter-controlled deck. Each slide is a finite list of authored
// states; a state names the layers it shows (and dims). Applying a state is a
// pure function of (slide, build), so forward, backward, reload, overview and
// presenter previews all reconstruct the same picture.
import { sources } from './data.js';

export const DESIGN_W = 1600;
export const DESIGN_H = 900;

export function clock(seconds) {
  const s = Math.max(0, Math.round(seconds));
  return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

// Planned [start, end) in seconds for each main slide; null for backups.
export function schedule(slides) {
  let t = 0;
  return slides.map((s) => {
    if (s.backup) return null;
    const w = { start: t, end: t + s.durationSeconds };
    t = w.end;
    return w;
  });
}

export function slideLabel(slides, i) {
  const main = slides.filter((s) => !s.backup).length;
  return slides[i].backup ? `B${i - main + 1}` : String(i + 1);
}

export function renderSlide(slides, i, doc = document) {
  const slide = slides[i];
  const el = doc.createElement('section');
  el.className = 'slide';
  el.dataset.slide = slide.id;
  if (!slide.bare) {
    const title = doc.createElement('div');
    title.className = 'slide-title';
    title.textContent = slide.title;
    if (slide.titleSize) title.style.fontSize = `${slide.titleSize}px`;
    el.appendChild(title);
    if (slide.tag) {
      const tag = doc.createElement('div');
      tag.className = 'slide-tag';
      tag.textContent = slide.tag;
      el.appendChild(tag);
    }
  }
  slide.render(el);
  const num = doc.createElement('div');
  num.className = 'slide-num';
  num.textContent = slideLabel(slides, i);
  el.appendChild(num);
  return el;
}

export function applyState(el, slide, build) {
  const state = slide.states[build];
  const show = new Set(state?.show ?? []);
  const dim = new Set(state?.dim ?? []);
  for (const node of el.querySelectorAll('[data-layer]')) {
    const shown = node.getAttribute('data-layer').split(/\s+/).filter((n) => show.has(n));
    node.classList.toggle('on', shown.length > 0);
    node.classList.toggle('dim', shown.length > 0 && shown.every((n) => dim.has(n)));
  }
}

// Apply a state with every transition suppressed.
export function applyInstant(el, slide, build) {
  el.classList.add('instant');
  applyState(el, slide, build);
  void el.getBoundingClientRect();
  el.classList.remove('instant');
}

// A slide's own per-state behaviour beyond layers: data-driven colours,
// moving points, a cycle through items. `live` is true only on the
// audience stage with motion allowed; previews and print get the first frame.
export function runHook(el, slide, build, { live = false, instant = true } = {}) {
  if (!slide.onState) return;
  if (instant) el.classList.add('instant');
  slide.onState(el, build, { live });
  if (instant) {
    void el.getBoundingClientRect();
    el.classList.remove('instant');
  }
}

const HELP = [
  ['→  Space  PageDown', 'Advance one build; after the last build, open the next slide'],
  ['←  PageUp', 'Back one build; from the first build, the previous slide at its last build'],
  ['Home / End', 'First main slide / last main slide (completed)'],
  ['Number, then Enter', 'Go to that slide (numbers past the last main slide open backups B1, B2, …)'],
  ['F', 'Fullscreen'],
  ['B  or  .', 'Black screen on or off'],
  ['O', 'Overview of all slides; arrows and Enter to choose, Esc to close'],
  ['N', 'Notes panel in this window (cue, notes, timing, sources)'],
  ['P', 'Presenter window (current and next build, timer); falls back to N if blocked'],
  ['↓  ↑', 'Next / previous item, on slides that step through items'],
  ['R', 'Replay the current build'],
  ['M', 'Reduced motion on or off (same states, no transitions)'],
  ['T', 'Restart the talk timer'],
  ['?  or  H', 'This help'],
];

export function createDeck({ slides, mount }) {
  const doc = mount.ownerDocument;
  const win = doc.defaultView;
  const mainCount = slides.filter((s) => !s.backup).length;
  const windows = schedule(slides);
  const total = slides.reduce((t, s) => t + (s.backup ? 0 : s.durationSeconds), 0);

  let index = 0;
  let build = 0;
  let current = null;
  let frame = 0;
  let t0 = null;
  let enteredAt = performance.now();
  let reduced = win.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let digits = '';
  let digitTimer = 0;
  let presenter = null;
  let overviewBuilt = false;
  let overviewFocus = 0;

  const viewport = el('div', { id: 'viewport' });
  const stage = el('div', { class: 'stage' });
  viewport.appendChild(stage);
  const black = el('div', { id: 'black', class: 'overlay' });
  const notes = el('div', { id: 'notes-panel', class: 'overlay' });
  const overview = el('div', { id: 'overview', class: 'overlay' });
  const help = el('div', { id: 'help', class: 'overlay' });
  const toastEl = el('div', { id: 'toast' });
  help.innerHTML =
    '<h2 style="margin-top:0">Presenter controls</h2><table>' +
    HELP.map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`).join('') +
    '</table><p class="sec">Controls stay hidden in audience mode. Esc closes this panel.</p>';
  mount.append(viewport, black, notes, overview, help, toastEl);

  function el(tag, attrs = {}) {
    const node = doc.createElement(tag);
    for (const [k, v] of Object.entries(attrs)) node.setAttribute(k, v);
    return node;
  }

  function fit() {
    const s = Math.min(win.innerWidth / DESIGN_W, win.innerHeight / DESIGN_H);
    const dx = (win.innerWidth - DESIGN_W * s) / 2;
    const dy = (win.innerHeight - DESIGN_H * s) / 2;
    stage.style.transform = `translate(${dx}px, ${dy}px) scale(${s})`;
  }

  function lastBuild(i) {
    return slides[i].states.length - 1;
  }

  function show(i, b, { animate = false, enter = false } = {}) {
    win.cancelAnimationFrame(frame);
    i = Math.max(0, Math.min(slides.length - 1, i));
    b = Math.max(0, Math.min(lastBuild(i), b));
    const changed = !current || i !== index;
    index = i;
    build = b;
    if (changed) {
      current?.remove();
      current = renderSlide(slides, i, doc);
      stage.appendChild(current);
      applyInstant(current, slides[i], b);
      runHook(current, slides[i], b, { live: !reduced });
      if (enter && !reduced) current.classList.add('enter');
      enteredAt = performance.now();
    } else if (animate && !reduced) {
      applyState(current, slides[i], b);
      runHook(current, slides[i], b, { live: true, instant: false });
    } else {
      applyInstant(current, slides[i], b);
      runHook(current, slides[i], b, { live: !reduced });
    }
    if (reduced) current.classList.add('reduced');
    writeHash();
    refresh();
  }

  function next() {
    if (t0 === null) t0 = performance.now();
    if (build < lastBuild(index)) return show(index, build + 1, { animate: true });
    // The main talk stops on its conclusion; backups run among themselves.
    const end = slides[index].backup ? slides.length - 1 : mainCount - 1;
    if (index < end) show(index + 1, 0, { enter: true });
  }

  function prev() {
    if (build > 0) return show(index, build - 1, { animate: true });
    if (index > 0) show(index - 1, lastBuild(index - 1), { enter: true });
  }

  // Replay: jump to the previous build (or a blank slide) instantly, then
  // animate to the current one. Data and state are unchanged.
  function replay() {
    if (!current) return;
    win.cancelAnimationFrame(frame);
    const slide = slides[index];
    applyInstant(current, slide, build - 1);
    runHook(current, slide, Math.max(0, build - 1));
    if (reduced) {
      applyInstant(current, slide, build);
      return runHook(current, slide, build);
    }
    frame = win.requestAnimationFrame(() => {
      frame = win.requestAnimationFrame(() => {
        applyState(current, slide, build);
        runHook(current, slide, build, { live: true, instant: false });
      });
    });
  }

  function upcoming() {
    if (build < lastBuild(index)) return { i: index, b: build + 1 };
    const end = slides[index].backup ? slides.length - 1 : mainCount - 1;
    return index < end ? { i: index + 1, b: 0 } : null;
  }

  // ------------------------------------------------------------ URL state
  function writeHash() {
    const h = `#/${slideLabel(slides, index)}/${build + 1}`;
    if (win.location.hash !== h) win.history.replaceState(null, '', h);
  }

  function readHash() {
    const m = /^#\/(B?)(\d+)(?:\/(\d+))?/.exec(win.location.hash);
    if (!m) return null;
    const i = m[1] ? mainCount + Number(m[2]) - 1 : Number(m[2]) - 1;
    return { i: Math.max(0, Math.min(slides.length - 1, i)), b: m[3] ? Number(m[3]) - 1 : 0 };
  }

  // -------------------------------------------------------------- overlays
  function toggle(node, force) {
    const open = force ?? !node.classList.contains('open');
    node.classList.toggle('open', open);
    return open;
  }

  let toastTimer = 0;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    win.clearTimeout(toastTimer);
    toastTimer = win.setTimeout(() => toastEl.classList.remove('show'), 2200);
  }

  function toggleFullscreen() {
    if (doc.fullscreenElement) doc.exitFullscreen?.();
    else doc.documentElement.requestFullscreen?.().catch(() => toast('Fullscreen is not available here'));
  }

  function toggleReduced() {
    reduced = !reduced;
    doc.documentElement.classList.toggle('reduced', reduced);
    current?.classList.toggle('reduced', reduced);
    if (current) runHook(current, slides[index], build, { live: !reduced });
    toast(reduced ? 'Reduced motion on' : 'Reduced motion off');
  }

  function buildOverview() {
    const sections = [
      ['Main talk', slides.map((s, i) => i).filter((i) => !slides[i].backup)],
      ['Backup', slides.map((s, i) => i).filter((i) => slides[i].backup)],
    ];
    for (const [heading, ids] of sections) {
      const h = el('h2');
      h.textContent = heading;
      const grid = el('div', { class: 'ov-grid' });
      for (const i of ids) {
        const item = el('div', { class: 'ov-item', tabindex: '0', 'data-index': String(i) });
        const thumb = el('div', { class: 'ov-thumb' });
        const st = el('div', { class: 'stage' });
        const sec = renderSlide(slides, i, doc);
        applyState(sec, slides[i], lastBuild(i));
        runHook(sec, slides[i], lastBuild(i));
        st.appendChild(sec);
        thumb.appendChild(st);
        const lab = el('div', { class: 'ov-label' });
        lab.innerHTML = `<span>${slideLabel(slides, i)}</span>${slides[i].title}`;
        item.append(thumb, lab);
        item.addEventListener('click', () => {
          toggle(overview, false);
          show(i, 0, { enter: true });
        });
        grid.appendChild(item);
      }
      overview.append(h, grid);
    }
    overviewBuilt = true;
  }

  function overviewItems() {
    return [...overview.querySelectorAll('.ov-item')];
  }

  function toggleOverview() {
    if (!overviewBuilt) buildOverview();
    const open = toggle(overview);
    if (open) {
      const items = overviewItems();
      items.forEach((it) => it.classList.toggle('current', Number(it.dataset.index) === index));
      overviewFocus = items.findIndex((it) => Number(it.dataset.index) === index);
      items[overviewFocus]?.focus();
    }
  }

  function overviewKey(e) {
    const items = overviewItems();
    const perRow = Math.max(1, Math.floor(overview.clientWidth / 306));
    const moves = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: perRow, ArrowUp: -perRow };
    if (e.key in moves) {
      overviewFocus = Math.max(0, Math.min(items.length - 1, overviewFocus + moves[e.key]));
      items[overviewFocus].focus();
      items[overviewFocus].scrollIntoView({ block: 'nearest' });
    } else if (e.key === 'Enter') {
      const i = Number(items[overviewFocus].dataset.index);
      toggle(overview, false);
      show(i, 0, { enter: true });
    } else if (e.key === 'Escape' || e.key === 'o' || e.key === 'O') {
      toggle(overview, false);
    } else return;
    e.preventDefault();
  }

  // ---------------------------------------------------------- notes, timer
  function info() {
    const slide = slides[index];
    const state = slide.states[build];
    const up = upcoming();
    const elapsed = t0 === null ? 0 : (performance.now() - t0) / 1000;
    const onSlide = (performance.now() - enteredAt) / 1000;
    const w = windows[index];
    const nextCue = up
      ? up.i === index
        ? slides[up.i].states[up.b].cue
        : `${slideLabel(slides, up.i)} · ${slides[up.i].title}: ${slides[up.i].states[0].cue}`
      : 'End of sequence. Stay on this slide for questions.';
    const src = sources(slide.sourceKeys ?? []);
    return { slide, state, up, elapsed, onSlide, w, nextCue, src };
  }

  function header(d) {
    const pos = d.slide.backup
      ? `<b>Backup ${slideLabel(slides, index)}</b>`
      : `<b>Slide ${index + 1}/${mainCount}</b>`;
    const plan = d.w
      ? `planned ${clock(d.w.start)}–${clock(d.w.end)} (${d.slide.durationSeconds} s)`
      : 'outside the talk clock';
    const late = d.w && d.elapsed > d.w.end ? ' class="late"' : '';
    return (
      `<span>${pos} · build ${build + 1}/${d.slide.states.length}</span>` +
      `<span>${plan}</span>` +
      `<span${late}>elapsed <b>${clock(d.elapsed)}</b> of ${clock(total)}</span>` +
      `<span>on slide ${clock(d.onSlide)}</span>`
    );
  }

  function sourceLine(d) {
    const files = d.src.map((f) => `${f.path} (${f.sha})`).join(' · ');
    return [d.slide.provenance, files ? `Sources: ${files}` : ''].filter(Boolean).join('<br>');
  }

  function refresh() {
    if (notes.classList.contains('open')) {
      const d = info();
      notes.innerHTML =
        `<div class="np-head">${header(d)}</div>` +
        `<div class="np-cue">${d.state.cue}</div>` +
        `<p class="np-notes">${d.state.notes ?? ''}</p>` +
        `<div class="np-next"><b>Next:</b> ${d.nextCue}</div>` +
        `<div class="np-src">${sourceLine(d)}</div>`;
    }
    updatePresenter();
  }

  // ------------------------------------------------------ presenter window
  function openPresenter() {
    if (presenter && !presenter.closed) return presenter.focus();
    const w = win.open('', 'deck-presenter', 'popup,width=1280,height=860');
    if (!w) {
      toggle(notes, true);
      refresh();
      return toast('Pop-up blocked: notes panel shown instead (N toggles it)');
    }
    presenter = w;
    const pd = w.document;
    const css = doc.getElementById('deck-css')?.textContent ?? '';
    pd.open();
    pd.write(`<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Presenter view</title><style>${css}</style></head>
<body class="presenter">
<div class="pv-top"><div class="pv-clock" id="pv-elapsed">00:00</div><div class="pv-meta" id="pv-meta"></div></div>
<div class="pv-row">
  <div class="pv-col" style="flex:1.45">
    <p class="pv-label">Now</p><div class="pv-box" id="pv-now" style="aspect-ratio:16/9"></div>
    <p class="pv-cue" id="pv-cue" style="margin-top:12px"></p><p class="pv-notes" id="pv-notes"></p>
  </div>
  <div class="pv-col">
    <p class="pv-label">Next</p><div class="pv-box" id="pv-next" style="aspect-ratio:16/9"></div>
    <p class="pv-next" id="pv-nextcue" style="margin-top:12px"></p>
    <div class="pv-buttons"><button data-act="prev">Back</button><button data-act="next">Advance</button><button data-act="timer">Restart timer</button><button data-act="notes">Notes panel</button></div>
    <div class="pv-src" id="pv-src"></div>
  </div>
</div></body></html>`);
    pd.close();
    pd.addEventListener('keydown', onKey);
    pd.addEventListener('click', (e) => {
      const act = e.target?.dataset?.act;
      if (act === 'prev') prev();
      if (act === 'next') next();
      if (act === 'timer') restartTimer();
      if (act === 'notes') toggleNotes();
    });
    w.addEventListener('resize', () => updatePresenter(true));
    if (t0 === null) t0 = performance.now();
    updatePresenter(true);
  }

  let previewKey = '';
  function preview(box, i, b) {
    box.textContent = '';
    if (i == null) return;
    const st = box.ownerDocument.createElement('div');
    st.className = 'stage';
    st.style.transform = `scale(${box.clientWidth / DESIGN_W})`;
    const sec = renderSlide(slides, i, box.ownerDocument);
    applyState(sec, slides[i], b);
    runHook(sec, slides[i], b);
    st.appendChild(sec);
    box.appendChild(st);
  }

  function updatePresenter(force = false) {
    if (!presenter || presenter.closed) return;
    const pd = presenter.document;
    const d = info();
    pd.getElementById('pv-elapsed').textContent = clock(d.elapsed);
    pd.getElementById('pv-elapsed').classList.toggle('late', Boolean(d.w && d.elapsed > d.w.end));
    pd.getElementById('pv-meta').innerHTML = header(d);
    const key = `${index}.${build}`;
    if (force || key !== previewKey) {
      previewKey = key;
      pd.getElementById('pv-cue').innerHTML = d.state.cue;
      pd.getElementById('pv-notes').innerHTML = d.state.notes ?? '';
      pd.getElementById('pv-nextcue').innerHTML = `<b>Next:</b> ${d.nextCue}`;
      pd.getElementById('pv-src').innerHTML = sourceLine(d);
      preview(pd.getElementById('pv-now'), index, build);
      preview(pd.getElementById('pv-next'), d.up?.i, d.up?.b);
    }
  }

  function toggleNotes() {
    toggle(notes);
    refresh();
  }

  function restartTimer() {
    t0 = performance.now();
    enteredAt = t0;
    refresh();
  }

  // -------------------------------------------------------------- keyboard
  function onKey(e) {
    const t = e.target;
    if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT|BUTTON)$/.test(t.tagName))) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (overview.classList.contains('open')) return overviewKey(e);
    if (help.classList.contains('open') && !['?', 'h', 'H', 'Escape'].includes(e.key)) return;
    // A slide can claim keys of its own, such as stepping through examples.
    if (current && slides[index].onKey?.(current, build, e.key)) {
      e.preventDefault();
      return;
    }
    switch (e.key) {
      case 'ArrowRight':
      case ' ':
      case 'PageDown':
        next();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        prev();
        break;
      case 'Home':
        show(0, 0, { enter: true });
        break;
      case 'End':
        show(mainCount - 1, lastBuild(mainCount - 1), { enter: true });
        break;
      case 'f':
      case 'F':
        toggleFullscreen();
        break;
      case 'b':
      case 'B':
      case '.':
        toggle(black);
        break;
      case 'o':
      case 'O':
        toggleOverview();
        break;
      case 'n':
      case 'N':
        toggleNotes();
        break;
      case 'p':
      case 'P':
        openPresenter();
        break;
      case 'r':
      case 'R':
        replay();
        break;
      case 'm':
      case 'M':
        toggleReduced();
        break;
      case 't':
      case 'T':
        restartTimer();
        break;
      case '?':
      case 'h':
      case 'H':
        toggle(help);
        break;
      case 'Escape':
        toggle(help, false);
        toggle(black, false);
        break;
      case 'Enter':
        if (!digits) return;
        show(Number(digits) - 1, 0, { enter: true });
        digits = '';
        break;
      default:
        if (!/^\d$/.test(e.key)) return;
        digits += e.key;
        win.clearTimeout(digitTimer);
        digitTimer = win.setTimeout(() => (digits = ''), 2500);
    }
    e.preventDefault();
  }

  // ----------------------------------------------------------------- start
  let idleTimer = 0;
  doc.addEventListener('mousemove', () => {
    doc.body.classList.remove('idle');
    win.clearTimeout(idleTimer);
    idleTimer = win.setTimeout(() => doc.body.classList.add('idle'), 2000);
  });
  doc.addEventListener('keydown', onKey);
  win.addEventListener('resize', fit);
  win.addEventListener('hashchange', () => {
    const h = readHash();
    if (h && (h.i !== index || h.b !== build)) show(h.i, h.b, { enter: h.i !== index });
  });
  win.addEventListener('beforeunload', () => presenter?.close());
  win.setInterval(refresh, 1000);
  if (reduced) doc.documentElement.classList.add('reduced');
  fit();
  const start = readHash() ?? { i: 0, b: 0 };
  show(start.i, start.b);

  return {
    slides,
    show,
    next,
    prev,
    replay,
    get state() {
      return { index, build, label: slideLabel(slides, index) };
    },
  };
}

// Static pages for printing and export: each main slide at its final build,
// or every build with ?print=builds; &backup=1 adds the backup slides.
export function renderPrint({ slides, mount, builds = false, backup = false }) {
  const doc = mount.ownerDocument;
  doc.body.classList.add('print');
  slides.forEach((slide, i) => {
    if (slide.backup && !backup) return;
    const list = builds ? slide.states.map((_, b) => b) : [slide.states.length - 1];
    for (const b of list) {
      const page = doc.createElement('div');
      page.className = 'page';
      page.dataset.slide = slideLabel(slides, i);
      page.dataset.build = String(b + 1);
      const st = doc.createElement('div');
      st.className = 'stage instant';
      const sec = renderSlide(slides, i, doc);
      applyState(sec, slide, b);
      runHook(sec, slide, b);
      st.appendChild(sec);
      page.appendChild(st);
      mount.appendChild(page);
    }
  });
}
