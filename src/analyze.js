// The Unmask engine: text in, a reconstructed timeline of the con out.
import { TACTICS, STAGES, FAMILIES, BENIGN_PATTERNS } from './lexicon.js';
import { extractEntities } from './extract.js';

export const THRESHOLDS = { scam: 60, suspicious: 30 };

export function splitSentences(text) {
  const parts = [];
  for (const line of String(text).split(/\n+/)) {
    const bits = line.split(/(?<=[.!?।])\s+(?=[A-Z0-9₹"'(\u0900-\u097F])/);
    for (const b of bits) {
      const t = b.trim();
      if (t) parts.push(t);
    }
  }
  return parts;
}

function snippetOf(match, raw = '', entities = null) {
  let s = match[0].replace(/\s+/g, ' ').trim();
  if (entities) {
    const url = entities.urls.map((u) => u.url).find((u) => raw.includes(u));
    const upi = entities.upiIds.map((u) => u.vpa).find((u) => raw.includes(u));
    if (url) s = s.split('http_link').join(url);
    if (upi) s = s.split('upi_id').join(upi);
  }
  return s.length > 90 ? `${s.slice(0, 87)}...` : s;
}

export function levelFor(score) {
  if (score >= THRESHOLDS.scam) return 'scam';
  if (score >= THRESHOLDS.suspicious) return 'suspicious';
  return 'safe';
}

export const LEVEL_LABEL = { scam: 'Scam', suspicious: 'Suspicious', safe: 'Looks safe' };

export function analyze(rawText) {
  const text = String(rawText || '').slice(0, 20000);
  const sentences = splitSentences(text);
  const entities = extractEntities(text);

  const tacticHits = new Map(); // id -> { tactic, sentences: [i], snippet }
  const timeline = [];
  let warnings = 0;
  let isTxnAlert = false;
  let isOtpDelivery = false;

  const maskIds = (s) => {
    let out = s;
    for (const u of entities.urls) out = out.split(u.url).join('http_link');
    for (const u of entities.upiIds) out = out.split(u.vpa).join('upi_id');
    return out;
  };

  sentences.forEach((rawSentence, i) => {
    const sentence = maskIds(rawSentence);
    const isWarning = BENIGN_PATTERNS.warning.test(sentence);
    if (isWarning) warnings += 1;
    if (BENIGN_PATTERNS.txnAlert.test(sentence)) isTxnAlert = true;
    if (BENIGN_PATTERNS.otpDelivery.test(sentence)) isOtpDelivery = true;
    const hits = [];
    for (const t of TACTICS) {
      if (t.negatable && isWarning) continue;
      if (t.unless && t.unless.test(sentence)) continue;
      if (t.id === 'ask_otp' && BENIGN_PATTERNS.handover.test(sentence) && !entities.urls.length) continue;
      const m = sentence.match(t.re);
      if (!m) continue;
      hits.push({ id: t.id, stage: t.stage, label: t.label, snippet: snippetOf(m, rawSentence, entities) });
      if (!tacticHits.has(t.id)) tacticHits.set(t.id, { tactic: t, snippet: snippetOf(m, rawSentence, entities), at: [i] });
      else tacticHits.get(t.id).at.push(i);
    }
    if (hits.length) {
      // A sentence takes the stage of its strongest tactic, preferring the later stage on ties.
      const best = hits
        .map((h) => ({ h, w: TACTICS.find((t) => t.id === h.id).weight, o: STAGES[h.stage].order }))
        .sort((a, b) => b.w - a.w || b.o - a.o)[0].h;
      timeline.push({ index: i, text: rawSentence, stage: best.stage, hits });
    }
  });

  // Score
  let sum = 0;
  const stagesHit = new Set();
  let criticalHit = false;
  for (const { tactic } of tacticHits.values()) {
    sum += tactic.weight;
    stagesHit.add(tactic.stage);
    if (tactic.critical) criticalHit = true;
  }
  // Evidence from links, UPI IDs and numbers.
  const riskyUrls = entities.urls.filter((u) => u.risk >= 35);
  const riskyUpi = entities.upiIds.filter((u) => u.risk >= 40);
  if (riskyUrls.length) { sum += 18; stagesHit.add('ask'); }
  if (riskyUpi.length) { sum += 16; stagesHit.add('ask'); }
  if (entities.urls.some((u) => /\.apk$/i.test(u.url))) { sum += 26; criticalHit = true; }
  sum += Math.max(0, stagesHit.size - 1) * 8;

  let score = Math.round(100 * (1 - Math.exp(-sum / 55)));
  if (criticalHit) score = Math.max(score, stagesHit.size >= 2 ? 70 : 45);

  // Benign dampening: an official transaction alert or OTP delivery with no other tactic.
  const benignContext = isTxnAlert || isOtpDelivery || warnings > 0;
  if (benignContext && !riskyUrls.length && !riskyUpi.length) {
    const hardHits = [...tacticHits.values()].filter(({ tactic }) => tactic.weight >= 20).length;
    if (hardHits === 0) score = Math.min(score, 18);
    else if (stagesHit.size < 2) score = Math.min(score, 28);
  }
  score = Math.max(0, Math.min(100, score));

  // Family
  const famScore = {};
  for (const { tactic } of tacticHits.values()) {
    for (const [f, w] of Object.entries(tactic.families || {})) famScore[f] = (famScore[f] || 0) + w;
  }
  const ranked = Object.entries(famScore).sort((a, b) => b[1] - a[1]);
  let familyId = ranked.length && ranked[0][1] >= 4 ? ranked[0][0] : (score >= THRESHOLDS.suspicious ? 'generic' : null);
  const runnerUp = ranked.length > 1 && ranked[1][1] >= 4 ? ranked[1][0] : null;
  const family = familyId ? { id: familyId, ...FAMILIES[familyId] } : null;

  // Kill chain: stages in order of first appearance, with what is missing.
  const present = [...stagesHit]
    .sort((a, b) => STAGES[a].order - STAGES[b].order)
    .map((s) => ({ stage: s, ...STAGES[s], count: [...tacticHits.values()].filter((h) => h.tactic.stage === s).length }));

  const redFlags = [...tacticHits.values()]
    .sort((a, b) => b.tactic.weight - a.tactic.weight)
    .map(({ tactic, snippet }) => ({
      id: tactic.id, stage: tactic.stage, label: tactic.label, explain: tactic.explain, snippet, weight: tactic.weight,
    }));

  const level = levelFor(score);
  return {
    score,
    level,
    levelLabel: LEVEL_LABEL[level],
    family,
    alsoLooksLike: runnerUp ? { id: runnerUp, ...FAMILIES[runnerUp] } : null,
    timeline,
    stages: present,
    redFlags,
    entities,
    sentences: sentences.length,
    benignContext,
    inputChars: text.length,
  };
}
