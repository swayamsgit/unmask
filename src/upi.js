// UPI Trap Decoder: reads a upi:// link, QR text or bare UPI ID and says plainly
// what approving it will do. Pure functions, no network.
import { KNOWN_UPI_HANDLES, checkUpiId } from './extract.js';
import { analyze } from './analyze.js';

const SEVERITY = { critical: 60, high: 35, medium: 18, low: 8, info: 0 };
const ROLE_WORDS = /(sbi|state bank|hdfc|icici|axis|rbi|police|customs|income tax|tax dept|government|govt|kyc|refund|support|customer|helpdesk|electricity|bijli|amazon|flipkart|fedex|dhl|courier|insurance|lic|loan|bank)/i;
const PRESSURE_NOTE = /(urgent|immediately|fine|penalty|refund|prize|lottery|claim|kyc|verify|advance|fee|tax|release|unlock|security deposit)/i;
const RECEIVE_CONTEXT = /(to receive|receive (the )?(money|payment)|get (the )?(money|payment)|refund|cashback|prize|lottery|reward|claim|advance|token|buyer|i will pay|i'?ll pay|send you (the )?(money|payment)|collect request|accept the request|approve the request|scan (this|the) qr to (get|receive))/i;

export function parseUpi(input) {
  const raw = String(input || '').trim();
  if (!raw) return { ok: false, error: 'Paste a upi:// link, the text from a QR code, or a UPI ID.' };
  const linkMatch = raw.match(/upi:\/\/[^\n]+/i);
  if (linkMatch) {
    let url;
    try { url = new URL(linkMatch[0].trim().replace(/ /g, '%20')); } catch { return { ok: false, error: 'That upi:// link is not readable.' }; }
    const kind = url.hostname.toLowerCase(); // pay | collect | mandate
    const p = (k) => {
      const v = url.searchParams.get(k);
      return v == null ? '' : v.trim();
    };
    const amount = p('am') ? Number(p('am').replace(/,/g, '')) : null;
    return {
      ok: true,
      source: 'link',
      kind: ['pay', 'collect', 'mandate'].includes(kind) ? kind : 'other',
      vpa: p('pa').toLowerCase(),
      name: p('pn'),
      amount: Number.isFinite(amount) ? amount : null,
      note: p('tn'),
      currency: (p('cu') || 'INR').toUpperCase(),
      mcc: p('mc'),
      ref: p('tr') || p('tid'),
      mode: p('mode'),
      recurrence: p('recur') || p('rev'),
    };
  }
  const vpa = raw.match(/\b([a-z0-9][a-z0-9._-]{1,48})@([a-z][a-z0-9]{1,19})\b/i);
  if (vpa) {
    return { ok: true, source: 'vpa', kind: 'vpa', vpa: vpa[0].toLowerCase(), name: '', amount: null, note: '', currency: 'INR', mcc: '', ref: '', mode: '', recurrence: '' };
  }
  return { ok: false, error: 'No UPI link or UPI ID found. A UPI link starts with upi://pay?pa=...' };
}

const inr = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

export function decodeUpi(input, context = '') {
  const parsed = parseUpi(input);
  if (!parsed.ok) return parsed;
  const flags = [];
  const add = (id, severity, title, detail) => flags.push({ id, severity, title, detail });

  const ctx = String(context || '');
  const ctxAnalysis = ctx.trim() ? analyze(ctx) : null;

  // Direction
  if (parsed.kind === 'mandate') {
    add('mandate', 'high', 'This sets up a repeating auto-debit',
      'A mandate lets the other side pull money from your account again and again. Almost nobody needs to approve one to be paid.');
  }
  if (parsed.kind === 'collect') {
    add('collect', 'high', 'This is a request to take money from you',
      'A collect request asks YOU to pay. Nothing is received by approving it.');
  }
  if (RECEIVE_CONTEXT.test(ctx)) {
    add('receive_myth', 'critical', 'You were told this is how you receive money',
      'Receiving money never needs a PIN, a scan or an approval. Anything that asks for your UPI PIN takes money out.');
  }
  if (ctxAnalysis && ctxAnalysis.score >= 60) {
    add('context_scam', 'critical', 'The message that came with it reads like a known scam',
      `The context matches: ${ctxAnalysis.family ? ctxAnalysis.family.name : 'several pressure tactics'}.`);
  } else if (ctxAnalysis && ctxAnalysis.score >= 30) {
    add('context_sus', 'medium', 'The message that came with it uses pressure tactics',
      ctxAnalysis.redFlags.slice(0, 2).map((f) => f.label).join('; ') + '.');
  }

  // Payee
  if (parsed.vpa) {
    if (!/^[a-z0-9._-]{2,}@[a-z][a-z0-9]{1,19}$/.test(parsed.vpa)) {
      add('vpa_format', 'medium', 'The UPI ID is not in a valid format', 'Real UPI IDs look like name@bank.');
    } else {
      const c = checkUpiId(parsed.vpa);
      const handle = parsed.vpa.split('@')[1];
      if (!KNOWN_UPI_HANDLES.has(handle)) add('handle_unknown', 'medium', `"@${handle}" is not a common UPI handle`, 'It may still be real, but ask for a different way to pay and check the name that shows before you confirm.');
      const local = parsed.vpa.split('@')[0];
      const sus = local.match(/(kyc|refund|support|helpdesk|care|lottery|prize|cashback|reward|verify|customer|gov|police|customs|tax|loan|offer|claim|cbi|rbi|winner|lucky|official)/i);
      if (sus) add('vpa_keyword', 'high', `The ID contains "${sus[1]}"`, 'Real organisations collect through a registered business account, not an ID named after a reason to pay.');
      if (c.reasons.some((r) => r.startsWith('Long run'))) add('vpa_digits', 'low', 'Long random digits in the ID', 'Normal for phone-number IDs. Odd for a business.');
    }
  } else {
    add('vpa_missing', 'medium', 'No UPI ID in the link', 'A payment link without a payee is not a normal merchant request.');
  }

  if (parsed.name) {
    if (ROLE_WORDS.test(parsed.name) && !ROLE_WORDS.test(parsed.vpa.split('@')[0] || '')) {
      add('name_mismatch', 'high', `The name says "${parsed.name}" but the ID does not match`,
        'The name in a link is typed by whoever made it. Only the name your own UPI app shows after the lookup counts.');
    } else {
      add('name_unverified', 'info', 'Name in the link is not proof', 'Confirm the name your UPI app shows before you enter your PIN.');
    }
  } else if (parsed.source === 'link') {
    add('name_missing', 'low', 'No payee name in the link', 'Legitimate merchant links nearly always carry a business name.');
  }

  // Amount and note
  if (parsed.amount != null) {
    if (parsed.amount >= 50000) add('amount_very_high', 'high', `Large amount: ${inr(parsed.amount)}`, 'Pause. Confirm the amount with the person or business by a separate call you place yourself.');
    else if (parsed.amount >= 10000) add('amount_high', 'medium', `High amount: ${inr(parsed.amount)}`, 'Confirm the amount before you pay.');
    if (parsed.amount >= 1000 && parsed.amount % 1000 === 0 && ctxAnalysis && ctxAnalysis.score >= 30) {
      add('round_amount', 'low', 'A round amount under pressure', 'Fees in scams are usually round numbers.');
    }
  }
  if (parsed.note && PRESSURE_NOTE.test(parsed.note)) {
    add('note_pressure', 'medium', `The note says "${parsed.note}"`, 'Notes like this are written to make the payment feel official.');
  }
  if (parsed.currency && parsed.currency !== 'INR') {
    add('currency', 'medium', `Currency is ${parsed.currency}, not INR`, 'Domestic UPI is in rupees.');
  }
  if (parsed.kind === 'other') add('kind_other', 'low', 'Unusual UPI link type', 'Only pay links from sources you trust.');

  // Score
  let score = 0;
  for (const f of flags) score += SEVERITY[f.severity] || 0;
  score = Math.min(100, score);
  if (flags.some((f) => f.severity === 'critical')) score = Math.max(score, 80);
  const verdict = score >= 60 ? 'stop' : score >= 25 ? 'careful' : 'routine';

  // Plain English
  const who = parsed.name ? `${parsed.name} (${parsed.vpa || 'no ID'})` : (parsed.vpa || 'an unknown payee');
  let plain;
  if (parsed.kind === 'mandate') plain = `Approving this lets ${who} take money from your account on a repeating schedule${parsed.amount != null ? `, ${inr(parsed.amount)} each time` : ''}.`;
  else if (parsed.kind === 'vpa') plain = `Paying this ID sends money from you to ${who}.`;
  else plain = `Entering your PIN will send ${parsed.amount != null ? inr(parsed.amount) : 'money'} OUT of your account to ${who}. You will not receive anything.`;

  const actions = {
    stop: ['Do not enter your UPI PIN.', 'Close the link or QR. Do not scan again.', 'If you already paid: call 1930 now and tell your bank the UTR.', 'Report the ID to your bank and at cybercrime.gov.in.'],
    careful: ['Check the payee name your UPI app shows against who you expect.', 'Confirm the amount by a call you place yourself.', 'If anything feels rushed, stop and verify first.'],
    routine: ['Check that the payee name in your UPI app is the one you expect, then pay as normal.'],
  }[verdict];

  return {
    ok: true,
    parsed,
    flags: flags.sort((a, b) => SEVERITY[b.severity] - SEVERITY[a.severity]),
    score,
    verdict,
    verdictLabel: { stop: 'Do not pay', careful: 'Be careful', routine: 'Looks routine' }[verdict],
    plain,
    actions,
    contextAnalysis: ctxAnalysis,
  };
}
