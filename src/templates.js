// Turns an analysis plus what the victim tells us into the three documents they need
// in the first hour: a cybercrime.gov.in complaint, a 1930 call script, a bank letter.
// Missing facts become [bracketed] blanks. Nothing is invented.
import { STAGES } from './lexicon.js';

const blank = (v, label) => (v && String(v).trim() ? String(v).trim() : `[${label}]`);
const inr = (n) => `Rs ${Number(n).toLocaleString('en-IN')}`;

export function normalizeCase(form = {}) {
  return {
    name: (form.name || '').trim(),
    phone: (form.phone || '').replace(/\D/g, '').slice(-10),
    city: (form.city || '').trim(),
    paid: !!form.paid,
    amount: form.amount ? Number(String(form.amount).replace(/[^\d.]/g, '')) || 0 : 0,
    when: (form.when || '').trim(),
    bank: (form.bank || '').trim(),
    utr: (form.utr || '').trim(),
    sharedOtp: !!form.sharedOtp,
    sharedCard: !!form.sharedCard,
    installedApp: !!form.installedApp,
    channel: (form.channel || 'message').trim(),
  };
}

function suspectLines(analysis) {
  const e = analysis.entities;
  const lines = [];
  e.phones.forEach((p) => lines.push(`Phone number: +91 ${p}`));
  e.upiIds.forEach((u) => lines.push(`UPI ID: ${u.vpa}`));
  e.urls.forEach((u) => lines.push(`Website or link: ${u.url}`));
  e.emails.forEach((m) => lines.push(`Email: ${m}`));
  return lines;
}

export function describeTimeline(analysis) {
  if (!analysis.timeline.length) return 'The message used no clear pressure tactics.';
  return analysis.timeline
    .map((t, i) => `${i + 1}. [${STAGES[t.stage].label}] ${t.text}`)
    .join('\n');
}

export function buildComplaint(analysis, rawForm, originalText = '') {
  const c = normalizeCase(rawForm);
  const suspects = suspectLines(analysis);
  const family = analysis.family ? analysis.family.name : 'Online financial fraud';
  const lines = [];
  lines.push('COMPLAINT TEXT FOR cybercrime.gov.in (Report Other / Financial Fraud)');
  lines.push('');
  lines.push(`Category: ${c.paid ? 'Online Financial Fraud' : 'Attempted online financial fraud'}`);
  lines.push(`Type of fraud: ${family}`);
  lines.push(`Complainant: ${blank(c.name, 'your full name')}, mobile ${blank(c.phone, 'your mobile number')}, ${blank(c.city, 'city and state')}`);
  lines.push(`Date and time of incident: ${blank(c.when, 'date and time')}`);
  lines.push(`How I was contacted: ${c.channel}`);
  lines.push('');
  lines.push('WHAT HAPPENED (in order)');
  lines.push(describeTimeline(analysis));
  lines.push('');
  if (c.paid) {
    lines.push('MONEY LOST');
    lines.push(`Amount: ${c.amount ? inr(c.amount) : '[amount]'}`);
    lines.push(`Paid from bank: ${blank(c.bank, 'your bank and last 4 digits of account')}`);
    lines.push(`Transaction reference (UTR): ${blank(c.utr, 'UTR or transaction ID')}`);
    lines.push('');
  }
  const extra = [];
  if (c.sharedOtp) extra.push('I shared an OTP or PIN');
  if (c.sharedCard) extra.push('I shared card details');
  if (c.installedApp) extra.push('I installed an app at their request');
  if (extra.length) {
    lines.push('ADDITIONAL DETAILS');
    lines.push(`${extra.join('; ')}.`);
    lines.push('');
  }
  lines.push('SUSPECT DETAILS');
  lines.push(suspects.length ? suspects.join('\n') : '[add any numbers, IDs or links you have]');
  lines.push('');
  lines.push('EVIDENCE I HAVE');
  lines.push('Screenshots of the messages, call log, and the payment screen. I will upload them with this complaint.');
  if (originalText.trim()) {
    lines.push('');
    lines.push('ORIGINAL MESSAGE TEXT');
    lines.push(originalText.trim().slice(0, 2000));
  }
  lines.push('');
  lines.push('I request that the suspect accounts and numbers be blocked and the money be frozen where possible.');
  return lines.join('\n');
}

