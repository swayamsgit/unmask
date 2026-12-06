import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runBenchmark, evaluateSet } from '../src/benchmark.js';
import { DEV, HOLDOUT, UPI_CASES } from '../src/benchmark-data.js';

const r = runBenchmark();

test('dataset sizes and balance', () => {
  assert.ok(DEV.length >= 60 && HOLDOUT.length >= 30 && UPI_CASES.length >= 12);
  for (const set of [DEV, HOLDOUT]) {
    const scams = set.filter((x) => x.label === 'scam').length;
    assert.ok(scams > set.length * 0.3 && scams < set.length * 0.7);
  }
});

test('no message appears in both dev and holdout', () => {
  const dev = new Set(DEV.map((x) => x.text));
  assert.ok(HOLDOUT.every((x) => !dev.has(x.text)));
});

test('holdout (untuned) keeps recall at 95%+ and precision at 90%+', () => {
  assert.ok(r.holdout.recall >= 0.95, `recall ${r.holdout.recall}`);
  assert.ok(r.holdout.precision >= 0.9, `precision ${r.holdout.precision}`);
});

test('dev set has no missed scams and no false alarms', () => {
  assert.equal(r.dev.fn, 0);
  assert.equal(r.dev.fp, 0);
});

test('UPI decoder verdicts match on all labelled cases', () => {
  assert.equal(r.upi.ok, r.upi.n);
});

test('metrics are internally consistent', () => {
  const x = evaluateSet(HOLDOUT);
  assert.equal(x.tp + x.fp + x.tn + x.fn, x.n);
  assert.ok(x.f1 > 0 && x.f1 <= 1);
});
