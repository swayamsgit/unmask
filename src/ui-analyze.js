import { h, $, clear, highlight, copyText, download, typeLog } from './dom.js';
import { analyze, LEVEL_LABEL } from './analyze.js';
import { STAGES } from './lexicon.js';
import { buildComplaint, buildCallScript, buildBankLetter, buildChecklist, buildFamilyWarning } from './templates.js';
import { SAMPLES } from './samples.js';
import { routesFor, HELPLINE, whatsappShare } from './resources.js';
import { resultCard } from './share.js';
import { emitState } from './mascot.js';
import { countUp } from './fx.js';
import { resultExtras } from './ui-extras.js';
import { saveForm, loadForm } from './extras.js';
import { historyEnabled, setHistoryEnabled, loadHistory, addHistory, clearHistory } from './history.js';

const STAGE_ORDER = ['hook', 'trust', 'pressure', 'isolation', 'ask'];

const VERDICT_TEXT = {
  scam: (a) => `This is a ${a.family ? a.family.name.toLowerCase() : 'scam'}. Do not click, reply or pay.`,
  suspicious: () => 'This has scam tactics in it. Do not act on it until you verify it a safe way.',
  safe: (a) => (a.benignContext ? 'This looks like a genuine notice. Still, never share an OTP or PIN.' : 'No scam tactics found. If it still feels wrong, trust that and verify first.'),
};

function fold(title, kids, { open = false, count = null } = {}) {
  const d = h('details', { class: 'fold' }, h('summary', {}, title, count != null ? h('span', { class: 'count' }, String(count)) : null), h('div', { class: 'foldbody' }, kids));
  if (open) d.open = true;
  return d;
}

function meter(score) {
  const on = Math.round(score / 5);
  return h('div', { class: 'meter', role: 'img', 'aria-label': `Risk ${score} out of 100` },
    Array.from({ length: 20 }, (_, i) => h('i', { class: i < on ? 'on' : '' })));
}

function logLines(a) {
  const e = a.entities;
  const lines = [
    { prefix: '[+] ', text: `reading ${a.inputChars} characters, ${a.sentences} sentences`, cls: 'ok' },
    { prefix: '[+] ', text: `checking ${e.urls.length} link(s), ${e.upiIds.length} UPI ID(s), ${e.phones.length} phone number(s)`, cls: 'ok' },
  ];
  for (const s of a.stages) lines.push({ prefix: s.stage === 'ask' || s.stage === 'isolation' ? '[x] ' : '[!] ', text: `${s.label.toUpperCase()}: ${s.count} tactic${s.count > 1 ? 's' : ''} found`, cls: s.stage === 'ask' || s.stage === 'isolation' ? 'bad' : 'warn' });
  lines.push({ prefix: '[=] ', text: `verdict ${a.levelLabel.toUpperCase()}, risk ${a.score}/100`, cls: a.level === 'scam' ? 'bad' : a.level === 'suspicious' ? 'warn' : 'ok' });
  return lines;
}

function verdictCard(a) {
  const card = h('section', { class: `verdict ${a.level}`, 'aria-labelledby': 'v-label' },
    h('div', { class: 'score', 'aria-hidden': 'true' }, String(a.score), h('small', {}, '/100')),
    h('div', {},
      h('div', { class: 'vlabel', id: 'v-label' }, a.levelLabel),
      h('p', { class: 'vtext' }, VERDICT_TEXT[a.level](a)),
      meter(a.score)));
  const sc = card.querySelector('.score');
  card.querySelectorAll('.meter i').forEach((el, i) => el.style.setProperty('--n', i));
  countUp(sc, a.score);
  return card;
}

