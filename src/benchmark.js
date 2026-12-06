// Runs the engine over the labelled sets and reports honest metrics.
import { analyze, THRESHOLDS } from './analyze.js';
import { decodeUpi } from './upi.js';
import { DEV, HOLDOUT, UPI_CASES } from './benchmark-data.js';

export function evaluateSet(set, threshold = THRESHOLDS.suspicious) {
  let tp = 0, fp = 0, tn = 0, fn = 0, famOk = 0, famTotal = 0;
  const misses = [];
  for (const item of set) {
    const r = analyze(item.text);
    const predictedScam = r.score >= threshold;
    const isScam = item.label === 'scam';
    if (isScam && predictedScam) tp++;
    else if (isScam && !predictedScam) { fn++; misses.push({ kind: 'missed scam', score: r.score, text: item.text }); }
    else if (!isScam && predictedScam) { fp++; misses.push({ kind: 'false alarm', score: r.score, text: item.text }); }
    else tn++;
    if (isScam) {
      famTotal++;
      if (r.family && r.family.id === item.family) famOk++;
      else if (predictedScam) misses.push({ kind: `wrong family (${r.family ? r.family.id : 'none'} vs ${item.family})`, score: r.score, text: item.text });
    }
  }
  const precision = tp + fp ? tp / (tp + fp) : 1;
  const recall = tp + fn ? tp / (tp + fn) : 1;
  const f1 = precision + recall ? (2 * precision * recall) / (precision + recall) : 0;
  return {
    n: set.length, tp, fp, tn, fn,
    precision, recall, f1,
    accuracy: (tp + tn) / set.length,
    familyAccuracy: famTotal ? famOk / famTotal : 1,
    misses,
  };
}

export function evaluateUpi(cases = UPI_CASES) {
  let ok = 0;
  const misses = [];
  for (const c of cases) {
    const r = decodeUpi(c.input, c.context);
    if (r.verdict === c.expect) ok++;
    else misses.push({ id: c.id, expected: c.expect, got: r.verdict, score: r.score });
  }
  return { n: cases.length, ok, accuracy: ok / cases.length, misses };
}

export function runBenchmark() {
  return { dev: evaluateSet(DEV), holdout: evaluateSet(HOLDOUT), upi: evaluateUpi() };
}
