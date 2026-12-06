import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseUpi, decodeUpi } from '../src/upi.js';

test('parses a upi pay link, including spaces in the name', () => {
  const p = parseUpi('upi://pay?pa=ramesh@okaxis&pn=Ramesh Kumar&am=1,250.50&tn=lunch&cu=INR');
  assert.equal(p.vpa, 'ramesh@okaxis');
  assert.equal(p.name, 'Ramesh Kumar');
  assert.equal(p.amount, 1250.5);
  assert.equal(p.note, 'lunch');
});

test('parses a bare UPI id and rejects junk', () => {
  assert.equal(parseUpi('send to ramesh@okaxis please').kind, 'vpa');
  assert.equal(parseUpi('hello world').ok, false);
  assert.equal(parseUpi('').ok, false);
});

test('a normal shop payment is routine', () => {
  const r = decodeUpi('upi://pay?pa=sharma.sweets@okhdfcbank&pn=Sharma Sweets&am=620');
  assert.equal(r.verdict, 'routine');
  assert.match(r.plain, /OUT of your account/);
});

test('"approve to receive" context is critical', () => {
  const r = decodeUpi('upi://pay?pa=buyer77@ybl&pn=Buyer&am=1', 'To receive the money scan this and enter your PIN');
  assert.equal(r.verdict, 'stop');
  assert.ok(r.flags.some((f) => f.id === 'receive_myth'));
});

test('mandate is a stop-level auto-debit warning', () => {
  const r = decodeUpi('upi://mandate?pa=winner.lucky@paytm&pn=Prize Dept&am=9999&recur=monthly');
  assert.ok(r.flags.some((f) => f.id === 'mandate'));
  assert.equal(r.verdict, 'stop');
});

test('name that claims an institution but an unrelated id is flagged', () => {
  const r = decodeUpi('upi://pay?pa=ramesh4421@ybl&pn=State Bank Refund&am=3000');
  assert.ok(r.flags.some((f) => f.id === 'name_mismatch'));
});

test('large amount to a normal id asks for care', () => {
  assert.equal(decodeUpi('upi://pay?pa=ramesh@okaxis&pn=Ramesh Kumar&am=75000').verdict, 'careful');
});

test('non-INR currency is flagged', () => {
  assert.ok(decodeUpi('upi://pay?pa=a.b@okaxis&pn=A&am=5&cu=USD').flags.some((f) => f.id === 'currency'));
});

test('pressure in the note raises a flag', () => {
  assert.ok(decodeUpi('upi://pay?pa=a.b@okaxis&pn=A&am=5&tn=urgent kyc fee').flags.some((f) => f.id === 'note_pressure'));
});

test('flags are sorted most severe first and every flag has a plain reason', () => {
  const r = decodeUpi('upi://pay?pa=refund.sbi@ybl&pn=SBI&am=60000&tn=fine', 'Approve the request to receive your refund');
  const order = { critical: 4, high: 3, medium: 2, low: 1, info: 0 };
  const sev = r.flags.map((f) => order[f.severity]);
  assert.deepEqual(sev, [...sev].sort((a, b) => b - a));
  assert.ok(r.flags.every((f) => f.title && f.detail));
});
