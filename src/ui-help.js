import { h, clear } from './dom.js';
import { HELPLINE, CHANNELS, RECOVERY_STEPS, TRIAGE } from './resources.js';
import { FAMILIES } from './lexicon.js';

const ext = (href, label, cls = 'btn') => h('a', { class: cls, href, target: '_blank', rel: 'noopener noreferrer' }, label, ' \u2197');

export function initHelp() {
  const root = document.getElementById('help-out');
  const total = RECOVERY_STEPS.reduce((n, g) => n + g.items.length, 0);
  const progress = h('p', { class: 'dim', role: 'status' });
  const meter = h('div', { class: 'bar2' }, h('i', { style: 'width:0%' }));
  const boxes = [];
  const update = () => {
    const done = boxes.filter((b) => b.checked).length;
    progress.textContent = `${done} of ${total} steps done`;
    meter.firstChild.style.width = `${(done / total) * 100}%`;
  };

  const triOut = h('div', { class: 'triout', 'aria-live': 'polite' });
  const triBtns = TRIAGE.map((t) => {
    const b = h('button', { class: 'chip', type: 'button', 'aria-pressed': 'false' }, t.label);
    b.addEventListener('click', () => {
      triBtns.forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
      clear(triOut);
      triOut.append(h('ol', { class: 'rules' }, t.steps.map((x) => h('li', {}, x))),
        h('div', { class: 'row' }, t.links.map((k) => k === 'call' ? h('a', { class: 'btn primary', href: HELPLINE.tel }, 'call 1930') : ext(CHANNELS[k].url, CHANNELS[k].name, 'btn'))));
    });
    return b;
  });
  const triage = h('section', { class: 'card', 'aria-label': 'What happened' }, h('h2', {}, 'what did you already do?'), h('div', { class: 'samples' }, triBtns), triOut);

  const sos = h('section', { class: 'card sos', 'aria-label': 'Emergency' },
    h('h2', {}, 'money already gone?'),
    
    h('div', { class: 'row' },
      h('a', { class: 'btn primary big', href: HELPLINE.tel }, 'call 1930 now'),
      ext(CHANNELS.ncrp.url, 'cybercrime.gov.in', 'btn big')),
    h('p', { class: 'dim small-note' }, 'Call within the first hour.'));

  const steps = h('details', { class: 'fold', 'aria-label': 'Recovery checklist' }, h('summary', {}, 'full recovery checklist'), meter, progress);
  RECOVERY_STEPS.forEach((g) => {
    const list = h('ul', { class: 'steps' });
    g.items.forEach((it) => {
      const cb = h('input', { type: 'checkbox', id: `st-${it.id}` });
      cb.addEventListener('change', update);
      boxes.push(cb);
      list.append(h('li', { class: it.urgent ? 'urgent' : '' },
        h('label', { for: `st-${it.id}` }, cb, h('span', {}, it.text)),
        it.link ? (it.link.href.startsWith('tel:') ? h('a', { class: 'btn small', href: it.link.href }, it.link.label) : ext(it.link.href, it.link.label, 'btn small')) : null));
    });
    steps.append(h('h3', { class: 'when' }, g.when), list);
  });
  update();

  const channels = h('details', { class: 'fold', 'aria-label': 'Where to report' }, h('summary', {}, 'where to report'),
    h('div', { class: 'chgrid' }, Object.values(CHANNELS).map((c) =>
      h('div', { class: 'ch' }, h('b', {}, c.name), h('p', { class: 'dim' }, c.why.split('. ')[0].replace(/\.$/, '') + '.'), ext(c.url, 'open site', 'btn small')))));

  const rules = h('details', { class: 'fold', 'aria-label': 'Rules' }, h('summary', {}, 'five rules that stop most scams'), h('div', { class: 'foldbody' },
    h('ol', { class: 'rules' }, [
      'Nobody real asks for your OTP, PIN or CVV. Not the bank, not police, not a courier.',
      'You never need a PIN to receive money. A PIN request means money is going out.',
      'No agency arrests anyone on a video call. Hang up and call 112 or your local police.',
      'Urgency is the tool. Real problems survive a ten-minute pause and a call to the number on your card.',
      'Never install an app or share your screen because a caller asked you to.',
    ].map((t) => h('li', {}, t)))));

  root.append(sos, triage, steps, channels, rules);
  return {};
}

export function initLibrary() {
  const root = document.getElementById('lib-out');
  const search = document.getElementById('lib-q');
  const list = h('div', { class: 'libgrid' });
  const items = Object.entries(FAMILIES).filter(([id]) => id !== 'generic').map(([id, f]) =>
    ({ id, f, el: h('article', { class: 'card lib' }, h('h2', {}, f.name), h('p', {}, h('b', {}, 'How it works: '), f.how), h('p', { class: 'dim' }, h('b', {}, 'The real thing: '), f.real)) }));
  items.forEach((i) => list.append(i.el));
  const empty = h('p', { class: 'dim', hidden: true }, 'No scam type matches that. Try "bank", "job" or "police".');
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    let n = 0;
    items.forEach((i) => {
      const hit = !q || `${i.f.name} ${i.f.how} ${i.f.real}`.toLowerCase().includes(q);
      i.el.hidden = !hit;
      if (hit) n += 1;
    });
    empty.hidden = n > 0;
  });
  clear(root);
  root.append(list, empty);
  return {};
}