function chain(a) {
  const seen = new Map(a.stages.map((s) => [s.stage, s]));
  return h('section', { class: 'card', 'aria-label': 'Stages of the con' },
    h('h2', {}, 'how the con works'),
    h('div', { class: 'chain' }, STAGE_ORDER.map((s, i) => {
      const hit = seen.get(s);
      return h('div', { class: `stage${hit ? ' on' : ''}`, 'data-s': s },
        h('div', { class: 'n' }, `0${i + 1}`),
        h('div', { class: 'nm' }, STAGES[s].label),
        h('div', { class: 'st' }, hit ? `seen ${hit.count}x` : 'not seen'));
    })),
    a.family ? h('p', {}, h('b', {}, 'Pattern: '), a.family.how) : null,
    a.family ? h('p', { class: 'dim' }, h('b', {}, 'Real thing: '), a.family.real) : null);
}

function timeline(a) {
  if (!a.timeline.length) return null;
  return fold('message, sentence by sentence', h('ol', { class: 'tl' }, a.timeline.map((t) => h('li', { 'data-s': t.stage },
      h('span', { class: 'tag' }, STAGES[t.stage].label),
      h('q', {}, highlight(t.text, t.hits.map((x) => x.snippet))),
      h('div', { class: 'why' }, t.hits.map((x) => x.label).join(' · '))))), { count: a.timeline.length });
}

function flags(a) {
  if (!a.redFlags.length) return null;
  return fold('red flags', h('ul', { class: 'flags' }, a.redFlags.map((f) => h('li', {}, h('b', {}, f.label), h('span', {}, f.explain)))), { count: a.redFlags.length });
}

function evidence(a) {
  const e = a.entities;
  const rows = [];
  e.urls.forEach((u) => rows.push({ type: 'link', value: u.url, sev: u.risk >= 60 ? 'high' : u.risk >= 30 ? 'medium' : 'ok', note: u.reasons[0] || '' }));
  e.upiIds.forEach((u) => rows.push({ type: 'UPI ID', value: u.vpa, sev: u.risk >= 40 ? 'high' : u.risk >= 20 ? 'medium' : 'ok', note: u.reasons[0] || 'Looks like a normal ID. Check the name your app shows.' }));
  e.phones.forEach((p, i) => rows.push({ type: 'phone', value: `+91 ${p}`, shown: e.phonesMasked[i], sev: 'medium', note: 'Number to report. Do not call it back.' }));
  e.amounts.forEach((n) => rows.push({ type: 'amount', value: `Rs ${n.toLocaleString('en-IN')}`, sev: 'ok', note: 'Amount they asked for or mentioned.' }));
  e.emails.forEach((m) => rows.push({ type: 'email', value: m, sev: 'medium', note: 'Check the domain carefully.' }));
  if (!rows.length) return null;
  return fold('evidence found', h('div', { class: 'tablewrap' }, h('table', {},
      h('thead', {}, h('tr', {}, ['type', 'value', 'risk', 'why', ''].map((x) => h('th', { scope: 'col' }, x)))),
      h('tbody', {}, rows.map((r) => {
        const btn = h('button', { class: 'copy', type: 'button', 'aria-label': `Copy ${r.type}` }, 'copy');
        btn.addEventListener('click', () => copyText(r.value, btn));
        return h('tr', {},
          h('td', {}, r.type),
          h('td', { style: 'word-break:break-all' }, r.shown || r.value),
          h('td', {}, h('span', { class: `sev ${r.sev}` }, r.sev === 'ok' ? 'info' : r.sev.toUpperCase())),
          h('td', { class: 'dim' }, r.note),
          h('td', {}, btn));
      })))), { count: rows.length, open: true });
}

