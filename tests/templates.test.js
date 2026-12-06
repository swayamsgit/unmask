import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze } from '../src/analyze.js';
import { buildComplaint, buildCallScript, buildBankLetter, buildChecklist, buildFamilyWarning, normalizeCase } from '../src/templates.js';

const TEXT = 'Dear customer, your SBI KYC will expire today. Click http://sbi-kyc-update.top/login. Approve the collect request of Rs 4,999 from kycverify@ybl. Call +91 98765 43210.';
const a = analyze(TEXT);
const form = { name: 'Asha Rao', phone: '+91 91234 56780', city: 'Pune', paid: true, amount: '4,999', when: '6 Dec 2026, 2:10 PM', bank: 'SBI XX1234', utr: '4412345678', sharedOtp: true };

test('complaint carries timeline, suspects, amount and UTR', () => {
  const c = buildComplaint(a, form, TEXT);
  assert.match(c, /Bank KYC/);
  assert.match(c, /kycverify@ybl/);
  assert.match(c, /sbi-kyc-update\.top/);
  assert.match(c, /Rs 4,999/);
  assert.match(c, /4412345678/);
  assert.match(c, /I shared an OTP or PIN/);
  assert.match(c, /\[Hook\]/);
});

test('missing facts become bracketed blanks, never invented', () => {
  const c = buildComplaint(a, { paid: true }, '');
  assert.match(c, /\[your full name\]/);
  assert.match(c, /\[UTR or transaction ID\]/);
  assert.doesNotMatch(c, /undefined|null|NaN/);
});

test('call script differs when nothing was paid', () => {
  assert.match(buildCallScript(a, { ...form, paid: false }), /I have not paid/);
  assert.match(buildCallScript(a, form), /Rs 4,999/);
});

test('bank letter is addressed and lists numbered requests', () => {
  const l = buildBankLetter(a, form);
  assert.match(l, /Branch Manager/);
  assert.match(l, /1\. Place an immediate hold/);
  assert.match(l, /Asha Rao/);
});

test('checklist puts 1930 first when money is lost, and adds app steps', () => {
  const items = buildChecklist(a, { ...form, installedApp: true });
  assert.match(items[0].text, /1930/);
  assert.ok(items[0].urgent);
  assert.ok(items.some((i) => /Uninstall/.test(i.text)));
  assert.match(buildChecklist(a, { paid: false })[0].text, /Do not reply/);
});

test('normalizeCase cleans phone and amount', () => {
  const n = normalizeCase({ phone: '+91 98765-43210', amount: 'Rs 4,999.00' });
  assert.equal(n.phone, '9876543210');
  assert.equal(n.amount, 4999);
});

test('family warning mentions the scam type and 1930', () => {
  const w = buildFamilyWarning(a);
  assert.match(w, /bank kyc/i);
  assert.match(w, /1930/);
});