export function buildCallScript(analysis, rawForm) {
  const c = normalizeCase(rawForm);
  const suspects = suspectLines(analysis);
  const lines = [];
  lines.push('CALL 1930 (National Cyber Crime Helpline). Have this open while you speak.');
  lines.push('');
  lines.push('1. Say: "I want to report an online financial fraud. It happened on ' + blank(c.when, 'date and time') + '."');
  lines.push(`2. Your name and number: ${blank(c.name, 'your name')}, ${blank(c.phone, 'your mobile')}.`);
  if (c.paid) {
    lines.push(`3. Money: "${c.amount ? inr(c.amount) : '[amount]'} left my account from ${blank(c.bank, 'your bank')}. The transaction ID is ${blank(c.utr, 'UTR')}."`);
  } else {
    lines.push('3. Say: "I have not paid. I want to report the number and the payment ID so it is blocked."');
  }
  lines.push('4. Give them the suspect details:');
  (suspects.length ? suspects : ['[phone number or UPI ID you have]']).forEach((s) => lines.push(`   - ${s}`));
  lines.push('5. What they did, in one line: ' + (analysis.family ? analysis.family.how : 'They pressured me to pay or share a code.'));
  lines.push('6. Ask for the complaint number and write it here: [__________]');
  lines.push('7. Ask them to alert your bank to hold the payment. Then call your bank on the number printed on your card.');
  lines.push('8. File the same details at cybercrime.gov.in the same day.');
  return lines.join('\n');
}

export function buildBankLetter(analysis, rawForm) {
  const c = normalizeCase(rawForm);
  const suspects = suspectLines(analysis);
  const lines = [];
  lines.push('To,');
  lines.push('The Branch Manager / Nodal Officer');
  lines.push(`${blank(c.bank, 'Bank name and branch')}`);
  lines.push('');
  lines.push('Date: [date]');
  lines.push('');
  lines.push(`Subject: Report of unauthorised transaction${c.amount ? ` of ${inr(c.amount)}` : ''} and request to block and reverse`);
  lines.push('');
  lines.push('Dear Sir or Madam,');
  lines.push('');
  lines.push(`I, ${blank(c.name, 'your name')}, account holder of account number [account number] (mobile ${blank(c.phone, 'mobile')}), wish to report that I was a victim of online fraud on ${blank(c.when, 'date and time')}.`);
  lines.push('');
  lines.push(`Summary: ${analysis.family ? analysis.family.name + '. ' : ''}${analysis.family ? analysis.family.how : 'I was pressured into a payment.'}`);
  if (c.paid) {
    lines.push('');
    lines.push(`Transaction: ${c.amount ? inr(c.amount) : '[amount]'}, reference ${blank(c.utr, 'UTR')}, on ${blank(c.when, 'date and time')}.`);
  }
  if (suspects.length) {
    lines.push('');
    lines.push('Beneficiary and suspect details:');
    suspects.forEach((s) => lines.push(`- ${s}`));
  }
  lines.push('');
  lines.push('I request that you:');
  lines.push('1. Place an immediate hold or lien on the beneficiary account and block further debits from my account if needed.');
  lines.push('2. Reverse or recover the amount under the RBI framework for customer protection in unauthorised electronic transactions.');
  lines.push('3. Block my card or UPI handle if any credentials were shared, and issue new ones.');
  lines.push('4. Give me an acknowledgement and a reference number for this complaint.');
  lines.push('');
  lines.push('I have also reported this on the National Cyber Crime Helpline 1930. Complaint number: [number].');
  lines.push('');
  lines.push('Yours faithfully,');
  lines.push(blank(c.name, 'your name'));
  return lines.join('\n');
}

export function buildChecklist(analysis, rawForm) {
  const c = normalizeCase(rawForm);
  const items = [];
  if (c.paid) {
    items.push({ urgent: true, text: 'Call 1930 now. Money reported within the first hour is the most likely to be frozen.' });
    items.push({ urgent: true, text: 'Call your bank on the number on your card and ask them to hold the payment.' });
  } else {
    items.push({ urgent: false, text: 'Do not reply and do not pay. Block the sender after saving screenshots.' });
  }
  if (c.sharedOtp || c.sharedCard) items.push({ urgent: true, text: 'Block your card and UPI with your bank. Change your net banking password.' });
  if (c.installedApp) items.push({ urgent: true, text: 'Uninstall the app, turn on airplane mode, then call your bank from another phone.' });
  items.push({ urgent: false, text: 'Screenshot the chat, call log, payment screen and any links. Do not delete anything.' });
  items.push({ urgent: false, text: 'File the complaint at cybercrime.gov.in and keep the acknowledgement number.' });
  items.push({ urgent: false, text: 'Tell one person you trust. Scammers rely on you staying silent.' });
  if (analysis.family && analysis.family.id === 'digital_arrest') items.push({ urgent: false, text: 'No agency conducts arrests by video call. You can safely hang up.' });
  return items;
}

export function buildFamilyWarning(analysis, originalText = '') {
  const fam = analysis.family ? analysis.family.name : 'a scam';
  return [
    `Heads up: I just checked a message and it is ${fam.toLowerCase()}.`,
    analysis.family ? analysis.family.how : '',
    analysis.family ? analysis.family.real : '',
    'Please do not click links, share any OTP or PIN, or pay anything. If someone calls you about this, hang up and call 1930.',
  ].filter(Boolean).join('\n');
}