function docs(a, text) {
  const state = { doc: 'complaint', form: { paid: false, sharedOtp: false, sharedCard: false, installedApp: false } };
  const docEl = h('pre', { class: 'doc', tabindex: '0', 'aria-label': 'Generated document' });
  const checkEl = h('ul', { class: 'todo' });
  const formEl = h('div', { class: 'form' });
  const fields = [
    ['name', 'Your name', 'text'], ['phone', 'Your mobile', 'text'], ['city', 'City and state', 'text'],
    ['when', 'When it happened (date, time)', 'text'], ['bank', 'Your bank and last 4 of account', 'text'],
    ['amount', 'Amount lost (Rs)', 'text'], ['utr', 'UTR or transaction ID', 'text'],
  ];
  const inputs = {};
  const saved = historyEnabled() ? loadForm() : {};
  fields.forEach(([k, label, type]) => {
    const input = h('input', { type, id: `f-${k}`, autocomplete: 'off' });
    inputs[k] = input;
    if (saved[k]) { input.value = saved[k]; state.form[k] = saved[k]; }
    input.addEventListener('input', () => { state.form[k] = input.value; if (historyEnabled()) saveForm(Object.fromEntries(fields.map(([f]) => [f, state.form[f] || '']))); render(); });
    formEl.append(h('div', {}, h('label', { for: `f-${k}` }, label), input));
  });
  const checks = h('div', { class: 'checks', role: 'group', 'aria-label': 'What happened' });
  [['paid', 'I paid money'], ['sharedOtp', 'I shared an OTP or PIN'], ['sharedCard', 'I shared card details'], ['installedApp', 'I installed an app they asked for']].forEach(([k, label]) => {
    const cb = h('input', { type: 'checkbox', id: `c-${k}` });
    cb.addEventListener('change', () => { state.form[k] = cb.checked; render(); });
    checks.append(h('label', { for: `c-${k}` }, cb, label));
  });

  const builders = {
    complaint: { label: 'cybercrime.gov.in complaint', file: 'unmask-complaint.txt', fn: () => buildComplaint(a, state.form, text) },
    script: { label: '1930 call script', file: 'unmask-1930-script.txt', fn: () => buildCallScript(a, state.form) },
    letter: { label: 'bank letter', file: 'unmask-bank-letter.txt', fn: () => buildBankLetter(a, state.form) },
    family: { label: 'warn my family', file: 'unmask-family-warning.txt', fn: () => buildFamilyWarning(a, text) },
  };
  const tabBtns = {};
  const tabsEl = h('div', { class: 'doctabs', role: 'group', 'aria-label': 'Choose a document' });
  Object.entries(builders).forEach(([k, b]) => {
    const btn = h('button', { class: 'btn small', type: 'button', 'aria-pressed': String(k === state.doc) }, b.label);
    btn.addEventListener('click', () => { state.doc = k; render(); });
    tabBtns[k] = btn;
    tabsEl.append(btn);
  });

  function render() {
    for (const [k, btn] of Object.entries(tabBtns)) btn.setAttribute('aria-pressed', String(k === state.doc));
    const body = builders[state.doc].fn();
    clear(docEl);
    // Show [bracketed blanks] highlighted so nothing is missed.
    body.split(/(\[[^\]\n]{1,60}\])/g).forEach((part) => {
      docEl.append(/^\[[^\]\n]+\]$/.test(part) ? h('span', { class: 'blank' }, part) : part);
    });
    docEl.dataset.text = body;
    clear(checkEl);
    buildChecklist(a, state.form).forEach((i) => checkEl.append(h('li', { class: i.urgent ? 'urgent' : '' }, i.text)));
  }
  render();

  const copyBtn = h('button', { class: 'btn', type: 'button' }, 'copy text');
  copyBtn.addEventListener('click', () => copyText(docEl.dataset.text, copyBtn));
  const dlBtn = h('button', { class: 'btn', type: 'button' }, 'download .txt');
  dlBtn.addEventListener('click', () => download(builders[state.doc].file, docEl.dataset.text));
  const printBtn = h('button', { class: 'btn', type: 'button' }, 'print or save PDF');
  printBtn.addEventListener('click', () => window.print());

  const waBtn = h('a', { class: 'btn', href: '#', target: '_blank', rel: 'noopener noreferrer' }, 'send on WhatsApp');
  waBtn.addEventListener('click', () => { waBtn.href = whatsappShare(docEl.dataset.text); });
  const sec = h('section', { class: 'card', 'aria-label': 'Act now' },
    h('h2', {}, 'your complaint, ready to send'),
    h('details', { class: 'fold inner' }, h('summary', {}, 'add your details (optional)'), h('div', { class: 'foldbody' }, checks, formEl)),
    tabsEl, docEl, h('div', { class: 'row' }, copyBtn, dlBtn, printBtn, waBtn));
  sec.getDoc = () => docEl.dataset.text;
  return sec;
}

