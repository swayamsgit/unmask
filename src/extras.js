// Pure helpers for the extra tools. No DOM here so they can be unit tested.

import { DEV, HOLDOUT } from './benchmark-data.js';
import { analyze } from './analyze.js';

/* ---------- why this score ---------- */
export function whyScore(a) {
  const rows = a.redFlags.map((f) => ({ label: f.label, points: f.weight }));
  const e = a.entities;
  if (e.urls.some((u) => u.risk >= 35)) rows.push({ label: 'Risky link in the message', points: 18 });
  if (e.upiIds.some((u) => u.risk >= 40)) rows.push({ label: 'Risky UPI ID in the message', points: 16 });
  if (e.urls.some((u) => /\.apk$/i.test(u.url))) rows.push({ label: 'Link to an app file (.apk)', points: 26 });
  const stages = Math.max(0, a.stages.length - 1);
  if (stages) rows.push({ label: `${a.stages.length} stages of the con together`, points: stages * 8 });
  const total = rows.reduce((n, r) => n + r.points, 0);
  const notes = [];
  if (a.benignContext && a.level === 'safe' && total > 0) notes.push('This looks like a genuine notice or warning, so the score was capped low.');
  return { rows, total, notes };
}

/* ---------- reply safely ---------- */
const FAMILY_LINE = {
  digital_arrest: 'No agency arrests anyone on a video call. Hang up, then call 112 or your local police yourself.',
  bank_kyc: 'Hang up or ignore it. If you worry, call the number printed on your card or open your bank\'s own app.',
  job_task: 'A real job never asks you to pay first or to deposit money to earn. Stop and block.',
  lottery_prize: 'You cannot win a contest you never entered. Never pay a fee to get a prize.',
  investment: 'Guaranteed returns do not exist. Leave the group and do not transfer more.',
  refund_support: 'Never install an app or share your screen for a refund. Hang up.',
  courier_customs: 'Check the parcel only on the courier\'s official site or app with your own tracking number.',
  electricity_bill: 'Check your bill on the power company\'s official app or site, not through a number in a message.',
  loan_app: 'Do not pay anything to people threatening you. Report it and keep the screenshots.',
  marketplace_qr: 'You never scan a QR or enter a PIN to receive money. Cancel the deal.',
  sextortion: 'Do not pay. Stop replying, keep screenshots, report on cybercrime.gov.in and call 1930.',
};

export function safeReply(a) {
  const fam = a.family && FAMILY_LINE[a.family.id];
  const say = a.level === 'safe'
    ? ['If you still want to check it, open the organisation\'s app or type its website yourself.']
    : [
      'Best: say nothing. Replying tells them your number is live.',
      'If you must answer a caller: "I will call back on the official number." Then hang up.',
      fam,
    ].filter(Boolean);
  const never = [
    'Never share an OTP, PIN, CVV or card number.',
    'Never click the link or open an attachment.',
    'Never install an app or share your screen.',
    'Never send money "to verify" or "to get a refund".',
    'Do not argue or threaten. Block the number and report it.',
  ];
  return { say, never };
}

/* ---------- redact before sharing ---------- */
export function redact(text, a) {
  let out = String(text || '');
  if (a) {
    for (const u of a.entities.urls) out = out.split(u.url).join('[link]');
    for (const u of a.entities.upiIds) out = out.split(u.vpa).join('[upi id]');
    for (const m of a.entities.emails) out = out.split(m).join('[email]');
  }
  out = out.replace(/https?:\/\/\S+/gi, '[link]');
  out = out.replace(/\b[\w.-]+@[\w-]+\b/g, '[id]');
  out = out.replace(/(\+?91[\s-]?)?[6-9]\d{4}[\s-]?\d{5}\b/g, '[phone]');
  out = out.replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[number]');
  out = out.replace(/\b\d{5,}\b/g, '[number]');
  return out;
}

/* ---------- look-alike domains ---------- */
const BRANDS = { sbi: 'sbi.co.in', hdfc: 'hdfcbank.com', hdfcbank: 'hdfcbank.com', icici: 'icicibank.com', icicibank: 'icicibank.com', axisbank: 'axisbank.com', paytm: 'paytm.com', phonepe: 'phonepe.com', npci: 'npci.org.in', amazon: 'amazon.in', flipkart: 'flipkart.com', uidai: 'uidai.gov.in', kotak: 'kotak.com', canara: 'canarabank.com', incometax: 'incometax.gov.in' };

const norm = (s) => s.toLowerCase().replace(/rn/g, 'm').replace(/vv/g, 'w').replace(/[0]/g, 'o').replace(/[1|l]/g, 'i');

function dist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i, ...Array(b.length).fill(0)]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

