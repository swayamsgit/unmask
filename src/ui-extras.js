import { h, $, clear, copyText, download, toast } from './dom.js';
import { whyScore, safeReply, redact, evidenceSummary, EVIDENCE_ITEMS, CALL_CHECKS, callVerdict, pickQuiz, tipOfDay, GLOSSARY, exportData, importData, wipeData, trends } from './extras.js';
import { loadHistory, historyEnabled } from './history.js';

function fold(title, kids, open = false) {
  const d = h('details', { class: 'fold' }, h('summary', {}, title), h('div', { class: 'foldbody' }, kids));
  if (open) d.open = true;
  return d;
}

/** Print a plain document through a print-only layer. */
export function printDoc(title, body, cls = '') {
  document.getElementById('printroot')?.remove();
  const root = h('div', { id: 'printroot', class: cls }, h('h1', {}, title), typeof body === 'string' ? h('pre', {}, body) : body);
  document.body.append(root);
  document.body.dataset.print = '1';
  const done = () => { delete document.body.dataset.print; root.remove(); window.removeEventListener('afterprint', done); };
  window.addEventListener('afterprint', done);
  window.print();
}

function speak(text, btn) {
  const s = window.speechSynthesis;
  if (!s) { toast('Reading aloud is not supported in this browser.'); return; }
  if (s.speaking) { s.cancel(); btn.textContent = 'read aloud'; return; }
  const u = new SpeechSynthesisUtterance(text);
  u.onend = () => { btn.textContent = 'read aloud'; };
  btn.textContent = 'stop reading';
  s.speak(u);
}

/** Folds shown under each result. */
export function resultExtras(a, text) {
  const w = whyScore(a);
  const why = fold('why this score', [
    w.rows.length ? h('ul', { class: 'why-list' }, w.rows.map((r) => h('li', {}, h('span', {}, r.label), h('b', {}, `+${r.points}`)))) : h('p', { class: 'dim' }, 'No scam tactics added to the score.'),
    h('p', { class: 'dim small-note' }, `Points add up to ${w.total}. The score squeezes that into 0 to 100, so the first tactics count most.`),
    ...w.notes.map((n) => h('p', { class: 'dim small-note' }, n)),
  ]);

  const r = safeReply(a);
  const reply = fold('reply safely', [
    h('h3', { class: 'when' }, 'what to do'), h('ul', { class: 'plain' }, r.say.map((x) => h('li', {}, x))),
    h('h3', { class: 'when' }, 'never'), h('ul', { class: 'plain' }, r.never.map((x) => h('li', {}, x))),
  ]);

  const red = redact(text, a);
  const copyRed = h('button', { class: 'btn small', type: 'button' }, 'copy redacted text');
  copyRed.addEventListener('click', () => copyText(red, copyRed));
  const summary = evidenceSummary(a, text);
  const dl = h('button', { class: 'btn small', type: 'button' }, 'download evidence summary');
  dl.addEventListener('click', () => { download('unmask-evidence.txt', summary); toast('Evidence summary saved.'); });
  const pdf = h('button', { class: 'btn small', type: 'button' }, 'save as PDF');
  pdf.addEventListener('click', () => printDoc('Unmask report', summary));
  const say = h('button', { class: 'btn small', type: 'button' }, 'read aloud');
  say.addEventListener('click', () => speak(`${a.levelLabel}. ${a.family ? a.family.how : ''} Do not click, reply or pay.`, say));
  const share = fold('share, save and evidence', [
    h('div', { class: 'row' }, copyRed, dl, pdf, say),
    h('p', { class: 'dim small-note' }, 'Redacted text hides phone numbers, links, UPI IDs and long numbers so it is safer to forward.'),
    h('pre', { class: 'redacted' }, red),
    h('h3', { class: 'when' }, 'evidence to keep'),
    h('ul', { class: 'plain' }, EVIDENCE_ITEMS.map((x) => h('li', {}, x))),
  ]);
  return [why, reply, share];
}