function imgBtn(a) {
  const b = h('button', { class: 'btn', type: 'button' }, 'save as image');
  b.addEventListener('click', async () => {
    const blob = await resultCard(a);
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    const link = h('a', { href: url, download: 'unmask-result.png' });
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 2000);
  });
  return b;
}

function reportCard(a, form, getDoc) {
  const routes = routesFor(a, form);
  const note = h('p', { class: 'dim small-note', role: 'status' });
  const cards = routes.map((r) => {
    const open = h('a', { class: 'btn small', href: r.url, target: '_blank', rel: 'noopener noreferrer' }, 'open site \u2197');
    open.addEventListener('click', async () => {
      try { await navigator.clipboard.writeText(getDoc()); note.textContent = 'Complaint text copied. Paste it into the form that just opened.'; } catch { note.textContent = ''; }
    });
    return h('div', { class: 'ch' }, h('b', {}, r.name), h('p', { class: 'dim' }, r.why), open);
  });
  return h('section', { class: 'card', 'aria-label': 'Report it' },
    h('h2', {}, 'what to do now'),
    h('div', { class: 'row', style: 'margin-bottom:14px' }, h('a', { class: 'btn primary', href: HELPLINE.tel }, 'call 1930 (money lost?)'),
      h('a', { class: 'btn', href: '#help' }, 'full recovery checklist'),
      imgBtn(a)),
    h('div', { class: 'chgrid' }, cards),
    h('p', { class: 'notice' }, 'Opening a site copies your complaint text.'),
    note);
}

function aiBox(a, text) {
  const out = h('p', { class: 'dim', role: 'status' });
  const sel = h('select', { id: 'ai-lang', 'aria-label': 'Language for the explanation', style: 'width:auto' },
    [['English', 'English'], ['Hindi', 'हिन्दी'], ['Odia', 'ଓଡ଼ିଆ'], ['Hinglish', 'Hinglish']].map(([v, l]) => h('option', { value: v }, l)));
  const btn = h('button', { class: 'btn', type: 'button' }, 'explain in my language (AI)');
  btn.addEventListener('click', async () => {
    btn.disabled = true;
    out.textContent = 'Asking Gemini...';
    try {
      const res = await fetch('/api/explain', {
        method: 'POST', headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ text: text.slice(0, 3000), lang: sel.value, score: a.score, family: a.family ? a.family.name : '', flags: a.redFlags.slice(0, 6).map((f) => f.label) }),
      });
      const data = await res.json();
      if (!res.ok || !data.explanation) throw new Error(data.error || 'unavailable');
      clear(out);
      out.className = '';
      out.append(h('b', {}, 'Simple explanation (AI-written, check it before relying on it): '), data.explanation);
    } catch {
      out.className = 'dim';
      out.textContent = 'The AI explanation is not available right now. The analysis above does not need it.';
    } finally { btn.disabled = false; }
  });
  return h('section', { class: 'ai', 'aria-label': 'Optional AI explanation' },
    h('div', { class: 'row' }, btn, sel),
    h('p', { class: 'notice' }, 'Optional. Sends the text to Google Gemini. Otherwise nothing leaves your device.'),
    out);
}

