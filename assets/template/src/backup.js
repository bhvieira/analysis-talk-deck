// Backup slides: outside the clock, reached by number or the overview, for
// questions. Same structure as the main slides.
import { manifest } from './data.js';
import { block } from './figures.js';

const backup = (o) => ({ backup: true, durationSeconds: 0, ...o });

const sources = backup({
  id: 'backup-sources',
  title: 'Backup: data sources',
  sourceKeys: [],
  provenance: 'data/source-manifest.json.',
  states: [{ id: 'table', show: ['table'], cue: 'Every file the talk reads, with its hash.', notes: 'For questions about where a number comes from.' }],
  render(el) {
    const rows = manifest.files.map((f) => `<tr><td>${f.path}</td><td>${f.sha256.slice(0, 12)}</td><td>${f.keys.join(', ')}</td></tr>`).join('');
    block(el, {
      x: 96, y: 190, w: 1408, layer: 'table',
      html: `<table class="tbl sources"><tr><th>File</th><th>SHA-256</th><th>Used by</th></tr>${rows}</table>`,
    });
  },
});

export const backupSlides = [sources];
