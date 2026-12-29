// The ink engine: a drawing is an ordered list of pen strokes. The same list is
// animated on the stage (canvas) and printed on the practice pages (SVG).
export const W = 800, H = 540;
export const COLORS = { ink: '#15182b', guide: '#5fb4dc', red: '#d8412f', ghost: '#c2c9d2', paper: '#ffffff', tone: '#e6eef2', yellow: '#ffd76a' };
export const PEN = { '0.05': 0.7, '0.1': 1, '0.3': 1.6, '0.5': 2.4, '0.8': 3.6, brush: 6 };

export function rng(seed = 1) {
  let a = (seed * 2654435761) >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const lerp = (a, b, t) => a + (b - a) * t;
export const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
export const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// Catmull-Rom through the given points, resampled roughly every `gap` px.
export function spline(pts, closed = false, gap = 6) {
  const n = pts.length;
  if (n < 3) return pts.map(p => [...p]);
  const at = i => (closed ? pts[((i % n) + n) % n] : pts[clamp(i, 0, n - 1)]);
  const out = [];
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const k = Math.max(2, Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / gap));
    for (let j = 0; j < k; j++) {
      const t = j / k, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3)));
    }
  }
  out.push([...(closed ? pts[0] : pts[n - 1])]);
  return out;
}
export function resample(pts, gap = 6) {
  const out = [pts[0].slice(0, 2)];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1], [x1, y1] = pts[i];
    const k = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) / gap));
    for (let j = 1; j <= k; j++) out.push([lerp(x0, x1, j / k), lerp(y0, y1, j / k)]);
  }
  return out;
}
export const plen = p => { let s = 0; for (let i = 1; i < p.length; i++) s += Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); return s; };
export const ellipsePts = (cx, cy, rx, ry, rot = 0, a0 = 0, a1 = Math.PI * 2) => {
  const n = Math.max(10, Math.ceil((Math.abs(a1 - a0) * Math.max(rx, ry)) / 5)), c = Math.cos(rot), s = Math.sin(rot);
  return Array.from({ length: n + 1 }, (_, i) => {
    const a = lerp(a0, a1, i / n), x = Math.cos(a) * rx, y = Math.sin(a) * ry;
    return [cx + x * c - y * s, cy + x * s + y * c];
  });
};
export function inPoly(poly, x, y) {
  let r = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, yi] = poly[i], [xj, yj] = poly[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) r = !r;
  }
  return r;
}
export const bbox = pts => pts.reduce((b, [x, y]) => [Math.min(b[0], x), Math.min(b[1], y), Math.max(b[2], x), Math.max(b[3], y)], [1e9, 1e9, -1e9, -1e9]);

export class Drawing {
  constructor({ seed = 1, w = W, h = H } = {}) {
    this.items = []; this.w = w; this.h = h; this.r = rng(seed);
    this.s = { c: 'ink', pen: PEN['0.3'], still: false, wob: 1, taper: 'both', dash: 0, m: [1, 0, 0] };
  }
  // Run fn with some settings changed. {still:true} = already on the page when the step opens.
  with(o, fn) { const old = this.s; this.s = { ...old, ...o }; const r = fn(this); this.s = old; return r; }
  still(fn) { return this.with({ still: true }, fn); }
  ghost(fn) { return this.with({ c: 'ghost', lock: true }, fn); }
  guide(fn) { return this.with({ c: 'guide', pen: 1.1, wob: 0.35, taper: 'none' }, fn); }
  // Move and scale everything drawn inside fn.
  at(x, y, k, fn) { const [K, X, Y] = this.s.m; return this.with({ m: [K * k, X + K * x, Y + K * y] }, fn); }
  T(p) { const [k, x, y] = this.s.m; return [p[0] * k + x, p[1] * k + y]; }
  rand(a = 0, b = 1) { return a + this.r() * (b - a); }

