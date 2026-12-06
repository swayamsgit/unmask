import { h, $, clear } from './dom.js';
import { decodeQrImage } from './ui-upi.js';
import { similarGroups } from './extras.js';
import { bulkScan, summarize, linkVerdict, phoneVerdict, MAX_BULK } from './toolbox.js';

const SAMPLE_BULK = `Dear customer, your SBI KYC will expire today. Click http://sbi-kyc-update.top/login to update or your account will be blocked.

Your OTP for HDFC Bank transaction is 482913. Do not share it with anyone.

Congratulations! You won Rs 25 lakh in KBC lottery. Pay Rs 4,500 processing fee to claim your prize on WhatsApp 98765 43210.`;

function groupsNote(rows) {
  const g = similarGroups(rows.map((r) => r.text));
  if (!g.length) return null;
  return h('p', { class: 'notice' }, `Similar messages, likely the same sender: ${g.map((x) => '#' + x.map((i) => rows[i].n).join(', #')).join(' | ')}`);
}

export function initTools() {
  const linkIn = $('#link-in');
  const linkOut = $('#link-out');
  function runLink() {
    clear(linkOut);
    const v = linkVerdict(linkIn.value);
    if (!v) { linkOut.append(h('p', { class: 'dim', role: 'alert' }, 'Paste a link or domain first.')); return; }
    const cls = v.level === 'scam' ? 'stop' : v.level === 'suspicious' ? 'careful' : v.level === 'safe' ? 'safe' : 'careful';
    linkOut.append(h('div', { class: `miniverdict ${cls} reveal` },
      h('div', { class: 'mv-h' }, v.headline),
      h('div', { class: 'dim' }, v.host || ''),
      h('ul', { class: 'mv-r' }, v.reasons.map((r) => h('li', {}, r))),
      v.level === 'safe' ? null : h('p', { class: 'dim' }, 'Safest: do not open it. Go to the organisation\'s app or the website you type yourself.')));
  }
  $('#link-run').addEventListener('click', runLink);
  linkIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runLink(); } });

  const phoneIn = $('#phone-in');
  const phoneOut = $('#phone-out');
  function runPhone() {
    clear(phoneOut);
    const v = phoneVerdict(phoneIn.value);
    if (!v) { phoneOut.append(h('p', { class: 'dim', role: 'alert' }, 'Enter a number or sender ID first.')); return; }
    phoneOut.append(h('div', { class: `miniverdict ${v.level === 'suspicious' ? 'stop' : 'careful'} reveal` },
      h('div', { class: 'mv-h' }, v.headline),
      h('ul', { class: 'mv-r' }, v.reasons.map((r) => h('li', {}, r))),
      h('p', { class: 'dim' }, 'Unmask cannot confirm a caller is genuine. Hang up and call back on a number you trust.')));
  }
  $('#phone-run').addEventListener('click', runPhone);
  phoneIn.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); runPhone(); } });

  const qrOut = $('#qr-out');
  $('#qr-file').addEventListener('change', async (e) => {
    const f = e.target.files[0]; clear(qrOut); if (!f) return;
    qrOut.append(h('p', { class: 'dim' }, 'Reading the QR code...'));
    let raw = null;
    try { raw = await decodeQrImage(f); } catch { raw = null; }
    clear(qrOut);
    if (!raw) { qrOut.append(h('p', { class: 'dim', role: 'alert' }, 'No QR code found. Try a sharper, closer photo.')); return; }
    if (/^upi:/i.test(raw) || /^[\w.-]+@[\w-]+$/.test(raw)) {
      const go = h('button', { class: 'btn primary', type: 'button' }, 'decode in the UPI tab');
      go.addEventListener('click', () => document.dispatchEvent(new CustomEvent('unmask:upi', { detail: raw })));
      qrOut.append(h('p', {}, 'This QR holds a payment request.'), go); return;
    }
    const v = linkVerdict(raw);
    qrOut.append(h('p', { class: 'dim', style: 'word-break:break-all' }, raw.slice(0, 200)));
    if (v && v.level !== 'invalid') {
      qrOut.append(h('div', { class: `miniverdict ${v.level === 'scam' ? 'stop' : v.level === 'safe' ? 'safe' : 'careful'} reveal` }, h('div', { class: 'mv-h' }, v.headline), h('ul', { class: 'mv-r' }, v.reasons.map((r) => h('li', {}, r)))));
    } else qrOut.append(h('p', { class: 'dim' }, 'The QR holds text, not a web link.'));
  });

  const bulkIn = $('#bulk-in');
  const bulkOut = $('#bulk-out');
  function runBulk() {
    clear(bulkOut);
    const rows = bulkScan(bulkIn.value);
    if (!rows.length) { bulkOut.append(h('p', { class: 'dim', role: 'alert' }, 'Paste one or more messages, separated by a blank line.')); return; }
    const s = summarize(rows);
    bulkOut.append(h('div', { class: 'reveal' },
      h('p', { class: 'scanned' }, `${rows.length} message${rows.length > 1 ? 's' : ''} \u00b7 ${s.scam} scam \u00b7 ${s.suspicious} suspicious \u00b7 ${s.safe} look safe${rows.length === MAX_BULK ? ` (first ${MAX_BULK} only)` : ''}`),
      groupsNote(rows),
      h('div', { class: 'tablewrap' }, h('table', {},
        h('thead', {}, h('tr', {}, ['#', 'verdict', 'score', 'type', 'message', ''].map((x) => h('th', { scope: 'col' }, x)))),
        h('tbody', {}, rows.map((r) => {
          const open = h('button', { class: 'copy', type: 'button' }, 'open');
          open.addEventListener('click', () => document.dispatchEvent(new CustomEvent('unmask:open', { detail: r.text })));
          return h('tr', {}, h('td', {}, String(r.n)),
            h('td', {}, h('span', { class: `sev ${r.level === 'scam' ? 'high' : r.level === 'suspicious' ? 'medium' : 'ok'}` }, r.label.toUpperCase())),
            h('td', {}, String(r.score)), h('td', { class: 'dim' }, r.family || '-'),
            h('td', { class: 'dim' }, r.text.replace(/\s+/g, ' ').slice(0, 70)), h('td', {}, open));
        }))))));
  }
  $('#bulk-run').addEventListener('click', runBulk);
  $('#bulk-sample').addEventListener('click', () => { bulkIn.value = SAMPLE_BULK; runBulk(); });
  $('#bulk-clear').addEventListener('click', () => { bulkIn.value = ''; clear(bulkOut); });
  bulkIn.addEventListener('keydown', (e) => { if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') runBulk(); });
  return {};
}