/* ---------- library extras: tip, quiz, glossary ---------- */
export function initLibraryExtras() {
  const root = $('#lib-extra');
  if (!root) return;
  const quizBox = h('div', { class: 'quizbox' });
  function startQuiz() {
    const qs = pickQuiz();
    let i = 0; let score = 0;
    const show = () => {
      clear(quizBox);
      if (i >= qs.length) {
        const again = h('button', { class: 'btn primary', type: 'button' }, 'play again');
        again.addEventListener('click', startQuiz);
        quizBox.append(h('p', { class: 'vlabel', role: 'status' }, `${score} of ${qs.length} right`), h('p', { class: 'dim' }, score >= 7 ? 'Sharp eyes. Pass the quiz to someone in your family.' : 'Scammers count on this. Read the explanations and try again.'), again);
        return;
      }
      const q = qs[i];
      const fb = h('div', { class: 'quizfb', role: 'status' });
      const answer = (isScam) => {
        const ok = isScam === q.scam;
        if (ok) score += 1;
        quizBox.querySelectorAll('button').forEach((b) => { b.disabled = true; });
        const next = h('button', { class: 'btn small', type: 'button' }, i + 1 >= qs.length ? 'see score' : 'next');
        next.addEventListener('click', () => { i += 1; show(); });
        fb.append(h('b', { class: ok ? 'okc' : 'badc' }, ok ? 'Right. ' : 'Not quite. '), q.scam ? `This was a scam. ${q.why}` : `This was genuine. ${q.why}`, h('div', {}, next));
        next.focus();
      };
      const yes = h('button', { class: 'btn', type: 'button' }, 'scam');
      const no = h('button', { class: 'btn', type: 'button' }, 'genuine');
      yes.addEventListener('click', () => answer(true)); no.addEventListener('click', () => answer(false));
      quizBox.append(h('p', { class: 'dim' }, `question ${i + 1} of ${qs.length}`), h('blockquote', { class: 'qtext' }, q.text), h('div', { class: 'row' }, yes, no), fb);
      yes.focus();
    };
    show();
  }
  const startBtn = h('button', { class: 'btn primary', type: 'button' }, 'start the quiz');
  startBtn.addEventListener('click', startQuiz);
  root.append(
    h('section', { class: 'card tipcard', 'aria-label': 'Tip of the day' }, h('h2', {}, 'tip of the day'), h('p', {}, tipOfDay())),
    fold('spot the scam quiz', [h('p', { class: 'dim' }, 'Eight real-style messages. Scam or genuine?'), startBtn, quizBox]),
    fold('glossary', h('dl', { class: 'gloss' }, GLOSSARY.flatMap(([t, d]) => [h('dt', {}, t), h('dd', {}, d)]))));
}

/* ---------- help extras: wallet card ---------- */
export function initHelpExtras() {
  const root = $('#help-extra');
  if (!root) return;
  const rules = ['Nobody real asks for your OTP, PIN or CVV.', 'You never need a PIN to receive money.', 'No agency arrests anyone on a video call.', 'Urgency is the tool. Pause ten minutes and call back on a number you trust.', 'Never install an app or share your screen for a caller.'];
  const card = h('div', { class: 'wallet' }, h('b', {}, 'SCAM STOP CARD'), h('ol', {}, rules.map((r) => h('li', {}, r))), h('p', {}, 'Lost money? Call 1930 at once.'));
  const pr = h('button', { class: 'btn small', type: 'button' }, 'print or save as PDF');
  pr.addEventListener('click', () => printDoc('Scam stop card', card.cloneNode(true), 'walletprint'));
  const fam = h('button', { class: 'btn small', type: 'button' }, 'copy for the family chat');
  fam.addEventListener('click', () => copyText(`Scam stop card\n${rules.map((r, i) => `${i + 1}. ${r}`).join('\n')}\nLost money? Call 1930 at once.`, fam));
  root.append(fold('wallet card and family kit', [card, h('div', { class: 'row', style: 'margin-top:12px' }, pr, fam)]));
}

/* ---------- toolbox extras: live call check ---------- */
export function initCallCheck() {
  const root = $('#call-box');
  if (!root) return;
  const out = h('div', { class: 'callout', 'aria-live': 'polite' });
  const boxes = CALL_CHECKS.map((c) => {
    const cb = h('input', { type: 'checkbox', id: `call-${c.id}`, value: c.id });
    cb.addEventListener('change', update);
    return cb;
  });
  function update() {
    const v = callVerdict(boxes.filter((b) => b.checked).map((b) => b.value));
    clear(out);
    out.append(h('div', { class: `miniverdict ${v.level === 'scam' ? 'stop' : 'careful'}` }, h('div', { class: 'mv-h' }, v.headline), h('p', { class: 'dim' }, v.advice),
      v.level === 'scam' ? h('a', { class: 'btn primary', href: 'tel:1930' }, 'call 1930') : null));
  }
  root.append(h('div', { class: 'checks callchecks', role: 'group', 'aria-label': 'What is happening on the call' }, CALL_CHECKS.map((c, i) => h('label', { for: `call-${c.id}` }, boxes[i], c.text))), out);
  update();
}

/* ---------- settings, command palette ---------- */
const BIG = 'unmask.big';
export function applyBig(on) { document.documentElement.classList.toggle('big', on); }

