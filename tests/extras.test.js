import test from 'node:test';
import assert from 'node:assert/strict';
import { whyScore, safeReply, redact, lookalike, similarGroups, callVerdict, evidenceSummary, pickQuiz, tipOfDay, TIPS, exportData, importData, wipeData, trends } from '../src/extras.js';
import { analyze } from '../src/analyze.js';

const KYC = 'Dear customer, your SBI KYC will expire today. Click http://sbi-kyc-update.top/login or your account will be blocked. Call +91 98765 43210 now.';

test('why score lists contributions and a total', () => {
  const w = whyScore(analyze(KYC));
  assert.ok(w.rows.length >= 2 && w.total > 20);
});
test('safe reply always has never-do rules and a family line for known scams', () => {
  const r = safeReply(analyze(KYC));
  assert.ok(r.never.length >= 4 && r.say.length >= 2);
});
test('redact hides links, phones, UPI ids and long numbers', () => {
  const t = 'Pay to kycverify@ybl at http://x.top/a call 98765 43210 ref 123456789';
  const out = redact(t, analyze(t));
  assert.ok(!/ybl|x\.top|98765|123456789/.test(out), out);
});
test('lookalike catches typos and spares real domains', () => {
  assert.equal(lookalike('sbl-kyc.top').brand, 'sbi');
  assert.equal(lookalike('paytrn.com').brand, 'paytm');
  assert.equal(lookalike('hdfcbamk.com').brand, 'hdfcbank');
  assert.equal(lookalike('sbi.co.in'), null);
  assert.equal(lookalike('www.hdfcbank.com'), null);
  assert.equal(lookalike('example.com'), null);
});
test('similar messages group together', () => {
  const g = similarGroups(['Your SBI account will be blocked today click link to update KYC now', 'Your SBI account will be blocked tonight click link to update KYC immediately', 'Lunch at noon tomorrow with the team']);
  assert.deepEqual(g, [[0, 1]]);
});
test('call verdict: hard signals mean hang up', () => {
  assert.equal(callVerdict(['otp']).level, 'scam');
  assert.equal(callVerdict(['rush']).level, 'suspicious');
  assert.equal(callVerdict([]).level, 'unknown');
});
test('evidence summary includes the entities and message', () => {
  const s = evidenceSummary(analyze(KYC), KYC, new Date('2026-12-06T10:00:00Z'));
  assert.match(s, /sbi-kyc-update\.top/); assert.match(s, /98765/); assert.match(s, /2026-12-06/);
});
test('quiz has 8 items with both kinds', () => {
  const q = pickQuiz();
  assert.equal(q.length, 8); assert.ok(q.some((x) => x.scam) && q.some((x) => !x.scam));
});
test('tip of day is stable per date', () => {
  assert.equal(tipOfDay(new Date(2026, 11, 6)), tipOfDay(new Date(2026, 11, 6)));
  assert.ok(TIPS.includes(tipOfDay()));
});
test('export, import, wipe round trip only touches unmask keys', () => {
  const mem = new Map([['unmask.a', '1'], ['other', '2']]);
  globalThis.localStorage = { get length() { return mem.size; }, key: (i) => [...mem.keys()][i], getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const dump = exportData();
  assert.ok(dump.includes('unmask.a') && !dump.includes('other'));
  assert.equal(wipeData(), 1); assert.ok(mem.has('other') && !mem.has('unmask.a'));
  assert.deepEqual(importData(dump), { ok: true, count: 1 });
  assert.equal(importData('{"app":"x"}').ok, false);
  assert.equal(importData('nope').ok, false);
  delete globalThis.localStorage;
});
test('trends summarise history', () => {
  const t = trends([{ level: 'scam', score: 90, family: 'A' }, { level: 'scam', score: 70, family: 'A' }, { level: 'safe', score: 10, family: '' }]);
  assert.equal(t.total, 3); assert.equal(t.avg, 57); assert.deepEqual(t.top, [['A', 2]]);
});
