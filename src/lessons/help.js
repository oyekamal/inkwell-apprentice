// Small helpers shared by every lesson.
import { PEN, lerp, ellipsePts, spline, clamp } from '../ink.js';
import * as F from '../form.js';
import * as K from '../kit.js';
export * from '../ink.js';
export * from '../form.js';
export * from '../kit.js';

const TECH = {
  hatch: (d, f, o) => F.hatch(d, f, { gap: 5.5, pen: { pen: 1.1 }, ...o }),
  cross: (d, f, o) => F.crosshatch(d, f, { gap: 5.5, pen: { pen: 1.05 }, ...o }),
  contour: (d, f, o) => F.contour(d, f, o),
  stipple: (d, f, o) => F.stipple(d, f, o),
  scribble: (d, f, o) => F.scribble(d, f, { pen: { pen: 1 }, ...o }),
  engrave: (d, f, o) => { F.contour(d, f, { near: 3.2, far: 7.5, ...o }); F.hatch(d, f, { gap: 5, below: 0.36, angle: -0.9, pen: { pen: 0.9 } }); },
};
// Place a 3D model so the middle of its base sits at (x, y).
export function put(d, m, x, y, s, o = {}) {
  const { S, F: f } = F.form(m, s, o.az ?? -0.9, o.el ?? 0.85, o), [ox, oy] = S.proj(0, 0, 0);
  return d.at(x - ox, y - oy, 1, () => {
    const only = o.part === 'cast' ? id => id === 0 : o.part === 'form' ? id => id > 0 : null, g = only ? F.field(S, F.light(S, o.az ?? -0.9, o.el ?? 0.85, o), { only }) : f;
    if (o.first !== 'edge' && o.tech) TECH[o.tech](d, g, o.with);
    if (o.edge !== false) F.outline(d, S, o.even ? { pen: o.even } : { weight: F.shadowWeight(f), pen: o.pen || PEN['0.3'] });
    if (o.first === 'edge' && o.tech) TECH[o.tech](d, g, o.with);
    return { S, f, X: x - ox, Y: y - oy, at: (a, b, c) => { const p = S.proj(a, b, c); return [p[0] + x - ox, p[1] + y - oy]; } };
  });
}
export const good = (d, x, y) => d.line([[x - 9, y], [x - 2, y + 8], [x + 12, y - 11]], { pen: 3.2, c: 'guide' });
export const bad = (d, x, y) => { d.seg(x - 8, y - 8, x + 8, y + 8, { pen: 3, c: 'red' }); d.seg(x + 8, y - 8, x - 8, y + 8, { pen: 3, c: 'red' }); };
// A slow, unsure line.
export const shaky = (d, x0, y0, x1, y1, o = {}) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 6), nx = -(y1 - y0), ny = x1 - x0, l = Math.hypot(nx, ny); let v = 0; return d.line(Array.from({ length: n + 1 }, (_, i) => { v = v * 0.7 + d.rand(-2.6, 2.6); return [lerp(x0, x1, i / n) + (nx / l) * v, lerp(y0, y1, i / n) + (ny / l) * v]; }), { taper: 'none', gap: 3, ...o }); };
export const label = (d, x, y, t, o) => d.text(x, y, t, { size: 16, ...o });
export const ticks = (d, x, y, w, h, n, gap = 14) => Array.from({ length: n }, (_, i) => [x + i * (w + gap), y, w, h]);

// ---------- practice pages (744 × 960 drawing area on A4) ----------
export const PW = 744, PH = 960;
// Heading for one exercise. Returns the y where drawing can start.
export function head(d, y, n, title, how) {
  d.items.push({ k: 'd', x: 13, y: y + 1, r: 13, c: 'ink', still: true, L: 0 });
  d.text(13, y + 6.5, String(n), { c: 'paper', b: true, size: 16 });
  d.text(36, y + 7, title, { a: 'start', b: true, size: 19 });
  let lines, max = 98; // narrow the column until the last line holds more than a word or two
  do { max -= 4; lines = ['']; for (const w of how.split(' ')) { if ((lines[lines.length - 1] + w).length > max) lines.push(''); lines[lines.length - 1] += (lines[lines.length - 1] ? ' ' : '') + w; } } while (lines.length > 1 && lines[lines.length - 1].length < 22 && max > 60);
  lines.forEach((l, i) => d.text(36, y + 28 + i * 18, l, { a: 'start', size: 13.5, c: '#4b5563' }));
  return y + 28 + lines.length * 18;
}
/* A row of boxes: `show` inked examples, `ghost` grey ones to trace, the rest empty. fn(d,x,y,w,h,mode) */
export function drill(d, y, h, n, fn, o = {}) {
  const g = o.gap ?? 14, w = (PW - g * (n - 1)) / n, S = o.show ?? 1, G = o.ghost ?? 1;
  for (let i = 0; i < n; i++) {
    const x = i * (w + g), mode = i < S ? 'show' : i < S + G ? 'ghost' : 'blank';
    if (o.box !== false) d.guide(() => d.rect(x, y, w, h));
    if (mode === 'show') fn(d, x, y, w, h, mode, i); else if (mode === 'ghost') d.ghost(() => fn(d, x, y, w, h, mode, i));
    else if (o.blank) d.guide(() => o.blank(d, x, y, w, h, i));
    if (o.tags !== false) { d.mask([[x + 1.5, y + h - 21], [x + 43, y + h - 21], [x + 43, y + h - 1.5], [x + 1.5, y + h - 1.5]]); d.text(x + 7, y + h - 8, mode === 'show' ? 'Look' : mode === 'ghost' ? 'Trace' : 'You', { a: 'start', size: 11.5, c: mode === 'blank' ? '#2b86b3' : '#5d6875' }); }
  }
  return y + h;
}
// Free space with a light blue frame.
export const space = (d, y, h, t) => { d.guide(() => d.rect(0, y, PW, h)); if (t) d.text(10, y + 20, t, { a: 'start', size: 13, c: '#2b86b3' }); return y + h; };
export const shape = (x, y, w, h, fn) => fn(x + w / 2, y + h / 2, Math.min(w, h) / 2);
export { F, K };