export function initSettings(go) {
  try { applyBig(localStorage.getItem(BIG) === '1'); } catch { /* ignore */ }
  const dlg = $('#settings');
  if (!dlg) return;
  const body = $('#settings-body');
  let deferred = null;
  window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); deferred = e; });
  function render() {
    clear(body);
    const big = h('input', { type: 'checkbox', id: 'big-on' });
    big.checked = document.documentElement.classList.contains('big');
    big.addEventListener('change', () => { applyBig(big.checked); try { localStorage.setItem(BIG, big.checked ? '1' : '0'); } catch { /* ignore */ } });
    const install = h('button', { class: 'btn small', type: 'button' }, 'install as app');
    install.addEventListener('click', async () => { if (deferred) { deferred.prompt(); deferred = null; } else toast('Use your browser menu: Add to home screen or Install.'); });
    const exp = h('button', { class: 'btn small', type: 'button' }, 'export my data');
    exp.addEventListener('click', () => { download('unmask-data.json', exportData()); });
    const file = h('input', { type: 'file', accept: 'application/json', id: 'imp-file', 'aria-label': 'Import data file' });
    file.addEventListener('change', async () => { const r = importData(await file.files[0].text()); toast(r.ok ? `Imported ${r.count} item${r.count === 1 ? '' : 's'}.` : 'That file is not an Unmask export.'); render(); });
    const wipe = h('button', { class: 'btn small danger', type: 'button' }, 'wipe all local data');
    wipe.addEventListener('click', () => { const n = wipeData(); toast(`Removed ${n} saved item${n === 1 ? '' : 's'}.`); render(); });
    const t = trends(loadHistory());
    body.append(
      h('label', { class: 'setrow', for: 'big-on' }, big, 'large text, easy-read mode'),
      h('p', { class: 'setrow' }, h('span', { class: `badge ${navigator.onLine ? 'on' : 'off'}`, id: 'net-badge' }, navigator.onLine ? 'online' : 'offline'), h('span', { class: 'dim' }, ' The checks work offline once the page has loaded.'), install),
      h('h3', { class: 'when' }, 'your scans'),
      historyEnabled() && t.total ? h('p', {}, `${t.total} saved. ${t.level.scam} scam, ${t.level.suspicious} suspicious, ${t.level.safe} safe. Average risk ${t.avg}.${t.top.length ? ` Most seen: ${t.top.map(([n, c]) => `${n} (${c})`).join(', ')}.` : ''}`) : h('p', { class: 'dim' }, 'Turn on "remember recent scans" on the home tab to see trends here.'),
      h('h3', { class: 'when' }, 'your data'),
      h('div', { class: 'row' }, exp, h('label', { class: 'btn small file', for: 'imp-file' }, 'import', file), wipe));
  }
  $('#show-settings').addEventListener('click', () => { render(); dlg.showModal && dlg.showModal(); });
  window.addEventListener('online', render); window.addEventListener('offline', render);
  document.addEventListener('unmask:settings', () => { render(); dlg.showModal && dlg.showModal(); });
}

const COMMANDS = [
  ['Scan a message', 'analyze'], ['Check a UPI link or QR', 'upi'], ['Check a link', 'tools', '#link-in'], ['Check a phone number', 'tools', '#phone-in'],
  ['I am on a scam call right now', 'tools', '#call-box'], ['Scan many messages', 'tools', '#bulk-in'], ['Report it and get help', 'help'], ['Scam library and quiz', 'lib'], ['See the proof', 'proof'],
];
export function initPalette(select) {
  const dlg = $('#palette'); if (!dlg) return;
  const input = $('#pal-in'); const list = $('#pal-list');
  let shown = [];
  const draw = () => {
    const q = input.value.trim().toLowerCase();
    shown = COMMANDS.filter((c) => c[0].toLowerCase().includes(q));
    clear(list);
    shown.forEach((c, i) => { const b = h('button', { class: 'palitem', type: 'button', role: 'option' }, c[0]); b.addEventListener('click', () => run(i)); list.append(h('li', {}, b)); });
  };
  const run = (i) => { const c = shown[i]; if (!c) return; dlg.close(); select(c[1]); if (c[2]) setTimeout(() => { const el = $(c[2]); el && el.scrollIntoView({ block: 'center' }); el && el.focus && el.focus(); }, 30); };
  input.addEventListener('input', draw);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); run(0); } });
  document.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); input.value = ''; draw(); dlg.showModal && dlg.showModal(); input.focus(); } });
  $('#show-palette')?.addEventListener('click', () => { input.value = ''; draw(); dlg.showModal && dlg.showModal(); input.focus(); });
}
