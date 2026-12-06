import { $ } from './dom.js';
import { initAnalyze } from './ui-analyze.js';
import { initUpi } from './ui-upi.js';
import { initProof } from './ui-proof.js';

const tabs = [...document.querySelectorAll('[role=tab]')];
const panels = { analyze: $('#panel-analyze'), upi: $('#panel-upi'), proof: $('#panel-proof') };

const analyzeUi = initAnalyze();
const upiUi = initUpi();
const proofUi = initProof();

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
  const map = { 1: 'analyze', 2: 'upi', 3: 'proof' };
  if (map[e.key]) select(map[e.key], true);
});

const start = location.hash.replace('#', '');
select(['analyze', 'upi', 'proof'].includes(start) ? start : 'analyze');
window.__unmask = { analyzeUi, upiUi };
