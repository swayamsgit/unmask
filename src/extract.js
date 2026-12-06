// Pulls checkable evidence out of a message or transcript: phone numbers, UPI IDs,
// links, amounts, emails. Everything runs locally and is deterministic.
import { OFFICIAL_DOMAINS, SUSPICIOUS_TLDS, URL_SHORTENERS, BRAND_WORDS } from './lexicon.js';

export const KNOWN_UPI_HANDLES = new Set([
  'ybl', 'ibl', 'axl', 'okaxis', 'oksbi', 'okhdfcbank', 'okicici', 'paytm', 'apl', 'upi', 'sbi', 'hdfcbank', 'icici',
  'axisbank', 'pnb', 'boi', 'cnrb', 'unionbank', 'unionbankofindia', 'pthdfc', 'ptsbi', 'ptyes', 'ptaxis', 'fbl', 'kotak',
  'yesbank', 'idfcbank', 'indus', 'federal', 'rbl', 'aubank', 'jupiter', 'slice', 'freecharge', 'waaxis', 'wahdfcbank',
  'waicici', 'wasbi', 'jio', 'airtel', 'postbank', 'ikwik', 'abfspay', 'naviaxis', 'nsdl', 'tapicici', 'fam', 'yapl',
  'mairtel', 'okbizaxis', 'idbi', 'iob', 'cbin', 'allbank', 'barodampay', 'dbs', 'hsbc', 'sc', 'citi', 'kmbl', 'ezetap',
  'dlb', 'cosb', 'psb', 'uco', 'sib', 'karb', 'kvb', 'tmb', 'ubi', 'vijb', 'rajgovhsg', 'equitas', 'ujjivan', 'utbi',
  'axisb', 'sbipay', 'hdfcbankjd', 'ibkl', 'icici', 'okbizicici', 'yespay', 'bandhan', 'mahb', 'pingpay', 'goaxb',
]);

const PHONE_RE = /(?<![\d])(?:\+?91[\s-]?)?([6-9]\d{4}[\s-]?\d{5})(?![\d])/g;
const UPI_RE = /\b([a-z0-9][a-z0-9._-]{1,48})@([a-z][a-z0-9]{1,19})\b(?!\.[a-z])/gi;
const EMAIL_RE = /\b[a-z0-9._%+-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)*\.[a-z]{2,}\b/gi;
const URL_RE = /\b(?:https?:\/\/|www\.)[^\s<>"')]+|\b[a-z0-9-]+(?:\.[a-z0-9-]+)*\.(?:[a-z]{2,})(?:\/[^\s<>"')]*)?/gi;
const AMOUNT_RE = /(?:₹|rs\.?|inr|rupees?)\s?([\d,]+(?:\.\d{1,2})?)|\b([\d,]+(?:\.\d{1,2})?)\s?(?:rs\.?|rupees|inr|\/-)/gi;

function uniq(arr) { return [...new Set(arr)]; }

export function maskPhone(p) {
  const d = p.replace(/\D/g, '').slice(-10);
  return `+91 ${d.slice(0, 2)}•••••${d.slice(-3)}`;
}

export function extractPhones(text) {
  const out = [];
  for (const m of text.matchAll(PHONE_RE)) out.push(m[1].replace(/\D/g, ''));
  return uniq(out);
}

export function extractEmails(text) {
  return uniq([...text.matchAll(EMAIL_RE)].map((m) => m[0].toLowerCase()));
}

export function extractUpiIds(text) {
  const emails = new Set(extractEmails(text));
  const out = [];
  for (const m of text.matchAll(UPI_RE)) {
    const full = `${m[1]}@${m[2]}`.toLowerCase();
    if (emails.has(full)) continue;
    // Skip when the handle is clearly an email provider.
    if (['gmail', 'yahoo', 'outlook', 'hotmail', 'proton', 'icloud'].includes(m[2].toLowerCase())) continue;
    out.push(full);
  }
  return uniq(out);
}

export function extractAmounts(text) {
  const out = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const raw = (m[1] || m[2] || '').replace(/,/g, '');
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) out.push(n);
  }
  return uniq(out);
}

