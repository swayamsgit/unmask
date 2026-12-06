const KEY = 'unmask.history.v1';
const FLAG = 'unmask.history.on';
const MAX = 20;

const store = () => { try { return globalThis.localStorage || null; } catch { return null; } };

export const historyEnabled = () => { const s = store(); return !!s && s.getItem(FLAG) === '1'; };

export function setHistoryEnabled(on) {
  const s = store();
  if (!s) return;
  if (on) s.setItem(FLAG, '1'); else { s.removeItem(FLAG); s.removeItem(KEY); }
}

export function loadHistory() {
  const s = store();
  if (!s) return [];
  try { const v = JSON.parse(s.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch { return []; }
}

/** Stores only score, type and a 40-character preview. Never the full message. */
export function addHistory(text, a) {
  const s = store();
  if (!s || !historyEnabled()) return;
  const item = { t: Date.now(), score: a.score, level: a.level, family: a.family ? a.family.name : '', preview: String(text).replace(/\s+/g, ' ').trim().slice(0, 40) };
  const list = [item, ...loadHistory()].slice(0, MAX);
  s.setItem(KEY, JSON.stringify(list));
}

export function clearHistory() { const s = store(); if (s) s.removeItem(KEY); }