/** Finds a domain word that is one typo away from a known brand. Returns null for the real domains. */
export function lookalike(host) {
  const h = String(host || '').toLowerCase();
  if (!h) return null;
  for (const dom of Object.values(BRANDS)) if (h === dom || h.endsWith(`.${dom}`)) return null;
  const tokens = h.split(/[.\-_]/).filter(Boolean);
  for (const t of tokens) {
    for (const [brand, dom] of Object.entries(BRANDS)) {
      if (t === brand) continue;
      const near = norm(t) === norm(brand) || (brand.length >= 5 && t.length >= 5 && dist(t, brand) === 1);
      if (near) return { brand, domain: dom, word: t };
    }
  }
  return null;
}

/* ---------- group similar messages ---------- */
const words = (t) => new Set(String(t).toLowerCase().replace(/\d+/g, ' ').split(/[^a-z]+/).filter((w) => w.length >= 4));

export function similarGroups(texts, threshold = 0.5) {
  const sets = texts.map(words);
  const parent = texts.map((_, i) => i);
  const find = (i) => (parent[i] === i ? i : (parent[i] = find(parent[i])));
  for (let i = 0; i < texts.length; i++) {
    for (let j = i + 1; j < texts.length; j++) {
      if (!sets[i].size || !sets[j].size) continue;
      let inter = 0;
      for (const w of sets[i]) if (sets[j].has(w)) inter += 1;
      const jac = inter / (sets[i].size + sets[j].size - inter);
      if (jac >= threshold) parent[find(i)] = find(j);
    }
  }
  const groups = new Map();
  texts.forEach((_, i) => { const r = find(i); groups.set(r, [...(groups.get(r) || []), i]); });
  return [...groups.values()].filter((g) => g.length > 1);
}

/* ---------- live call checklist ---------- */
export const CALL_CHECKS = [
  { id: 'authority', text: 'They say they are police, CBI, customs, RBI or my bank', hard: false },
  { id: 'case', text: 'They say there is a case, a parcel with something illegal, or an arrest', hard: false },
  { id: 'video', text: 'They tell me to stay on the call or a video call and not hang up', hard: true },
  { id: 'otp', text: 'They ask for an OTP, PIN, CVV or card number', hard: true },
  { id: 'app', text: 'They ask me to install an app or share my screen', hard: true },
  { id: 'safe', text: 'They ask me to move money to a "safe", "RBI" or "verification" account', hard: true },
  { id: 'secret', text: 'They tell me not to tell family, friends or my bank', hard: true },
  { id: 'rush', text: 'They push me to act within minutes', hard: false },
  { id: 'number', text: 'The call is from a mobile or overseas number, not an official line', hard: false },
  { id: 'link', text: 'They sent a link to pay or verify', hard: false },
];

export function callVerdict(ids) {
  const set = new Set(ids);
  const picked = CALL_CHECKS.filter((c) => set.has(c.id));
  const hard = picked.filter((c) => c.hard).length;
  if (hard >= 1) return { level: 'scam', headline: 'Hang up now', advice: 'These are scam moves. Hang up, do not call back that number, and call 1930 if you have shared anything or sent money.' };
  if (picked.length >= 3) return { level: 'scam', headline: 'Very likely a scam', advice: 'Hang up. Call the organisation on a number you find yourself, never one the caller gives you.' };
  if (picked.length >= 1) return { level: 'suspicious', headline: 'Be careful', advice: 'Say you will call back on the official number, then hang up and check.' };
  return { level: 'unknown', headline: 'Nothing ticked yet', advice: 'Tick anything that is happening on the call.' };
}

/* ---------- evidence locker ---------- */
export const EVIDENCE_ITEMS = [
  'Screenshot of the message or chat, with the sender number or name visible',
  'Screenshot of the call log showing the number and time',
  'The link, copied as text (do not open it again)',
  'Payment receipt, UTR or transaction ID, and bank SMS alerts',
  'Names of any apps they made you install',
  'Any UPI ID, bank account or QR they gave you',
];

export function evidenceSummary(a, text, now = new Date()) {
  const e = a.entities;
  const lines = [
    'UNMASK EVIDENCE SUMMARY',
    `Created: ${now.toISOString().slice(0, 16).replace('T', ' ')} UTC`,
    `Verdict: ${a.levelLabel} (risk ${a.score}/100)`,
    a.family ? `Pattern: ${a.family.name}` : 'Pattern: not classified',
    '',
    'Links: ' + (e.urls.map((u) => u.url).join(', ') || 'none'),
    'UPI IDs: ' + (e.upiIds.map((u) => u.vpa).join(', ') || 'none'),
    'Phone numbers: ' + (e.phones.map((p) => `+91 ${p}`).join(', ') || 'none'),
    'Amounts: ' + (e.amounts.map((n) => `Rs ${n}`).join(', ') || 'none'),
    '',
    'Red flags:',
    ...a.redFlags.map((f) => `- ${f.label}`),
    '',
    'Original message:',
    text,
    '',
    'Attach the screenshots listed in the evidence checklist when you file the complaint.',
  ];
  return lines.join('\n');
}