export function initAnalyze() {
  const msg = $('#msg');
  const out = $('#out');
  const samples = $('#samples');
  let typing = null;

  SAMPLES.forEach((s) => {
    const b = h('button', { class: 'chip', type: 'button' }, s.label);
    b.addEventListener('click', () => { msg.value = s.text; run(); });
    samples.append(b);
  });

  $('#paste').addEventListener('click', async () => {
    try { msg.value = await navigator.clipboard.readText(); run(); } catch { msg.focus(); out.replaceChildren(h('div', { class: 'card', role: 'alert' }, 'Your browser blocked clipboard access. Long-press the box and paste instead.')); }
  });

  async function run() {
    const text = msg.value;
    if (typing) typing.skip();
    clear(out);
    if (!text.trim()) {
      out.append(h('div', { class: 'card', role: 'alert' }, 'Paste a message first, or tap one of the samples.'));
      msg.focus();
      return;
    }
    const a = analyze(text);
    emitState('scanning');
    addHistory(text, a);
    renderHist();
    const log = h('pre', { class: 'log' });
    const skip = h('button', { class: 'btn small', type: 'button' }, 'skip animation');
    const logCard = h('section', { class: 'card', 'aria-label': 'Analysis log' }, h('h2', {}, 'analysis log'), log, skip);
    out.append(logCard);
    typing = typeLog(log, logLines(a));
    skip.addEventListener('click', () => typing.skip());
    await typing.done;
    skip.remove();
    logCard.remove();
    emitState(a.level === 'scam' ? 'scam' : a.level === 'suspicious' ? 'suspicious' : 'safe');
    const docsEl = a.level !== 'safe' ? docs(a, text) : null;
    const e = a.entities;
    const chips = h('p', { class: 'scanned' }, `scanned ${a.sentences} sentence${a.sentences > 1 ? 's' : ''} \u00b7 ${e.urls.length} link${e.urls.length === 1 ? '' : 's'} \u00b7 ${e.upiIds.length} UPI ID${e.upiIds.length === 1 ? '' : 's'} \u00b7 ${e.phones.length} phone${e.phones.length === 1 ? '' : 's'}`);
    const result = h('div', { class: 'reveal' }, chips,
      verdictCard(a), chain(a),
      docsEl ? reportCard(a, {}, () => docsEl.getDoc()) : null,
      timeline(a), flags(a), evidence(a),
      ...resultExtras(a, text),
      docsEl,
      a.level !== 'safe' ? aiBox(a, text) : null);
    out.append(result);
    result.querySelector('.verdict').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const histEl = $('#hist');
  function renderHist() {
    clear(histEl);
    const on = historyEnabled();
    const cb = h('input', { type: 'checkbox', id: 'hist-on' });
    cb.checked = on;
    cb.addEventListener('change', () => { setHistoryEnabled(cb.checked); renderHist(); });
    const row = h('div', { class: 'row histbar' }, h('label', { for: 'hist-on' }, cb, 'remember recent scans on this device'));
    if (on) {
      const items = loadHistory();
      if (items.length) {
        const clr = h('button', { class: 'linkbtn', type: 'button' }, 'clear all');
        clr.addEventListener('click', () => { clearHistory(); renderHist(); });
        row.append(clr);
      }
      histEl.append(row);
      if (items.length) histEl.append(h('ul', { class: 'histlist' }, items.slice(0, 5).map((i) => h('li', {},
        h('span', { class: `sev ${i.level === 'scam' ? 'high' : i.level === 'suspicious' ? 'medium' : 'ok'}` }, String(i.score)),
        h('span', { class: 'dim' }, `${i.family || (i.level === 'safe' ? 'looks safe' : 'scam tactics')} \u00b7 ${i.preview}...`)))));
    } else histEl.append(row);
  }
  renderHist();

  $('#run').addEventListener('click', run);
  $('#clear').addEventListener('click', () => { msg.value = ''; clear(out); emitState('idle'); msg.focus(); });
  msg.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); });
  return { run, load(t) { msg.value = t; run(); } };
}
