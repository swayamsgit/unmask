import { h, clear } from './dom.js';
import { runBenchmark } from './benchmark.js';
import { FAMILIES, TACTICS } from './lexicon.js';
import { DEV, HOLDOUT, UPI_CASES } from './benchmark-data.js';

const pct = (x) => `${Math.round(x * 1000) / 10}%`;

function setCard(title, note, m) {
  const confusion = h('div', { class: 'conf', role: 'table', 'aria-label': `${title} confusion matrix` },
    h('div', {}, ''), h('div', {}, 'said scam'), h('div', {}, 'said fine'),
    h('div', {}, 'is scam'), h('div', { class: 'good' }, `${m.tp} caught`), h('div', { class: m.fn ? 'badc' : '' }, `${m.fn} missed`),
    h('div', {}, 'is genuine'), h('div', { class: m.fp ? 'badc' : '' }, `${m.fp} false alarm`), h('div', { class: 'good' }, `${m.tn} cleared`));
  return h('section', { class: 'card' },
    h('h2', {}, title),
    h('p', { class: 'dim' }, note),
    h('div', { class: 'stats' },
      h('div', { class: 'stat' }, h('div', { class: 'v' }, pct(m.recall)), h('div', { class: 'k' }, 'scams caught'), h('div', { class: 'bar2' }, h('i', { style: `width:${m.recall * 100}%` }))),
      h('div', { class: `stat${m.precision < 0.95 ? ' warn' : ''}` }, h('div', { class: 'v' }, pct(m.precision)), h('div', { class: 'k' }, 'alerts that were real'), h('div', { class: 'bar2' }, h('i', { style: `width:${m.precision * 100}%` }))),
      h('div', { class: `stat${m.familyAccuracy < 0.95 ? ' warn' : ''}` }, h('div', { class: 'v' }, pct(m.familyAccuracy)), h('div', { class: 'k' }, 'scam type right'), h('div', { class: 'bar2' }, h('i', { style: `width:${m.familyAccuracy * 100}%` }))),
      h('div', { class: 'stat' }, h('div', { class: 'v' }, String(m.n)), h('div', { class: 'k' }, 'messages tested'))),
    confusion,
    m.misses.length ? h('details', { style: 'margin-top:14px' },
      h('summary', {}, `Show the ${m.misses.length} mistake${m.misses.length > 1 ? 's' : ''} (nothing hidden)`),
      h('div', { class: 'tablewrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['what went wrong', 'score', 'message'].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, m.misses.map((x) => h('tr', {}, h('td', {}, x.kind), h('td', {}, String(x.score)), h('td', { class: 'dim' }, x.text))))))) : h('p', { class: 'dim', style: 'margin-top:14px' }, 'No mistakes on this set.'));
}

export function initProof() {
  const out = document.getElementById('proof-out');
  let done = false;
  return {
    run() {
      if (done) return;
      done = true;
      const t0 = performance.now();
      const r = runBenchmark();
      const ms = Math.round(performance.now() - t0);
      clear(out);
      out.append(
        h('section', { class: 'card' },
          h('h2', {}, 'live run'),
          h('p', {}, `Just ran ${r.dev.n + r.holdout.n + r.upi.n} labelled cases in ${ms} ms, in your browser. Nothing was sent anywhere.`),
          h('p', { class: 'dim' }, `The engine has ${TACTICS.length} scam tactics across 5 stages, recognises ${Object.keys(FAMILIES).length - 1} scam families, and the UPI decoder has 12 rule checks. It is rule-based on purpose: every verdict can be explained, and it works offline.`)),
        setCard('holdout set: the honest score', 'Written after the rules were set and never used to tune them. This is the number to trust.', r.holdout),
        setCard('dev set: used while building', 'The rules were tuned until this set was clean, so a high score here proves little. It is shown for completeness.', r.dev),
        h('section', { class: 'card' },
          h('h2', {}, 'UPI trap decoder'),
          h('div', { class: 'stats' },
            h('div', { class: 'stat' }, h('div', { class: 'v' }, `${r.upi.ok}/${r.upi.n}`), h('div', { class: 'k' }, 'verdicts match')),
            h('div', { class: 'stat' }, h('div', { class: 'v' }, pct(r.upi.accuracy)), h('div', { class: 'k' }, 'accuracy'))),
          h('p', { class: 'dim' }, 'Cases: fake refunds, auto-debit mandates, "approve to receive" tricks, name and ID mismatches, normal shop and person-to-person payments.')),
        h('section', { class: 'card' },
          h('h2', {}, 'limits, said plainly'),
          h('ul', { class: 'flags' },
            h('li', {}, h('b', {}, 'Small, hand-written sets.'), h('span', {}, `${DEV.length + HOLDOUT.length} messages and ${UPI_CASES.length} UPI cases, written from public RBI and police advisories. Real scams will vary more than these do, so treat the scores as a sanity check, not a guarantee.`)),
            h('li', {}, h('b', {}, 'Advisories can look like scams.'), h('span', {}, 'A genuine awareness message that quotes scam wording ("scammers say you are under digital arrest") can trigger an alert. The holdout set includes one such case and Unmask gets it wrong.')),
            h('li', {}, h('b', {}, 'It cannot see the phone call.'), h('span', {}, 'It reads the words you give it. A live voice scam only shows up if you type what was said.')),
            h('li', {}, h('b', {}, 'The link and UPI checks are heuristics.'), h('span', {}, 'A brand-new genuine business can look unfamiliar, and a clever scam on a clean-looking domain can slip through. Always confirm the payee name in your own UPI app.')))));
    },
  };
}
