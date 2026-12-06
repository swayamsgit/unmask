// Tiny safe DOM helpers. All user text goes through textContent, never innerHTML.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'text') el.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}

export const $ = (sel, root = document) => root.querySelector(sel);
export const clear = (el) => { while (el.firstChild) el.removeChild(el.firstChild); return el; };

export const reducedMotion = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Wraps each snippet found in `text` with <mark>. Pure text nodes, no HTML parsing.
export function highlight(text, snippets) {
  const spans = [];
  const lower = text.toLowerCase();
  for (const s of snippets) {
    if (!s) continue;
    const i = lower.indexOf(String(s).toLowerCase());
    if (i >= 0) spans.push([i, i + s.length]);
  }
  spans.sort((a, b) => a[0] - b[0]);
  const merged = [];
  for (const sp of spans) {
    const last = merged[merged.length - 1];
    if (last && sp[0] <= last[1]) last[1] = Math.max(last[1], sp[1]);
    else merged.push([...sp]);
  }
  const out = [];
  let pos = 0;
  for (const [a, b] of merged) {
    if (a > pos) out.push(text.slice(pos, a));
    out.push(h('mark', {}, text.slice(a, b)));
    pos = b;
  }
  if (pos < text.length) out.push(text.slice(pos));
  return out;
}

export function toast(msg) {
  let box = document.getElementById('toasts');
  if (!box) { box = h('div', { id: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast' }, msg);
  box.append(t);
  setTimeout(() => t.remove(), 2600);
}

export async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const ta = h('textarea', { style: 'position:fixed;left:-999px' });
    ta.value = text;
    document.body.append(ta);
    ta.select();
    try { document.execCommand('copy'); } catch { /* ignore */ }
    ta.remove();
  }
  if (btn) {
    const old = btn.textContent;
    btn.textContent = 'copied';
    setTimeout(() => { btn.textContent = old; }, 1400);
  }
  toast('Copied');
}

export function download(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'text/plain;charset=utf-8' }));
  const a = h('a', { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

// Types log lines one after another. Resolves when done or skipped.
export function typeLog(el, lines, { speed = 14, pause = 120 } = {}) {
  clear(el);
  if (reducedMotion()) {
    lines.forEach((l) => el.append(logLine(l)));
    return { done: Promise.resolve(), skip() {} };
  }
  let skipped = false;
  const cursor = h('span', { class: 'cursor', 'aria-hidden': 'true' });
  const done = (async () => {
    for (const l of lines) {
      if (skipped) break;
      const row = logLine(l, '');
      el.append(row, cursor);
      const full = l.text;
      for (let i = 1; i <= full.length && !skipped; i++) {
        row.lastChild.textContent = full.slice(0, i);
        await new Promise((r) => setTimeout(r, speed));
      }
      row.lastChild.textContent = full;
      await new Promise((r) => setTimeout(r, pause));
    }
    if (skipped) { clear(el); lines.forEach((l) => el.append(logLine(l))); }
    cursor.remove();
  })();
  return { done, skip() { skipped = true; } };
}

function logLine(l, text) {
  const row = h('div', { class: l.cls || '' });
  if (l.prefix) row.append(h('span', { class: 'c' }, l.prefix));
  row.append(h('span', {}, text == null ? l.text : text));
  return row;
}
