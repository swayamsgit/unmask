import { test } from 'node:test';
import assert from 'node:assert/strict';
import { analyze, splitSentences, levelFor } from '../src/analyze.js';

const KYC = 'Dear customer, your SBI KYC will expire today. Your account will be blocked within 2 hours. Click http://sbi-kyc-update.top/login to update. Approve the collect request of Rs 4,999 from kycverify@ybl.';

test('flags a bank KYC scam as scam with the right family', () => {
  const r = analyze(KYC);
  assert.equal(r.level, 'scam');
  assert.ok(r.score >= 80);
  assert.equal(r.family.id, 'bank_kyc');
});

test('timeline keeps the order of the message and labels stages', () => {
  const r = analyze(KYC);
  const stages = r.timeline.map((t) => t.stage);
  assert.equal(stages[0], 'hook');
  assert.equal(stages[stages.length - 1], 'ask');
  const idx = r.timeline.map((t) => t.index);
  assert.deepEqual(idx, [...idx].sort((a, b) => a - b));
});

test('stage summary lists each stage seen exactly once', () => {
  const r = analyze(KYC);
  const names = r.stages.map((s) => s.stage);
  assert.equal(new Set(names).size, names.length);
  assert.ok(names.includes('hook') && names.includes('ask'));
});

test('extracts UPI id, link, amount and masks the phone', () => {
  const r = analyze(KYC + ' Call +91 98765 43210.');
  assert.deepEqual(r.entities.upiIds.map((u) => u.vpa), ['kycverify@ybl']);
  assert.ok(r.entities.urls.some((u) => u.host === 'sbi-kyc-update.top' && u.risk >= 60));
  assert.ok(r.entities.amounts.includes(4999));
  assert.equal(r.entities.phonesMasked[0], '+91 98•••••210');
});

test('a genuine OTP message with a warning is safe', () => {
  const r = analyze('Your OTP for login is 482913. Do not share this OTP with anyone. - HDFC Bank');
  assert.equal(r.level, 'safe');
});

test('a bank debit alert is safe', () => {
  const r = analyze('Rs 450.00 debited from A/c XX1234 at SWIGGY. If not you, call 1930.');
  assert.equal(r.level, 'safe');
});

test('delivery OTP handed over at the door is not an ask', () => {
  const r = analyze('Zomato: Your order is on the way. Share the OTP 5521 with the delivery partner only at delivery.');
  assert.equal(r.level, 'safe');
});

test('"pay me back" between friends is not a payment ask', () => {
  const r = analyze('Hey, can you pay me back the Rs 500 for lunch? Send on GPay whenever.');
  assert.equal(r.level, 'safe');
});

test('congratulations alone is not a prize scam', () => {
  assert.equal(analyze('Congratulations on your promotion! Drinks on me Friday.').level, 'safe');
});

test('digital arrest with secrecy and a safe account is critical', () => {
  const r = analyze('CBI officer here. A money laundering case is registered against you. Do not tell your family and stay on the video call. Transfer your savings to the RBI safe account for verification.');
  assert.equal(r.family.id, 'digital_arrest');
  assert.ok(r.score >= 80);
  assert.ok(r.stages.some((s) => s.stage === 'isolation'));
});

test('asking for OTP while posing as the bank is critical even in one line', () => {
  const r = analyze('I am calling from the bank. Please share the OTP to unblock your card immediately.');
  assert.equal(r.level, 'scam');
});

test('a remote-access app request is critical', () => {
  const r = analyze('To process your refund please install AnyDesk and read me the code.');
  assert.ok(r.score >= 45);
  assert.ok(r.redFlags.some((f) => f.id === 'ask_remote'));
});

test('an .apk link raises the score', () => {
  const r = analyze('Download axis-kyc.apk and login to avoid account block.');
  assert.equal(r.level, 'scam');
});

test('Hinglish urgency is recognised', () => {
  const r = analyze('Aapka account block ho jayega. Abhi OTP share karo. Jaldi karo, turant.');
  assert.ok(r.redFlags.some((f) => f.id === 'urgency'));
});

test('empty and junk input do not throw and score zero', () => {
  assert.equal(analyze('').score, 0);
  assert.equal(analyze('   \n\n  ').level, 'safe');
  assert.equal(analyze(undefined).score, 0);
  assert.doesNotThrow(() => analyze('x'.repeat(50000)));
});

test('input is capped so huge pastes cannot hang the engine', () => {
  assert.equal(analyze('a '.repeat(30000)).inputChars, 20000);
});

test('splitSentences splits lines and sentences', () => {
  assert.deepEqual(splitSentences('Hello there. How are you?\nFine'), ['Hello there.', 'How are you?', 'Fine']);
});

test('levelFor thresholds', () => {
  assert.equal(levelFor(10), 'safe');
  assert.equal(levelFor(30), 'suspicious');
  assert.equal(levelFor(60), 'scam');
});

test('red flags are sorted by weight and always carry an explanation', () => {
  const r = analyze(KYC);
  const w = r.redFlags.map((f) => f.weight);
  assert.deepEqual(w, [...w].sort((a, b) => b - a));
  assert.ok(r.redFlags.every((f) => f.explain.length > 10 && f.snippet.length > 0));
});