export function hostOf(url) {
  try {
    const u = new URL(/^https?:\/\//i.test(url) ? url : `http://${url.replace(/^www\./i, 'www.')}`);
    return { host: u.hostname.toLowerCase(), hasUserinfo: !!u.username, url: u.href };
  } catch {
    return null;
  }
}

function isOfficial(host) {
  return OFFICIAL_DOMAINS.some((d) => host === d || host.endsWith(`.${d}`));
}

// Judges a single link. Returns { host, risk (0-100), reasons[] }.
export function checkUrl(raw) {
  const info = hostOf(raw);
  if (!info) return null;
  const { host, hasUserinfo } = info;
  const reasons = [];
  let risk = 0;
  if (isOfficial(host) && !hasUserinfo) return { host, risk: 0, reasons: ['Matches a known official domain.'], official: true };
  const labels = host.split('.');
  const tld = labels[labels.length - 1];
  if (URL_SHORTENERS.includes(host)) { risk += 35; reasons.push('Link shortener hides the real destination.'); }
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) { risk += 50; reasons.push('Raw IP address instead of a company name.'); }
  if (host.includes('xn--')) { risk += 40; reasons.push('Look-alike (punycode) characters in the domain.'); }
  if (hasUserinfo) { risk += 40; reasons.push('Address contains "@" to disguise the real site.'); }
  if (SUSPICIOUS_TLDS.includes(tld)) { risk += 25; reasons.push(`".${tld}" is a cheap ending often used in scams.`); }
  const brand = BRAND_WORDS.find((w) => host.includes(w));
  if (brand) { risk += 35; reasons.push(`Uses "${brand}" in the name but is not that organisation's official domain.`); }
  if ((host.match(/-/g) || []).length >= 2) { risk += 12; reasons.push('Many hyphens in the domain name.'); }
  if (labels.length >= 4) { risk += 10; reasons.push('Long chain of sub-domains.'); }
  if (risk === 0) reasons.push('Not on the official list. Could be fine, but verify before you trust it.');
  return { host, risk: Math.min(100, risk), reasons, official: false };
}

export function extractUrls(text) {
  const emailHosts = new Set(extractEmails(text).map((e) => e.split('@')[1]));
  const upiTokens = new Set(extractUpiIds(text));
  const found = [];
  for (const m of text.matchAll(URL_RE)) {
    let u = m[0].replace(/[.,;:!?]+$/, '');
    if (upiTokens.has(u.toLowerCase())) continue;
    if (/^\d+(\.\d+)*$/.test(u)) continue; // plain numbers like 1.5
    const hasScheme = /^(https?:\/\/|www\.)/i.test(u);
    const host = hostOf(u)?.host;
    if (!host) continue;
    if (emailHosts.has(host) && !hasScheme) continue;
    const tld = host.split('.').pop();
    if (!hasScheme) {
      // bare domain: only keep if it looks like a real host (letters tld, no filename ext)
      if (/\.(png|jpg|jpeg|gif|pdf|txt|doc|docx|mp4|mp3)$/i.test(host)) continue;
      if (!/^[a-z]{2,}$/.test(tld)) continue;
    }
    found.push(u);
  }
  // .apk file references
  for (const m of text.matchAll(/\b[\w-]+\.apk\b/gi)) found.push(m[0]);
  return uniq(found);
}

// Judges a UPI ID in a message. Returns flags without needing a full payment link.
export function checkUpiId(vpa) {
  const [local, handle] = vpa.split('@');
  const reasons = [];
  let risk = 0;
  if (!KNOWN_UPI_HANDLES.has(handle)) { risk += 20; reasons.push(`"@${handle}" is not a common UPI handle.`); }
  const sus = local.match(/(kyc|refund|support|helpdesk|care|lottery|prize|cashback|reward|verify|customer|gov|police|customs|tax|loan|offer|claim|cbi|rbi|winner|lucky|official)/i);
  if (sus) { risk += 40; reasons.push(`The name contains "${sus[1]}", which scam IDs often use.`); }
  const digits = (local.match(/\d/g) || []).length;
  if (digits >= 8 && !/^\d{10}$/.test(local)) { risk += 12; reasons.push('Long run of random digits in the name.'); }
  return { vpa, risk: Math.min(100, risk), reasons };
}

export function extractEntities(text) {
  const phones = extractPhones(text);
  const upiIds = extractUpiIds(text);
  const urls = extractUrls(text);
  const emails = extractEmails(text);
  const amounts = extractAmounts(text);
  return {
    phones,
    phonesMasked: phones.map(maskPhone),
    upiIds: upiIds.map(checkUpiId),
    urls: urls.map((u) => ({ url: u, ...(checkUrl(u) || { host: u, risk: 0, reasons: [] }) })),
    emails,
    amounts,
  };
}