  // One pen stroke through pts, with a little hand in it.
  line(pts, o = {}) {
    if (pts.length < 2) return this;
    const s = { ...this.s, ...o };
    if (this.s.lock) s.c = this.s.c;
    const k = s.m[0];
    const p = resample(pts.map(q => this.T(q)), s.gap || 5);
    const L = plen(p);
    if (L < 0.2) return this;
    const n = p.length, amp = s.wob * Math.min(0.9, L / 60), f = this.rand(0, 99), base = s.pen * (s.pen > 1.2 && k < 1 ? Math.sqrt(k) : 1);
    const tl = Math.min(14, L * 0.35);
    let d = 0;
    const q = p.map((a, i) => {
      if (i) d += Math.hypot(a[0] - p[i - 1][0], a[1] - p[i - 1][1]);
      const b = p[Math.max(0, i - 1)], c = p[Math.min(n - 1, i + 1)], len = Math.hypot(c[0] - b[0], c[1] - b[1]) || 1;
      const o1 = amp * (Math.sin(d * 0.045 + f) * 0.7 + Math.sin(d * 0.13 + f * 3) * 0.35);
      let w = base * (1 + 0.1 * Math.sin(d * 0.06 + f * 2));
      if (s.w) w = base * s.w(d / L, a);
      if (s.taper === 'both') w *= 0.45 + 0.55 * Math.min(1, d / (tl * 0.5), (L - d) / tl);
      else if (s.taper === 'end') w *= 0.15 + 0.85 * Math.min(1, (L - d) / (L * 0.6));
      return [a[0] - ((c[1] - b[1]) / len) * o1, a[1] + ((c[0] - b[0]) / len) * o1, Math.max(0.3, w)];
    });
    this.items.push({ k: 's', p: q, c: s.c, still: s.still, L, dash: s.dash });
    return this;
  }
  curve(pts, o = {}) { return this.line(spline(pts, o.closed), o); }
  seg(x0, y0, x1, y1, o) { return this.line([[x0, y0], [x1, y1]], o); }
  ellipse(cx, cy, rx, ry = rx, o = {}) { const a = o.from ?? this.rand(-2.4, -1.6); return this.line(ellipsePts(cx, cy, rx, ry, o.rot || 0, a, a + Math.PI * 2 * (o.turns || 1.02)), o); }
  arc(cx, cy, rx, ry, a0, a1, o = {}) { return this.line(ellipsePts(cx, cy, rx, ry, o.rot || 0, a0, a1), o); }
  rect(x, y, w, h, o) { return this.poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], o); }
  poly(pts, o) { pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length]; this.seg(p[0], p[1], q[0], q[1], o); }); return this; }
  dot(x, y, r = 1.3, o = {}) {
    const c = this.s.lock ? this.s.c : o.c || this.s.c, [X, Y] = this.T([x, y]);
    this.items.push({ k: 'd', x: X, y: Y, r: r * Math.max(0.6, Math.sqrt(this.s.m[0])), c, still: this.s.still, L: 5 }); return this;
  }
  // Paper mask: hides what is behind an object, so nearer things overlap farther ones.
  mask(pts, c = 'paper') { this.items.push({ k: 'm', p: pts.map(p => this.T(p)), c, still: this.s.still, L: 0 }); return this; }
  black(pts) { const c = this.s.lock ? this.s.c : 'ink'; this.items.push({ k: 'm', p: pts.map(p => this.T(p)), c, still: this.s.still, L: 60 }); return this; }
  text(x, y, t, o = {}) {
    const [X, Y] = this.T([x, y]);
    this.items.push({ k: 't', x: X, y: Y, t, size: o.size || 15, c: o.c || 'ink', a: o.a || 'middle', b: o.b, still: o.still ?? this.s.still, L: 40 }); return this;
  }
  // A label with a leader line pointing at something.
  note(tx, ty, t, x, y, o = {}) {
    const c = o.c || 'ink', dx = x - tx, dy = y - ty, l = Math.hypot(dx, dy) || 1, off = Math.abs(dx) > Math.abs(dy) * 1.2 ? t.length * 3.9 + 8 : 17;
    if (l > off + 12) this.line([[tx + (dx / l) * off, ty - 5 + (dy / l) * off], [x - (dx / l) * 5, y - (dy / l) * 5]], { c, pen: 1.1, wob: 0.6, taper: 'none' });
    this.dot(x, y, 2.4, { c });
    return this.text(tx, ty, t, { ...o, c });
  }
  arrow(x0, y0, x1, y1, o = {}) {
    const a = Math.atan2(y1 - y0, x1 - x0), s = o.head || 9, q = { taper: 'none', ...o };
    this.seg(x0, y0, x1, y1, q);
    return this.line([[x1 - s * Math.cos(a - 0.5), y1 - s * Math.sin(a - 0.5)], [x1, y1], [x1 - s * Math.cos(a + 0.5), y1 - s * Math.sin(a + 0.5)]], q);
  }
}

