const COLORS = { scam: '#ff5c7a', suspicious: '#ffd23f', safe: '#34f0b0' };

/** Draws a shareable result card and returns a PNG Blob. No text from the message is included. */
export function resultCard(a) {
  const c = document.createElement('canvas');
  c.width = 1080; c.height = 1080;
  const g = c.getContext('2d');
  const col = COLORS[a.level] || '#35ff7a';
  g.fillStyle = '#05060f'; g.fillRect(0, 0, 1080, 1080);
  g.strokeStyle = col; g.lineWidth = 6; g.strokeRect(40, 40, 1000, 1000);
  g.font = '700 40px ui-monospace, Menlo, monospace'; g.fillStyle = '#35ff7a'; g.fillText('unmask', 90, 120);
  g.fillStyle = '#9aa3d6'; g.font = '32px ui-monospace, Menlo, monospace'; g.fillText('~ scam check', 250, 120);
  g.fillStyle = col; g.font = '700 300px ui-monospace, Menlo, monospace'; g.fillText(String(a.score), 90, 460);
  g.fillStyle = '#9aa3d6'; g.font = '60px ui-monospace, Menlo, monospace'; g.fillText('/100', 90 + g.measureText(String(a.score)).width * 0 + (a.score > 99 ? 900 : a.score > 9 ? 640 : 380), 460);
  g.fillStyle = col; g.font = '700 90px ui-monospace, Menlo, monospace'; g.fillText(a.levelLabel.toUpperCase(), 90, 580);
  g.fillStyle = '#eafff2'; g.font = '44px ui-monospace, Menlo, monospace';
  const line = a.family ? a.family.name : (a.level === 'safe' ? 'No scam tactics found' : 'Scam tactics found');
  wrap(g, line, 90, 670, 900, 56);
  for (let i = 0; i < 20; i++) { g.fillStyle = i < Math.round(a.score / 5) ? col : '#1a1d48'; g.fillRect(90 + i * 47, 790, 38, 28); }
  g.fillStyle = '#e3e8ff'; g.font = '38px ui-monospace, Menlo, monospace';
  g.fillText('Money lost? Call 1930 now.', 90, 920);
  g.fillStyle = '#35ff7a'; g.fillText('cybercrime.gov.in', 90, 975);
  return new Promise((res) => c.toBlob(res, 'image/png'));
}

function wrap(g, text, x, y, max, lh) {
  const words = text.split(' ');
  let line = '';
  for (const w of words) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > max && line) { g.fillText(line, x, y); line = w; y += lh; } else line = t;
  }
  g.fillText(line, x, y);
}
