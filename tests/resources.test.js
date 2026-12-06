import test from 'node:test';
import assert from 'node:assert/strict';
import { CHANNELS, routesFor, RECOVERY_STEPS, TRIAGE, whatsappShare } from '../src/resources.js';
import { analyze } from '../src/analyze.js';

const ALLOWED = ['cybercrime.gov.in', 'sancharsaathi.gov.in', 'www.npci.org.in', 'cms.rbi.org.in', 'sachet.rbi.org.in', 'scores.sebi.gov.in'];

test('every reporting link is https on an allowed government or regulator host', () => {
  const urls = [...Object.values(CHANNELS).map((c) => c.url), ...RECOVERY_STEPS.flatMap((g) => g.items).filter((i) => i.link).map((i) => i.link.href).filter((u) => !u.startsWith('tel:'))];
  for (const u of urls) {
    const url = new URL(u);
    assert.equal(url.protocol, 'https:');
    assert.ok(ALLOWED.includes(url.hostname), u);
  }
});

test('recovery step ids are unique', () => {
  const ids = RECOVERY_STEPS.flatMap((g) => g.items.map((i) => i.id));
  assert.equal(new Set(ids).size, ids.length);
});

test('KYC scam with UPI id routes to cybercrime, Sanchar Saathi and NPCI', () => {
  const a = analyze('Dear customer, your SBI KYC will expire today. Click http://sbi-kyc-update.top/login to update. Approve the collect request of Rs 4,999 from kycverify@ybl. Call +91 98765 43210 immediately.');
  const ids = routesFor(a).map((r) => r.id);
  assert.deepEqual(ids.slice(0, 3), ['ncrp', 'sanchar', 'npci']);
});

test('paid victims also get the RBI ombudsman route', () => {
  const a = analyze('Your account will be blocked today. Click http://x-kyc.top now.');
  assert.ok(routesFor(a, { paid: true }).some((r) => r.id === 'rbiCms'));
});

test('whatsapp share link is encoded and capped', () => {
  const u = whatsappShare('a b&c'.repeat(1000));
  assert.ok(u.startsWith('https://wa.me/?text='));
  assert.ok(decodeURIComponent(u.slice(20)).length <= 1500);
});

test('triage answers only point at known channels', () => {
  assert.ok(TRIAGE.length >= 5);
  for (const t of TRIAGE) { assert.ok(t.steps.length >= 3); for (const k of t.links) assert.ok(k === 'call' || CHANNELS[k], k); }
});
