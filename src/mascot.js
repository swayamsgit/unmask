// A generic detective silhouette (fedora, trench coat, magnifier). Pure SVG, reacts to scan states.
const NS = 'http://www.w3.org/2000/svg';
function s(tag, attrs = {}, ...kids) {
  const el = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v);
  kids.flat().forEach((k) => k && el.append(k));
  return el;
}

export const LINES = {
  idle: 'Paste a message. I will take a look.',
  scanning: 'Checking the evidence...',
  scam: 'A scam. Do not click or pay.',
  suspicious: 'Hmm. Verify before you act.',
  safe: 'Looks genuine to me.',
};

export function createFigure() {
  const svg = s('svg', { viewBox: '0 0 150 190', class: 'fig', 'data-state': 'idle', role: 'img', 'aria-label': 'Silhouette of a detective in a fedora and trench coat' },
    s('defs', {},
      s('radialGradient', { id: 'pedGlow' }, s('stop', { offset: '0', 'stop-color': '#35ff7a', 'stop-opacity': '.45' }), s('stop', { offset: '1', 'stop-color': '#35ff7a', 'stop-opacity': '0' }))),
    s('ellipse', { cx: 70, cy: 178, rx: 56, ry: 9, fill: 'url(#pedGlow)' }),
    s('g', { class: 'body' },
      // legs and shoes
      s('path', { d: 'M54 138 H68 L67 172 H54 Z M72 138 H86 L86 172 H73 Z', class: 'sil' }),
      s('path', { d: 'M50 172 Q52 167 68 169 L68 175 H50 Z M72 169 Q88 167 91 172 L91 175 H72 Z', class: 'sil' }),
      // trench coat with flared hem and turned-up collar
      s('path', { d: 'M44 80 Q46 66 63 63 L77 63 Q94 66 96 80 L104 150 Q70 158 36 150 Z', class: 'sil' }),
      s('path', { d: 'M62 62 L52 72 L66 71 Z M78 62 L88 72 L74 71 Z', class: 'sil' }),
      s('path', { d: 'M70 70 L70 152 M44 108 Q70 114 96 108', class: 'seam' }),
      // hanging arm
      s('path', { d: 'M46 82 L38 126', class: 'limb' }),
      s('circle', { cx: 37.5, cy: 130, r: 5.5, class: 'sil' }),
      // neck and head in profile-neutral three-quarter shape
      s('path', { d: 'M65 55 H75 V66 H65 Z', class: 'sil' }),
      s('path', { d: 'M58 44 Q58 58 70 60 Q82 58 82 44 Z', class: 'sil' }),
      // fedora
      s('g', { class: 'hat' },
        s('path', { d: 'M36 40 Q70 30 104 40 Q70 48 36 40 Z', class: 'sil' }),
        s('path', { d: 'M52 38 Q51 14 63 12 Q70 17 77 12 Q89 14 88 38 Z', class: 'sil' }),
        s('path', { d: 'M52 33 Q70 38 88 33', class: 'seam band' }))),
    // magnifier arm (outside body so it can move)
    s('g', { class: 'arm' },
      s('path', { d: 'M94 82 L112 100', class: 'limb' }),
      s('circle', { cx: 113, cy: 101, r: 5.5, class: 'sil' }),
      s('path', { d: 'M115 98 L124 88', class: 'handle' }),
      s('circle', { cx: 130, cy: 78, r: 14, class: 'lens' }),
      s('path', { d: 'M121 72 Q124 67 130 66', class: 'glint' })),
    // state props
    s('g', { class: 'prop p-scam' }, s('text', { x: 14, y: 30, class: 'mark' }, '!')),
    s('g', { class: 'prop p-sus' }, s('text', { x: 14, y: 30, class: 'mark' }, '?')),
    s('g', { class: 'prop p-safe' },
      s('path', { d: 'M20 34 l2 5 5 2 -5 2 -2 5 -2 -5 -5 -2 5 -2z', class: 'spark' }),
      s('path', { d: 'M110 22 l1.6 4 4 1.6 -4 1.6 -1.6 4 -1.6 -4 -4 -1.6 4 -1.6z', class: 'spark s2' })));
  return svg;
}

const allFigs = [];
const allBubbles = [];

export function mascotSlot() {
  const fig = createFigure();
  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.setAttribute('role', 'status');
  bubble.textContent = LINES.idle;
  const slot = document.createElement('div');
  slot.className = 'mascot-slot';
  slot.append(bubble, fig);
  allFigs.push(fig); allBubbles.push(bubble);
  return slot;
}

export function setMascot(state, line) {
  const text = line || LINES[state] || LINES.idle;
  allFigs.forEach((f) => f.setAttribute('data-state', state));
  allBubbles.forEach((b) => { b.textContent = text; b.dataset.state = state; });
}

export function initMascots() {
  document.querySelectorAll('.hero').forEach((h) => h.append(mascotSlot()));
  document.addEventListener('unmask:state', (e) => setMascot(e.detail.state, e.detail.line));
}
export const emitState = (state, line) => document.dispatchEvent(new CustomEvent('unmask:state', { detail: { state, line } }));
