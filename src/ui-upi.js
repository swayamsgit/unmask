import { emitState } from './mascot.js';
import { h, $, clear, copyText } from './dom.js';
import { decodeUpi } from './upi.js';
import { UPI_SAMPLES } from './samples.js';

function inr(n) { return `Rs ${Number(n).toLocaleString('en-IN')}`; }

function render(r, out) {
  clear(out);
  if (!r.ok) {
    out.append(h('div', { class: 'card', role: 'alert' }, r.error));
    return;
  }
  const p = r.parsed;
  out.append(
    h('section', { class: `verdict ${r.verdict}`, 'aria-labelledby': 'u-label' },
      h('div', { class: 'score', 'aria-hidden': 'true' }, String(r.score), h('small', {}, '/100')),
      h('div', {},
        h('div', { class: 'vlabel', id: 'u-label' }, r.verdictLabel),
        h('p', { class: 'vtext' }, r.plain),
        h('div', { class: 'meter', role: 'img', 'aria-label': `Risk ${r.score} out of 100` },
          Array.from({ length: 20 }, (_, i) => h('i', { class: i < Math.round(r.score / 5) ? 'on' : '' }))))),
    h('section', { class: 'card' },
      h('h2', {}, 'what to do'),
      h('ul', { class: 'todo' }, r.actions.map((a, i) => h('li', { class: r.verdict === 'stop' && i < 2 ? 'urgent' : '' }, a)))),
    r.flags.length ? h('section', { class: 'card' },
      h('h2', {}, 'what Unmask noticed'),
      h('ul', { class: 'flags' }, r.flags.map((f) => h('li', { style: `border-color:${f.severity === 'critical' || f.severity === 'high' ? 'var(--red)' : f.severity === 'medium' ? 'var(--amber)' : 'var(--line2)'}` },
        h('b', {}, f.title), h('span', {}, f.detail))))) : null,
    h('section', { class: 'card' },
      h('h2', {}, 'what the link says'),
      h('div', { class: 'tablewrap' }, h('table', {}, h('tbody', {}, [
        ['Type', { pay: 'Pay request', collect: 'Collect request (they take money)', mandate: 'Auto-debit mandate', vpa: 'UPI ID only', other: 'Other' }[p.kind]],
        ['Pays to (UPI ID)', p.vpa || 'none'],
        ['Name in the link', p.name || 'none (not proof either way)'],
        ['Amount', p.amount != null ? inr(p.amount) : 'not set'],
        ['Note', p.note || 'none'],
        ['Currency', p.currency],
      ].map(([k, v]) => h('tr', {}, h('th', { scope: 'row' }, k), h('td', { style: 'word-break:break-all' }, v))))))),
    r.contextAnalysis && r.contextAnalysis.score >= 30 ? h('section', { class: 'card' },
      h('h2', {}, 'the message you were sent'),
      h('p', {}, `Looks like: ${r.contextAnalysis.family ? r.contextAnalysis.family.name : 'a pressure message'} (risk ${r.contextAnalysis.score}/100).`)) : null);
  emitState(r.verdict === 'stop' ? 'scam' : r.verdict === 'careful' ? 'suspicious' : 'safe');
  out.querySelector('.verdict').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

export async function decodeQrImage(file) {
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, 1400 / Math.max(bmp.width, bmp.height));
  const w = Math.max(1, Math.round(bmp.width * scale));
  const hgt = Math.max(1, Math.round(bmp.height * scale));
  const canvas = document.createElement('canvas');
  canvas.width = w; canvas.height = hgt;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  ctx.drawImage(bmp, 0, 0, w, hgt);
  if ('BarcodeDetector' in window) {
    try {
      const det = new window.BarcodeDetector({ formats: ['qr_code'] });
      const codes = await det.detect(canvas);
      if (codes.length) return codes[0].rawValue;
    } catch { /* fall through to jsQR */ }
  }
  if (window.jsQR) {
    const img = ctx.getImageData(0, 0, w, hgt);
    const code = window.jsQR(img.data, w, hgt, { inversionAttempts: 'attemptBoth' });
    if (code) return code.data;
  }
  return null;
}

export function initUpi() {
  const input = $('#upi-in');
  const ctx = $('#upi-ctx');
  const out = $('#upi-out');
  const status = $('#upi-qr-status');
  const run = () => render(decodeUpi(input.value, ctx.value), out);

  UPI_SAMPLES.forEach((s) => {
    const b = h('button', { class: 'chip', type: 'button' }, s.label);
    b.addEventListener('click', () => { input.value = s.input; ctx.value = s.context; run(); });
    $('#upi-samples').append(b);
  });
  $('#upi-run').addEventListener('click', run);
  $('#upi-clear').addEventListener('click', () => { input.value = ''; ctx.value = ''; status.textContent = ''; clear(out); input.focus(); });
  [input, ctx].forEach((el) => el.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') run(); }));

  $('#upi-file').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    status.textContent = 'Reading the QR code on your device...';
    try {
      const text = await decodeQrImage(file);
      if (!text) { status.textContent = 'Could not find a QR code in that photo. Try a sharper, closer photo, or paste the link.'; return; }
      status.textContent = 'QR code read.';
      input.value = text;
      run();
    } catch {
      status.textContent = 'That file could not be read as an image.';
    } finally { e.target.value = ''; }
  });
  return { run };
}