// ---- painting ----
// The two edges of a stroke: left side forwards, right side backwards.
function sides(p) {
  const L = [], R = [], n = p.length;
  for (let i = 0; i < n; i++) {
    const q = p[i], a = p[Math.max(0, i - 1)], b = p[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = (-(b[1] - a[1]) / l) * q[2] / 2, y = ((b[0] - a[0]) / l) * q[2] / 2;
    L.push([q[0] + x, q[1] + y]); R.push([q[0] - x, q[1] - y]);
  }
  return [L, R.reverse()];
}
export function paintItem(g, it, upto = 1, col = COLORS) {
  const c = col[it.c] || it.c;
  if (it.k === 's') {
    const p = it.p, n = (p.length - 1) * upto, e = Math.min(p.length - 1, Math.ceil(n));
    if (it.dash) {
      g.strokeStyle = c; g.lineCap = 'round'; g.lineJoin = 'round';
      g.setLineDash([it.dash, it.dash]); g.lineWidth = p[1][2]; g.beginPath(); g.moveTo(p[0][0], p[0][1]);
      for (let i = 1; i <= e; i++) g.lineTo(p[i][0], p[i][1]);
      g.stroke(); g.setLineDash([]); return p[e];
    }
    const q = p.slice(0, e + 1);
    if (e > 0 && e > n) { const t = n - (e - 1), A = p[e - 1], B = p[e]; q[e] = [lerp(A[0], B[0], t), lerp(A[1], B[1], t), B[2]]; }
    if (q.length < 2) return p[0];
    const [L, R] = sides(q); g.fillStyle = c; g.beginPath();
    L.forEach((v, i) => (i ? g.lineTo(v[0], v[1]) : g.moveTo(v[0], v[1]))); R.forEach(v => g.lineTo(v[0], v[1])); g.closePath(); g.fill('nonzero');
    for (const v of [q[0], q[q.length - 1]]) if (v[2] > 1.4) { g.beginPath(); g.arc(v[0], v[1], v[2] / 2, 0, 7); g.fill(); }
    return q[q.length - 1];
  }
  g.fillStyle = c;
  if (it.k === 'd') { g.beginPath(); g.arc(it.x, it.y, it.r, 0, 7); g.fill(); return [it.x, it.y]; }
  if (it.k === 'm') {
    g.globalAlpha = it.c === 'paper' ? 1 : upto; g.beginPath();
    it.p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.closePath(); g.fill(); g.globalAlpha = 1;
    return it.c === 'paper' ? null : it.p[Math.floor((it.p.length - 1) * upto)];
  }
  g.globalAlpha = upto; g.font = `${it.b ? 700 : 500} ${it.size}px "Shantell Sans Variable", sans-serif`;
  g.textAlign = { middle: 'center', start: 'left', end: 'right' }[it.a]; g.fillText(it.t, it.x, it.y); g.globalAlpha = 1;
  return null;
}
export function paintAll(g, items, col) { for (const it of items) paintItem(g, it, 1, col); }

const f1 = v => Math.round(v * 10) / 10;
const esc = s => String(s).replace(/[&<>]/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[m]));
const path = p => 'M' + p.map(q => f1(q[0]) + ' ' + f1(q[1])).join('L');
export function toSVG(items, w, h) {
  let o = '';
  for (const it of items) {
    const c = COLORS[it.c] || it.c;
    if (it.k === 's' && it.dash) o += `<path d="${path(it.p)}" fill="none" stroke="${c}" stroke-width="${f1(it.p[1][2])}" stroke-dasharray="${it.dash}"/>`;
    else if (it.k === 's') {
      const [L, R] = sides(it.p);
      o += `<path d="${path([...L, ...R])}Z" fill="${c}"/>`;
    } else if (it.k === 'd') o += `<circle cx="${f1(it.x)}" cy="${f1(it.y)}" r="${f1(it.r)}" fill="${c}"/>`;
    else if (it.k === 'm') o += `<path d="${path(it.p)}Z" fill="${c}"/>`;
    else o += `<text x="${f1(it.x)}" y="${f1(it.y)}" font-size="${it.size}" text-anchor="${it.a}" fill="${c}" font-weight="${it.b ? 700 : 500}">${esc(it.t)}</text>`;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" font-family="'Shantell Sans Variable',sans-serif">${o}</svg>`;
}
