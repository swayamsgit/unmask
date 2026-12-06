import { $ } from './dom.js';
import { initAnalyze } from './ui-analyze.js';
import { initUpi } from './ui-upi.js';
import { initProof } from './ui-proof.js';
import { initHelp, initLibrary } from './ui-help.js';

const tabs = [...document.querySelectorAll('[role=tab]')];
const panels = { analyze: $('#panel-analyze'), upi: $('#panel-upi'), proof: $('#panel-proof'), help: $('#panel-help'), lib: $('#panel-lib') };

const analyzeUi = initAnalyze();
const upiUi = initUpi();
const proofUi = initProof();
initHelp();
initLibrary();

function select(name, focus = false) {
  for (const t of tabs) {
    const on = t.dataset.tab === name;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    if (on && focus) t.focus();
  }
  for (const [k, p] of Object.entries(panels)) p.hidden = k !== name;
  if (name === 'proof') proofUi.run();
  if (history.replaceState) history.replaceState(null, '', `#${name}`);
  window.scrollTo(0, 0);
}

tabs.forEach((t, i) => {
  t.addEventListener('click', () => select(t.dataset.tab));
  t.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight') select(tabs[(i + 1) % tabs.length].dataset.tab, true);
    if (e.key === 'ArrowLeft') select(tabs[(i - 1 + tabs.length) % tabs.length].dataset.tab, true);
  });
});

document.addEventListener('keydown', (e) => {
  if (e.target.matches('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const map = { 1: 'analyze', 2: 'upi', 3: 'proof', 4: 'help', 5: 'lib' };
  if (map[e.key]) select(map[e.key], true);
});

const start = location.hash.replace('#', '');
select(Object.keys(panels).includes(start) ? start : 'analyze');
window.__unmask = { analyzeUi, upiUi };
window.addEventListener('hashchange', () => {
  const n = location.hash.replace('#', '');
  if (Object.keys(panels).includes(n)) select(n);
});
