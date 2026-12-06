// Official reporting channels. Every URL here was opened and checked on 6 Dec 2026.
export const HELPLINE = { label: '1930', tel: 'tel:1930', note: 'National cyber fraud helpline. Call within the first hour if money moved.' };

export const CHANNELS = {
  ncrp: { id: 'ncrp', name: 'File on cybercrime.gov.in', url: 'https://cybercrime.gov.in', why: 'The national cybercrime portal. Gives you an acknowledgement number the bank and police ask for.' },
  sanchar: { id: 'sanchar', name: 'Report the number or message (Sanchar Saathi)', url: 'https://sancharsaathi.gov.in/sfc/', why: 'Department of Telecommunications. Report the scam call, SMS or WhatsApp number so it can be blocked.' },
  npci: { id: 'npci', name: 'Raise a UPI complaint (NPCI)', url: 'https://www.npci.org.in/upi-complaint', why: 'NPCI complaint form for a wrong or fraud UPI payment. Keep the UTR ready.' },
  rbiCms: { id: 'rbiCms', name: 'Complain to the RBI Ombudsman', url: 'https://cms.rbi.org.in/', why: 'If your bank does not fix it, escalate here. Complain to the bank first and keep its reply.' },
  sachet: { id: 'sachet', name: 'Report an unauthorised lender or deposit scheme (RBI Sachet)', url: 'https://sachet.rbi.org.in', why: 'RBI portal to report illegal lenders, loan apps and deposit-taking schemes.' },
  sebi: { id: 'sebi', name: 'Complain about an investment adviser (SEBI SCORES)', url: 'https://scores.sebi.gov.in', why: 'For stock, trading-group or investment advice scams.' },
};

/** Which channels matter for this analysis, most important first. */
export function routesFor(a, form = {}) {
  const e = a.entities || { urls: [], upiIds: [], phones: [] };
  const fam = a.family ? a.family.id : '';
  const ids = ['ncrp'];
  if (e.phones.length || e.urls.length || a.level !== 'safe') ids.push('sanchar');
  if (form.paid || e.upiIds.length || ['bank_kyc', 'digital_arrest', 'courier_customs', 'job_task', 'lottery_prize', 'electricity_bill'].includes(fam)) ids.push('npci');
  if (fam === 'loan_app') ids.push('sachet');
  if (fam === 'investment') ids.push('sebi');
  if (form.paid) ids.push('rbiCms');
  return [...new Set(ids)].map((id) => CHANNELS[id]);
}

export const RECOVERY_STEPS = [
  { when: 'First hour', items: [
    { id: 'call', text: 'Call 1930 and give the amount, time and UTR. Banks can hold the money only while it is still moving.', link: { label: 'call 1930', href: 'tel:1930' }, urgent: true },
    { id: 'bank', text: 'Call your bank on the number printed on your card. Ask to block the card, UPI and net banking, and to mark the transaction as fraud.', urgent: true },
    { id: 'ncrp', text: 'File the complaint on cybercrime.gov.in and note the acknowledgement number.', link: { label: 'open cybercrime.gov.in', href: CHANNELS.ncrp.url } },
    { id: 'stop', text: 'Stop talking to the scammer. Do not pay any "refund fee" or "release fee". Take screenshots first.' },
  ] },
  { when: 'Today', items: [
    { id: 'pw', text: 'Change the passwords and PINs for your bank, UPI and email. Log out of other devices.' },
    { id: 'app', text: 'If you installed an app they asked for, uninstall it and turn off its permissions.' },
    { id: 'npci', text: 'Raise a UPI complaint with NPCI if the payment went through UPI.', link: { label: 'open NPCI form', href: CHANNELS.npci.url } },
    { id: 'sanchar', text: 'Report the scammer\'s number or message so it can be blocked.', link: { label: 'open Sanchar Saathi', href: CHANNELS.sanchar.url } },
  ] },
  { when: 'This week', items: [
    { id: 'letter', text: 'Send your bank the written complaint with the acknowledgement number. Keep a copy and the date.' },
    { id: 'escalate', text: 'If the bank does not resolve it, escalate to the RBI Ombudsman.', link: { label: 'open RBI complaint portal', href: CHANNELS.rbiCms.url } },
    { id: 'warn', text: 'Warn family and friends. The same scammer usually tries the same message on many people.' },
  ] },
];

export function whatsappShare(text) {
  return `https://wa.me/?text=${encodeURIComponent(String(text).slice(0, 1500))}`;
}

/** "What did you already do?" Each answer lists only the steps that matter for it, most urgent first. */
export const TRIAGE = [
  { id: 'paid', label: 'I sent money', steps: [
    'Call 1930 now with the amount, time and UTR. Speed decides whether the money can be held.',
    'Call your bank on the number printed on your card. Ask to freeze the transaction and block UPI and net banking.',
    'File on cybercrime.gov.in and keep the acknowledgement number.',
    'Stop replying. Do not pay any release or refund fee.',
  ], links: ['call', 'ncrp'] },
  { id: 'otp', label: 'I shared an OTP, PIN or CVV', steps: [
    'Call your bank on the number on your card. Block the card or UPI now, before money moves.',
    'Check your SMS and app for debits you did not make. Note times and amounts.',
    'Call 1930 if any money has already left.',
    'Change the PINs and passwords for your bank and email.',
  ], links: ['call'] },
  { id: 'app', label: 'I installed an app or shared my screen', steps: [
    'Turn on airplane mode, then uninstall the app they asked for.',
    'Open your bank app from the store and check balances and recent debits. Call the bank to block access if anything looks wrong.',
    'Change your banking, UPI and email passwords from a different, clean device.',
    'Report on cybercrime.gov.in and Sanchar Saathi.',
  ], links: ['ncrp', 'sanchar'] },
  { id: 'link', label: 'I clicked a link or typed card details', steps: [
    'If you entered card or bank details, call your bank now and block the card.',
    'Change any password you typed on that page, and anywhere you reuse it.',
    'Do not click again or enter an OTP. Close the page.',
    'Report the link on cybercrime.gov.in.',
  ], links: ['ncrp'] },
  { id: 'id', label: 'I shared Aadhaar, PAN or ID photos', steps: [
    'Lock your Aadhaar biometrics on the official UIDAI site or app.',
    'Watch for new SIMs, loans or accounts in your name, and tell your bank.',
    'Report on cybercrime.gov.in so there is a record if the ID is misused.',
  ], links: ['ncrp'] },
  { id: 'nothing', label: 'I only got the message', steps: [
    'Do not reply, click or call back. Block the sender.',
    'Report the number or message on Sanchar Saathi so it can be blocked.',
    'Warn the family: the same message usually goes to many people.',
  ], links: ['sanchar'] },
];
