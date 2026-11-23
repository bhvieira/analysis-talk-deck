import './styles.css';
import { mainSlides } from './slides.js';
import { backupSlides } from './backup.js';
import { createDeck, renderPrint } from './deck.js';
import { PLAN } from './plan.js';

const slides = [...mainSlides, ...backupSlides];
const planned = mainSlides.reduce((t, s) => t + s.durationSeconds, 0);
if (mainSlides.length !== PLAN.mainSlides || planned !== PLAN.seconds) {
  console.error(`Deck plan: ${mainSlides.length} main slides, ${planned} s; src/plan.js expects ${PLAN.mainSlides} and ${PLAN.seconds} s.`);
}

const params = new URLSearchParams(window.location.search);
const mount = document.getElementById('deck');

if (params.has('print')) {
  renderPrint({ slides, mount, builds: params.get('print') === 'builds', backup: params.get('backup') === '1' });
} else {
  window.deck = createDeck({ slides, mount });
}
window.deckSlides = slides;
