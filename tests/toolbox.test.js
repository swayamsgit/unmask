import test from 'node:test';
import assert from 'node:assert/strict';
import { splitMessages, bulkScan, summarize, linkVerdict, phoneVerdict, MAX_BULK } from '../src/toolbox.js';
import * as hist from '../src/history.js';

test('splits on blank lines and --- separators, drops empties', () => {
  assert.deepEqual(splitMessages('one\n\n\ntwo\n---\nthree\n\n'), ['one', 'two', 'three']);
  assert.deepEqual(splitMessages('   \n\n  '), []);
});

test('bulk scan caps at MAX_BULK and classifies', () => {
  const many = Array.from({ length: 40 }, (_, i) => `message ${i}`).join('\n\n');
  assert.equal(bulkScan(many).length, MAX_BULK);
  const rows = bulkScan('Your SBI KYC expires today. Click http://sbi-kyc-update.top/login now or the account will be blocked.\n\nYour OTP is 482913. Do not share it with anyone. -HDFC Bank');
  assert.equal(rows[0].level, 'scam');
  assert.equal(rows[1].level, 'safe');
  assert.deepEqual(summarize(rows), { scam: 1, suspicious: 0, safe: 1 });
});

test('link verdicts', () => {
  assert.equal(linkVerdict('https://www.sbi.co.in/').level, 'safe');
  assert.equal(linkVerdict('http://sbi-kyc-update.top/login').level, 'scam');
  assert.equal(linkVerdict('http://192.168.4.4/pay').level, 'scam');
  assert.equal(linkVerdict(''), null);
});

test('history is off by default, stores only a short preview, and clears', () => {
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const a = { score: 90, level: 'scam', family: { name: 'Bank KYC' } };
  hist.addHistory('x'.repeat(500), a);
  assert.equal(hist.loadHistory().length, 0);
  hist.setHistoryEnabled(true);
  hist.addHistory('x'.repeat(500), a);
  const [item] = hist.loadHistory();
  assert.equal(item.preview.length, 40);
  hist.setHistoryEnabled(false);
  assert.equal(hist.loadHistory().length, 0);
  delete globalThis.localStorage;
});

test('phone checker is honest and never says safe', () => {
  assert.equal(phoneVerdict(''), null);
  assert.equal(phoneVerdict('+92 300 1234567').level, 'suspicious');
  assert.match(phoneVerdict('+923001234567').headline, /Pakistan/);
  assert.equal(phoneVerdict('1409876543').level, 'suspicious');
  assert.equal(phoneVerdict('98765 43210').level, 'unknown');
  assert.equal(phoneVerdict('+91 98765 43210').level, 'unknown');
  assert.equal(phoneVerdict('+91 12345').level, 'invalid');
  assert.equal(phoneVerdict('AX-SBIBNK').headline, 'SMS sender ID');
  assert.equal(phoneVerdict('hello').level, 'invalid');
  for (const n of ['+91 98765 43210', 'AX-SBIBNK', '+44 7700 900123']) assert.notEqual(phoneVerdict(n).level, 'safe');
});
