import { analyze } from './analyze.js';
import { checkUrl } from './extract.js';
import { lookalike } from './extras.js';

export const MAX_BULK = 25;

/** Split pasted text into separate messages: blank-line gaps or "---" lines. */
export function splitMessages(text) {
  return String(text || '')
    .split(/\n\s*\n+|^\s*-{3,}\s*$/m)
    .map((s) => s.trim())
    .filter((s) => s && !/^-{3,}$/.test(s))
    .slice(0, MAX_BULK);
}

export function bulkScan(text) {
  return splitMessages(text).map((t, i) => {
    const a = analyze(t);
    return { n: i + 1, text: t, score: a.score, level: a.level, label: a.levelLabel, family: a.family ? a.family.name : '' };
  });
}

export function summarize(rows) {
  const c = { scam: 0, suspicious: 0, safe: 0 };
  rows.forEach((r) => { c[r.level] += 1; });
  return c;
}

/** Verdict for one pasted link or domain. */
export function linkVerdict(raw) {
  const input = String(raw || '').trim().split(/\s+/)[0] || '';
  if (!input) return null;
  const r = checkUrl(input);
  if (!r) return { level: 'invalid', host: '', risk: 0, reasons: ['That does not look like a web address.'], headline: 'Not a link' };
  const look = r.official ? null : lookalike(r.host);
  const reasons = look ? [`"${look.word}" looks like "${look.brand}". The real site is ${look.domain}.`, ...r.reasons] : r.reasons;
  const risk = look ? Math.max(r.risk, 55) : r.risk;
  const level = r.official ? 'safe' : risk >= 50 ? 'scam' : risk >= 20 ? 'suspicious' : 'unknown';
  const headline = { safe: 'Official domain', scam: 'Likely a trap', suspicious: 'Be careful', unknown: 'Unknown site' }[level];
  return { level, host: r.host, risk, reasons, headline, lookalike: look };
}

const FOREIGN = { 92: 'Pakistan', 84: 'Vietnam', 62: 'Indonesia', 63: 'the Philippines', 60: 'Malaysia', 95: 'Myanmar', 855: 'Cambodia', 856: 'Laos', 234: 'Nigeria', 44: 'the UK', 1: 'the US or Canada', 86: 'China', 66: 'Thailand', 971: 'the UAE' };

/** Honest, offline check of a caller number or SMS sender ID. It never says a number is safe. */
export function phoneVerdict(raw) {
  const input = String(raw || '').trim();
  if (!input) return null;
  const header = input.replace(/\s/g, '').match(/^([A-Za-z]{2})-([A-Za-z0-9]{3,8})$/);
  if (header) return { level: 'unknown', headline: 'SMS sender ID', reasons: ['Registered sender IDs like this are used by banks and firms, but a message can still be a lookalike.', 'Judge the message, not the sender name. Never act on a link in it.'] };
  const d = input.replace(/[\s\-().]/g, '');
  if (!/^\+?\d{6,15}$/.test(d)) return { level: 'invalid', headline: 'Not a phone number', reasons: ['Enter digits with an optional + country code, or a sender ID like AX-SBIBNK.'] };
  if (/^140\d{7}$/.test(d)) return { level: 'suspicious', headline: 'Promotional call line', reasons: ['Numbers starting 140 are telemarketing lines. A bank or police officer will not ring from one.'] };
  let m = d.match(/^(?:\+91|0091|91|0)?([6-9]\d{9})$/);
  if (m && (d.startsWith('+') ? d.startsWith('+91') : true)) return { level: 'unknown', headline: 'Indian mobile number', reasons: ['An Indian mobile number says nothing about who is calling. Scam calls come from these too.', 'Police, banks and courier firms do not demand money, OTPs or a video call from a personal mobile number.'] };
  if (d.startsWith('+') || d.startsWith('00')) {
    const digits = d.replace(/^\+|^00/, '');
    const code = [3, 2, 1].map((n) => digits.slice(0, n)).find((c) => FOREIGN[c] || c === '91');
    if (code === '91') return { level: 'invalid', headline: 'Odd Indian number', reasons: ['After +91 an Indian mobile has 10 digits starting with 6, 7, 8 or 9. This one does not match, so it may be spoofed or mistyped.'] };
    return { level: 'suspicious', headline: code ? `Calling from ${FOREIGN[code]} (+${code})` : 'International number', reasons: ['An overseas number cold-calling or messaging you about a job, parcel, bank or police case is a classic scam sign.', 'Do not reply, call back or share anything. Foreign codes do not prove a scam, but nobody legitimate asks for money this way.'] };
  }
  if (/^\d{10,}$/.test(d)) return { level: 'invalid', headline: 'Not a valid Indian mobile', reasons: ['Indian mobiles are 10 digits starting with 6 to 9. A number that does not fit may be spoofed.'] };
  return { level: 'unknown', headline: 'Short or landline number', reasons: ['Short codes and landlines can be spoofed. Hang up and call the organisation on the number printed on your card or its official site.'] };
}