/* ---------- quiz ---------- */
export function pickQuiz(rng = Math.random, scams = 5, genuine = 3) {
  const shuffle = (arr) => { const x = [...arr]; for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rng() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; } return x; };
  const all = [...DEV, ...HOLDOUT];
  const pick = [...shuffle(all.filter((m) => m.label === 'scam')).slice(0, scams), ...shuffle(all.filter((m) => m.label === 'benign')).slice(0, genuine)];
  return shuffle(pick).map((m) => {
    const a = analyze(m.text);
    const scam = m.label === 'scam';
    return { text: m.text, scam, why: scam ? a.redFlags.slice(0, 2).map((f) => f.label).join('; ') || 'Scam tactics throughout.' : 'A genuine-looking notice. Even so, nobody real asks for your OTP or PIN.' };
  });
}

/* ---------- tips and glossary ---------- */
export const TIPS = [
  'Nobody real asks for your OTP. Not the bank, not the police, not a courier.',
  'You never enter a PIN to receive money. A PIN means money is going out.',
  'A "digital arrest" does not exist. No agency arrests anyone over video call.',
  'A real job does not ask you to pay or deposit money before you earn.',
  'Urgency is the tool. Real problems survive a ten-minute pause.',
  'Never install an app a caller asks for, even "for a refund".',
  'Call your bank only on the number printed on your card.',
  'A prize you never entered for is not a prize.',
  'Guaranteed returns are a script, not an investment.',
  'Shortened links hide where you are going. Type the website yourself.',
  'Scammers use your fear. Slow down and call someone you trust.',
  'Report fast. Calling 1930 in the first hour gives the best chance of holding the money.',
  'Fake customer-care numbers show up in search results. Use the number in the official app.',
  'Do not scan a QR code to get paid. QR codes are for paying.',
];
export const tipOfDay = (d = new Date()) => TIPS[Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000) % TIPS.length];

export const GLOSSARY = [
  ['UTR', 'Unique Transaction Reference. The number your bank gives each payment. Police and banks ask for it.'],
  ['Collect request', 'A UPI "request money" message. If you approve it and enter your PIN, you pay them.'],
  ['KYC', 'Know Your Customer. Identity checks banks do in a branch or their own app, not by text link.'],
  ['Mule account', 'A bank account used to receive and pass on stolen money. Often belongs to a person who was tricked or paid.'],
  ['Phishing', 'A fake message or site that tricks you into giving details. By SMS it is called smishing, by phone vishing.'],
  ['Remote-access app', 'An app that lets someone else see and control your phone. Scammers ask you to install one.'],
  ['Digital arrest', 'A scam where callers pose as police or CBI and keep you on a video call. It is not a real legal process.'],
  ['1930', 'The national cyber fraud helpline in India. Call it quickly after losing money.'],
];

/* ---------- local data export, import, wipe ---------- */
const PREFIX = 'unmask.';
const ls = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export function exportData() {
  const s = ls(); const data = {};
  if (s) for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) data[k] = s.getItem(k); }
  return JSON.stringify({ app: 'unmask', version: 1, data }, null, 2);
}

export function importData(json) {
  const s = ls();
  let obj;
  try { obj = JSON.parse(json); } catch { return { ok: false, count: 0 }; }
  if (!s || !obj || obj.app !== 'unmask' || typeof obj.data !== 'object' || !obj.data) return { ok: false, count: 0 };
  let n = 0;
  for (const [k, v] of Object.entries(obj.data)) { if (k.startsWith(PREFIX) && typeof v === 'string' && v.length < 200000) { s.setItem(k, v); n += 1; } }
  return { ok: true, count: n };
}

export function wipeData() {
  const s = ls(); if (!s) return 0;
  const keys = []; for (let i = 0; i < s.length; i++) { const k = s.key(i); if (k && k.startsWith(PREFIX)) keys.push(k); }
  keys.forEach((k) => s.removeItem(k));
  return keys.length;
}

/* ---------- trends from opt-in history ---------- */
export function trends(items) {
  const level = { scam: 0, suspicious: 0, safe: 0 };
  const fam = {};
  for (const i of items) { level[i.level] = (level[i.level] || 0) + 1; if (i.family) fam[i.family] = (fam[i.family] || 0) + 1; }
  const top = Object.entries(fam).sort((x, y) => y[1] - x[1]).slice(0, 3);
  return { total: items.length, level, top, avg: items.length ? Math.round(items.reduce((n, i) => n + i.score, 0) / items.length) : 0 };
}

/* ---------- complaint form autosave (only when history is on) ---------- */
const FORM_KEY = 'unmask.form.v1';
export function saveForm(form) { const s = ls(); if (s) s.setItem(FORM_KEY, JSON.stringify(form)); }
export function loadForm() { const s = ls(); try { return s ? JSON.parse(s.getItem(FORM_KEY) || '{}') : {}; } catch { return {}; } }
export function clearForm() { const s = ls(); if (s) s.removeItem(FORM_KEY); }

