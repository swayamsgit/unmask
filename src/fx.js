const calm = () => window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/** v5: no background effects. Kept as a hook so app.js stays simple. */
export function initFx() {}

/** Counts the score up so it feels earned. The score is aria-hidden, the verdict text carries the meaning. */
export function countUp(el, target, ms = 700) {
  const tn = [...el.childNodes].find((n) => n.nodeType === 3);
  if (!tn || calm() || target < 2) return;
  const t0 = performance.now();
  tn.nodeValue = '0';
  const tick = (now) => {
    const p = Math.min(1, (now - t0) / ms);
    tn.nodeValue = String(Math.round(target * (1 - (1 - p) ** 3)));
    if (p < 1) requestAnimationFrame(tick); else tn.nodeValue = String(target);
  };
  requestAnimationFrame(tick);
}
