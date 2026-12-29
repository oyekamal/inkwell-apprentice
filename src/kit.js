// The subject kit: textures, plants, animals and buildings, all made of pen strokes.
import { clamp, lerp, smooth, spline, ellipsePts, inPoly, rng, bbox } from './ink.js';
import { polyField, hatch, crosshatch, dots, stipple, contour } from './form.js';

export const blob = (cx, cy, rx, ry = rx, k = 0, n = 10, seed = 1) => { const r = rng(seed); return spline(Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, q = 1 + (r() - 0.5) * k; return [cx + Math.cos(a) * rx * q, cy + Math.sin(a) * ry * q]; }), true); };
export const rectPoly = (x, y, w, h) => [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
export const swatch = (d, x, y, w, h, t, fn) => { d.guide(() => d.rect(x, y, w, h)); fn && fn(polyField(rectPoly(x, y, w, h), 0), x, y, w, h); if (t) d.text(x + w / 2, y + h + 20, t); };

// ---------- textures (fill a w×h panel at x,y) ----------
export function bricks(d, x, y, w, h, o = {}) {
  const bh = o.bh || 20, bw = o.bw || 46, g = 3, tone = o.tone || (() => 0.7);
  for (let j = 0, v = y; v < y + h - 6; v += bh, j++) for (let u = x - (j % 2 ? bw / 2 : 0); u < x + w; u += bw) {
    const a = Math.max(x, u) + g / 2, b = Math.min(x + w, u + bw) - g / 2, t = v + g / 2, q = Math.min(y + h, v + bh) - g / 2; if (b - a < 7) continue;
    const k = tone((a + b) / 2, (t + q) / 2); if (o.lost && d.r() < o.lost * k) continue;
    const c = () => d.rand(-1.1, 1.1);
    d.line([[a + c(), t + c()], [b + c(), t + c()]], { pen: 1 }); d.line([[b, t], [b + c(), q], [a + c(), q + c()]], { pen: 1.7 }); d.line([[a, q], [a + c(), t]], { pen: 0.9 });
    const m = d.r();
    if (m < 1.15 - k) hatch(d, polyField(rectPoly(a, t, b - a, q - t), 0), { gap: lerp(2.6, 4.6, k), angle: m < 0.3 ? -0.2 : -0.9, pen: { pen: 0.9 } });
    else for (let i = 0; i < 4; i++) d.dot(d.rand(a + 3, b - 3), d.rand(t + 3, q - 3), 0.8);
  }
}
export function wood(d, x, y, w, h, o = {}) {
  const n = o.planks || 3, pw = w / n;
  for (let i = 0; i < n; i++) {
    const a = x + i * pw + 1.5, b = a + pw - 3, kx = d.rand(a + pw * 0.35, b - pw * 0.35), ky = d.rand(y + h * 0.25, y + h * 0.75), kr = pw * 0.09;
    d.line([[a, y], [a, y + h]], { pen: 1.1 }); d.line([[b, y], [b, y + h]], { pen: 2.3 });
    for (let u = a + 4; u < b - 2; u += d.rand(3.6, 6)) {
      const s = u < kx ? -1 : 1; let run = [];
      for (let v = y + 1; v <= y + h - 1; v += 6) {
        const e = Math.exp(-(((v - ky) / (h * 0.1)) ** 2)), q = clamp(1 - Math.abs(u - kx) / (pw * 0.5));
        run.push([clamp(u + s * e * kr * 2.4 * q + Math.sin(v * 0.02 + i * 3 + u * 0.03) * 1.6, a + 2, b - 2), v]);
        if (d.r() < 0.045) { if (run.length > 2) d.line(run, { pen: 1, taper: 'both' }); run = []; v += 5; }
      }
      if (run.length > 2) d.line(run, { pen: d.rand(0.8, 1.4) });
    }
    d.ellipse(kx, ky, kr, kr * 1.7, { pen: 1.4 }); d.ellipse(kx, ky, kr * 0.45, kr * 0.8, { pen: 1.6, turns: 2 });
  }
}
export function stone(d, x, y, w, h, o = {}) {
  const r = rng(o.seed || 4), rows = o.rows || 3, rh = h / rows;
  for (let j = 0; j < rows; j++) {
    let u = x + (j % 2 ? -rh * 0.4 : 0);
    while (u < x + w - 8) {
      const q = rh * (0.9 + r() * 0.9), a = Math.max(x, u), b = Math.min(x + w, u + q), t = y + j * rh; u += q; if (b - a < 12) continue;
      const p = spline([[0.12, 0.1], [0.55, 0.05 + r() * 0.05], [0.93, 0.12], [0.97, 0.55], [0.9, 0.93], [0.45, 0.97 - r() * 0.05], [0.06, 0.88], [0.03, 0.45]].map(([m, n]) => [a + m * (b - a), t + n * rh]), true);
      const F = polyField(p, (X, Y) => 0.25 + 0.9 * (1 - (0.5 * (X - a)) / (b - a) - (0.65 * (Y - t)) / rh) + 0.12);
      hatch(d, F, { gap: 4, below: 0.62, pen: { pen: 0.9 } }); hatch(d, F, { gap: 5, angle: 0.25, below: 0.44, pen: { pen: 0.9 } }); stipple(d, F, { near: 5, far: 13, below: 0.95, r: 0.85 });
      d.line(p, { pen: 1.8 });
    }
  }
}
export function fur(d, F, dir, o = {}) {
  const L = o.len || 20, p = dots(F, { near: o.near || 5, far: o.far || 14, below: o.below ?? 0.9, seed: o.seed || 2 }).sort((a, b) => a[1] - b[1]);
  for (const [x, y, t] of p) { const a = dir(x, y) + d.rand(-0.22, 0.22), l = L * d.rand(0.7, 1.2), b = d.rand(0.12, 0.35) * (o.curl ?? 1); d.line(spline([[x, y], [x + Math.cos(a) * l * 0.5, y + Math.sin(a) * l * 0.5], [x + Math.cos(a + b) * l, y + Math.sin(a + b) * l]]), { pen: (o.pen || 1.3) * lerp(1.25, 0.8, t), taper: 'end', wob: 0.2 }); }
}
export function feather(d, x, y, L, ang = -0.5, o = {}) {
  const wd = o.wide || 0.16, c = Math.cos(ang), s = Math.sin(ang), P = (u, v) => [x + (u * c - (v + bend(u)) * s) * L, y + (u * s + (v + bend(u)) * c) * L], bend = u => 0.1 * Math.sin(u * 2.6);
  const wid = (u, k) => wd * Math.pow(Math.sin(clamp((u - 0.16) / 0.86) * Math.PI), 0.55) * (k > 0 ? 1 : 0.72);
  d.line(Array.from({ length: 30 }, (_, i) => P(i / 29, 0)), { pen: 2.4, taper: 'end' });
  for (const k of [-1, 1]) {
    let split = 0;
    for (let u = 0.17; u < 0.985; u += (o.gap || 3.4) / L) {
      if (d.r() < 0.035) split = 3; if (split-- > 0) continue;
      const w = wid(u, k), t = Math.min(1, u + 0.12); if (w < 0.004) continue;
      d.line(spline([P(u, 0), P(lerp(u, t, 0.45), k * w * 0.55), P(t, k * w)]), { pen: d.rand(0.8, 1.3), taper: 'end', wob: 0.2 });
    }
  }
  for (let i = 0; i < 7; i++) { const u = 0.13 + d.rand(0, 0.07), k = i % 2 ? 1 : -1; d.line(spline([P(u, 0), P(u + 0.02, k * 0.05), P(u - 0.02, k * 0.1)]), { pen: 0.9, taper: 'end' }); }
}
export function tumbler(d, x, y, k = 1, o = {}) {
  d.at(x, y, k, () => {
    const top = 0, bot = 230, R = 74, r = 58, e = 0.2, lv = 80, X = v => lerp(R, r, v / bot);
    d.ellipse(0, top, R, R * e, { pen: 1.6 }); d.ellipse(0, top, R - 5, R * e - 3, { pen: 0.9 });
    d.seg(-R, top, -r, bot, { pen: 1.8 }); d.seg(R, top, r, bot, { pen: 3 }); d.arc(0, bot, r, r * e, 0, Math.PI, { pen: 3 });
    d.arc(0, bot - 16, r - 6, r * e - 2, 0, Math.PI * 2, { pen: 1.1 });
    d.ellipse(0, lv, X(lv) - 3, X(lv) * e, { pen: 1.5 });
    if (o.outline) return;
    const strip = (u0, u1, v0, v1) => { const p = []; for (let i = 0; i <= 8; i++) { const v = lerp(v0, v1, i / 8); p.push([lerp(-1, 1, u0) * X(v), v + Math.sqrt(Math.max(0, 1 - lerp(-1, 1, u0) ** 2)) * X(v) * e]); } for (let i = 8; i >= 0; i--) { const v = lerp(v0, v1, i / 8); p.push([lerp(-1, 1, u1) * X(v), v + Math.sqrt(Math.max(0, 1 - lerp(-1, 1, u1) ** 2)) * X(v) * e]); } return p; };
    d.black(strip(0.93, 0.975, lv + 4, bot - 18)); d.black(strip(0.05, 0.075, lv + 10, bot - 22));
    hatch(d, polyField(strip(0.72, 0.93, lv + 3, bot - 16), 0), { angle: 1.5, gap: 3.6, pen: { pen: 1 } });
    hatch(d, polyField(strip(0.08, 0.2, lv + 6, bot - 20), 0), { angle: 1.62, gap: 4.4, pen: { pen: 1 } });
    hatch(d, polyField(strip(0.8, 0.95, 6, lv - 4), 0), { angle: 1.5, gap: 5.5, pen: { pen: 0.9 } });
    hatch(d, polyField(ellipsePts(0, bot - 8, r - 5, r * e + 3), (a, b) => (b > bot - 6 ? 0 : 1)), { angle: 0.1, gap: 3, pen: { pen: 1.1 } });
    contour(d, { ...polyField(ellipsePts(0, lv, X(lv) - 5, X(lv) * e - 2), a => (a > 5 ? 0.3 : a < -44 ? 0.3 : 1)) }, { near: 3, far: 4 });
    d.line(spline([[X(bot) + 2, bot + 6], [130, bot - 12], [190, bot - 30]]), { pen: 1 });
    hatch(d, polyField([[-r + 8, bot + 9], [0, bot + 15], [r, bot + 4], [196, bot - 36], [150, bot - 36], [r + 2, bot - 14]], a => (a > 92 && a < 120 ? 1 : 0.2)), { angle: -0.28, gap: 4, pen: { pen: 1 } });
  });
}
export function chrome(d, x, y, R) {
  // a polished ball: hard-edged bands, black horizon, clean white window
  const L = (yy, bow) => Array.from({ length: 25 }, (_, i) => { const u = lerp(-1, 1, i / 24), hw = Math.sqrt(Math.max(0, 1 - yy * yy)); return [x + u * hw * R, y + (yy + bow * (1 - u * u)) * R]; });
  d.black([...L(0.02, 0.1), ...L(0.2, 0.22).reverse()]);
  const band = (a, ab, b, bb) => [...L(a, ab), ...L(b, bb).reverse()];
  hatch(d, polyField(band(-0.35, -0.1, 0, 0.06), 0), { angle: 1.57, gap: 4.2, pen: { pen: 1 } });
  hatch(d, polyField(band(-0.85, -0.05, -0.55, -0.1), a => (a > x - R * 0.15 ? 0 : 1)), { angle: 0.1, gap: 5, pen: { pen: 0.9 } });
  contour(d, { ...polyField(band(0.42, 0.28, 0.8, 0.19), 0.35), dir: X => { const t = (X - x) / R; return [1, -t * 0.55]; } }, { near: 4, far: 5 });
  d.mask(spline([[x - R * 0.52, y - R * 0.62], [x - R * 0.2, y - R * 0.76], [x - R * 0.18, y - R * 0.42], [x - R * 0.56, y - R * 0.3]].concat([[x - R * 0.52, y - R * 0.62]])));
  d.poly([[x - R * 0.52, y - R * 0.62], [x - R * 0.2, y - R * 0.76], [x - R * 0.18, y - R * 0.42], [x - R * 0.56, y - R * 0.3]], { pen: 1.2 });
  d.ellipse(x, y, R, R, { pen: 2 });
}
export function ripples(d, x, y, w, h, o = {}) {
  for (let v = 0; v < h; ) {
    const t = v / h, gap = lerp(3.5, 15, t * t * 0.4 + t * 0.6), amp = lerp(0.5, 4.5, t), wl = lerp(22, 80, t);
    let u = x + d.rand(0, wl);
    while (u < x + w) {
      const l = wl * d.rand(0.6, 2.1), e = Math.min(x + w, u + l), open = o.gapAt ? o.gapAt(u, y + v) : 0;
      if (e - u > 10 && d.r() > open) d.line(Array.from({ length: 12 }, (_, i) => { const q = lerp(u, e, i / 11); return [q, y + v + Math.sin((q / wl) * 6.28 + v) * amp]; }), { pen: lerp(0.9, 2, t) * d.rand(0.8, 1.2) });
      u = e + wl * d.rand(0.2, 1.3);
    }
    v += gap;
  }
}
export function grass(d, x, y, w, n = 30, H = 34, o = {}) { for (let i = 0; i < n; i++) { const a = x + (i / n) * w + d.rand(-6, 6), dy = d.rand(-0.35, 0.35) * H, l = H * d.rand(0.45, 1.1), b = d.rand(-0.5, 0.5) * l; d.line(spline([[a, y + dy], [a + b * 0.25, y + dy - l * 0.55], [a + b, y + dy - l]]), { pen: o.pen || 1.5, taper: 'end' }); } }

// ---------- plants ----------
export function leafShape(x, y, L, a, wd = 0.2, bend = 0.09) {
  const c = Math.cos(a), s = Math.sin(a), P = (u, v) => { const q = v + bend * Math.sin(u * Math.PI); return [x + (u * c - q * s) * L, y + (u * s + q * c) * L]; };
  const w = u => wd * Math.pow(Math.sin(Math.PI * Math.pow(clamp(u), 0.72)), 0.95) * (1.08 - 0.25 * u), N = 26, side = k => Array.from({ length: N }, (_, i) => P(i / (N - 1), k * w(i / (N - 1))));
  return { P, w, up: side(-1), dn: side(1), poly: [...side(-1), ...side(1).reverse()], wd, L };
}
export function leaf(d, x, y, L, a, o = {}) {
  const S = leafShape(x, y, L, a, o.wd, o.bend); if (!o.noMask) d.mask(S.poly);
  d.line(S.up, { pen: 1.3 }); d.line(S.dn, { pen: 2.3 }); d.line(Array.from({ length: 16 }, (_, i) => S.P(i / 15, 0)), { pen: 1.8, taper: 'end' });
  if (o.plain) return S;
  for (let u = 0.09; u < 0.84; u += 0.105) for (const k of [-1, 1]) d.line(spline([S.P(u, 0), S.P(u + 0.05, k * S.w(u + 0.05) * 0.5), S.P(u + 0.115, k * S.w(u + 0.115) * 0.93)]), { pen: 1.1, taper: 'end' });
  if (o.shade !== false) for (let u = 0.05; u < 0.92; u += (o.gap || 3.6) / L) {
    d.line([S.P(u, 0.006), S.P(u + 0.045, S.w(u + 0.045) * d.rand(0.5, 0.92))], { pen: 0.85, taper: 'end', wob: 0.3 });
    if (d.r() < 0.55) d.line([S.P(u, -0.006), S.P(u + 0.03, -S.w(u + 0.03) * d.rand(0.15, 0.4))], { pen: 0.8, taper: 'end', wob: 0.3 });
  }
  return S;
}
export function daisy(d, x, y, R, o = {}) {
  const sq = o.squash ?? 0.62, rot = o.rot || 0, n = o.n || 15, c = Math.cos(rot), s = Math.sin(rot), Q = (a, r) => { const u = Math.cos(a) * r, v = Math.sin(a) * r * sq; return [x + u * c - v * s, y + u * s + v * c]; }, ph = o.ph || 0.1;
  const petal = (i, back) => {
    const a = ph + ((i + (back ? 0.5 : 0)) / n) * Math.PI * 2, w = (Math.PI / n) * 0.92, L = R * (back ? 1.02 : 1) * (0.92 + 0.13 * Math.sin(i * 7.3));
    const p = spline([Q(a - w * 0.35, R * 0.24), Q(a - w * 0.95, L * 0.62), Q(a - w * 0.62, L * 0.94), Q(a - w * 0.12, L * 0.985), Q(a + w * 0.3, L), Q(a + w * 0.95, L * 0.7), Q(a + w * 0.35, R * 0.24)]);
    d.mask(p); d.line(p, { pen: back ? 1.1 : 1.7 });
    if (o.plain) return;
    for (let k = 0; k < (back ? 5 : 4); k++) { const b = a + w * lerp(-0.45, 0.45, k / (back ? 4 : 3)); d.line([Q(b, R * 0.28), Q(b + d.rand(-0.01, 0.01), R * (back ? d.rand(0.55, 0.85) : d.rand(0.42, 0.62)))], { pen: 0.9, taper: 'end', wob: 0.3 }); }
    for (let k = 0; k < 2; k++) { const b = a + w * (k ? 0.25 : -0.2); d.line([Q(b, L * 0.93), Q(b, L * d.rand(0.72, 0.8))], { pen: 0.8, taper: 'end', wob: 0.2 }); }
  };
  for (let i = 0; i < n; i++) petal(i, true); for (let i = 0; i < n; i++) petal(i, false);
  const r = R * 0.27, cy = y - R * 0.05, disc = ellipsePts(x, cy, r, r * (sq + 0.14), rot); d.mask(disc); d.line(disc, { pen: 1.7 });
  if (!o.plain) stipple(d, polyField(disc, (X, Y) => 0.12 + 0.75 * clamp(1 - Math.hypot(X - x + r * 0.45, Y - cy + r * 0.4) / (r * 1.6)) * 1.1), { near: 2.6, far: 7.5, r: 1.15 });
}
// Leafy masses: small scalloped marks, thick in shadow and rare in the light.
export const bumps = (d, x, y, k = 1, o = {}) => { const n = 2 + Math.floor(d.r() * 2), a = o.a ?? d.rand(0, 6.28), p = [[x, y]]; let q = a; for (let i = 0; i < n; i++) { const [u, v] = p[p.length - 1], l = 6.5 * k * d.rand(0.75, 1.2); p.push([u + Math.cos(q - 0.9) * l * 0.6, v + Math.sin(q - 0.9) * l * 0.6], [u + Math.cos(q) * l, v + Math.sin(q) * l]); q += d.rand(0.5, 1.2); } d.line(spline(p, false, 3), { pen: 1.2, wob: 0, gap: 2.5, ...o.pen }); };
export function foliage(d, B, o = {}) {
  const L = o.light || [-0.55, -0.75], k = o.k || 1;
  const tone = (x, y) => { let t = 1, z = -9; for (const [bx, by, r] of B) { const u = (x - bx) / r, v = (y - by) / (r * 0.86), q = 1 - u * u - v * v; if (q > 0) { const h = Math.sqrt(q) * r + by * 0.25; if (h > z) { z = h; t = clamp(0.4 + 0.62 * (u * L[0] + v * L[1]) + 0.2 * Math.sqrt(q)); } } } return z > -9 ? t : 1; };
  const x0 = Math.min(...B.map(b => b[0] - b[2])), y0 = Math.min(...B.map(b => b[1] - b[2])), x1 = Math.max(...B.map(b => b[0] + b[2])), y1 = Math.max(...B.map(b => b[1] + b[2]));
  for (const [x, y, r] of B) d.mask(blob(x, y, r * 0.97, r * 0.84));
  const F = { box: [x0, y0, x1, y1], tone, id: () => 1, depth: () => 0, dir: () => [1, 0] };
  if (o.under !== false) hatch(d, F, { gap: 3.8, below: 0.42, angle: -0.8, pen: { pen: 1.1 } }), hatch(d, F, { gap: 4.6, below: 0.2, angle: 0.3, pen: { pen: 1 } });
  for (const [x, y] of dots(F, { near: 4.6 * k, far: 21 * k, below: 0.84, seed: o.seed || 3 })) bumps(d, x, y, k);
  for (const [bx, by, r] of B) for (let a = 0; a < 6.28; a += (7.5 * k) / r) { const x = bx + Math.cos(a) * r, y = by + Math.sin(a) * r * 0.86; if (B.some(([u, v, q]) => ((x - u) / q) ** 2 + ((y - v) / (q * 0.86)) ** 2 < 0.94) || d.r() < 0.12) continue; bumps(d, x, y, k, { a: a + 1.2, pen: { pen: Math.sin(a) > 0 ? 1.8 : 1.1 } }); }
}
export function trunk(d, x, y, h, w, o = {}) {
  const l = spline([[x - w * 1.5, y], [x - w * 0.6, y - h * 0.12], [x - w * 0.45, y - h * 0.6], [x - w * 0.95, y - h]]), r = spline([[x + w * 1.6, y + 2], [x + w * 0.6, y - h * 0.13], [x + w * 0.5, y - h * 0.6], [x + w * 1.05, y - h]]), p = [...l, ...r.slice().reverse()];
  d.mask(p); d.line(l, { pen: 1.4 }); d.line(r, { pen: 2.6 });
  const F = { ...polyField(p, X => 0.78 - 0.62 * clamp((X - x + w * 0.6) / (w * 1.2))), dir: () => [0.06, 1] };
  contour(d, F, { near: 3, far: 7, below: 0.72 }); if (w > 9) hatch(d, F, { angle: 0.15, gap: 4.5, below: 0.35, pen: { pen: 0.9 } });
}
export function tree(d, x, y, k = 1, o = {}) {
  d.at(x, y, k, () => {
    d.line(spline([[-58, 2], [-20, 5], [40, 4], [110, 1]]), { pen: 1 }); hatch(d, polyField(ellipsePts(48, 5, 78, 9), 0.3), { angle: -0.12, gap: 4, pen: { pen: 1 } });
    trunk(d, 0, 0, 120, 13);
    d.line(spline([[-4, -88], [-26, -120], [-44, -138]]), { pen: 5, taper: 'end' }); d.line(spline([[5, -92], [26, -122], [46, -136]]), { pen: 5, taper: 'end' });
    foliage(d, o.blobs || [[-62, -150, 40], [58, -152, 42], [-34, -196, 46], [32, -202, 48], [0, -158, 44], [2, -240, 38]], { seed: o.seed });
  });
}
export function pine(d, x, y, h, o = {}) {
  const w = h * 0.24, n = Math.max(7, Math.round(h / 9)); d.seg(x, y + h * 0.06, x, y - h, { pen: h > 90 ? 2.2 : 1.3 });
  for (let i = 0; i < n; i++) { const t = i / n, v = y - h * (0.97 - t * 0.95), r = w * (0.1 + t) * d.rand(0.8, 1.15); for (const k of [-1, 1]) { const m = 2 + Math.round(t * 3); for (let j = 0; j < m; j++) { const q = r * ((j + 1) / m); d.line(spline([[x + k * q * 0.25, v], [x + k * q * 0.6, v + h * 0.018 + q * 0.1], [x + k * q, v + h * 0.012 + q * 0.32]]), { pen: (o.pen || (h > 90 ? 1.6 : 1)) * (k > 0 ? 1.35 : 0.9), taper: 'end' }); } } }
}

// ---------- land ----------
export function ridge(d, y, amp, o = {}) {
  const r = rng((o.seed || 1) * 97 + 13), X0 = o.x0 ?? 40, X1 = o.x1 ?? 760, n = o.n || 9, pts = Array.from({ length: n + 1 }, (_, i) => [lerp(X0, X1, i / n) + (i && i < n ? (r() - 0.5) * ((X1 - X0) / n) * 0.7 : 0), y - amp * (i % 2 ? 0.45 + r() * 0.75 : r() * 0.35)]), p = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < 7; j++) { const t = j / 7; p.push([lerp(pts[i][0], pts[i + 1][0], t), lerp(pts[i][1], pts[i + 1][1], t) + (j ? (r() - 0.5) * amp * (o.rough ?? 0.1) : 0)]); } p.push(pts[n]);
  d.mask([...p, [X1, y + 300 > 530 ? 530 : y + 300], [X0, y + 300 > 530 ? 530 : y + 300]]); d.line(p, { pen: o.pen || 1.6, wob: 0.4 });
  if (o.shade) pts.forEach(([x, v], i) => { if (!(i % 2) || i === n) return; const b = pts[i + 1]; for (let q = 0.02; q < 1; q += o.gap || 0.07) { const sx = lerp(x, b[0], q), sy = lerp(v, b[1], q), l = amp * o.shade * (1 - q * 0.55) * d.rand(0.6, 1.1); d.line([[sx, sy + 2], [sx - l * 0.34, sy + l]], { pen: (o.pen || 1.6) * 0.62, taper: 'end' }); } });
  return p;
}
export function cloud(d, x, y, k = 1) { d.at(x, y, k, () => { for (const [a, b, r, s, e] of [[-52, 0, 20, 2.2, 4.7], [-24, -14, 26, 3.4, 5.6], [16, -18, 30, 3.7, 6], [54, -2, 22, 4.4, 7.2]]) d.arc(a, b, r, r * 0.86, s, e, { pen: 1.4 }); for (let i = 0; i < 4; i++) d.seg(-60 + i * 11, 20 + i * 5, 62 - i * 14, 20 + i * 5, { pen: 1 }); }); }

// ---------- perspective ----------
// A simple camera on a tripod: P(x, y, z) → screen. z is distance ahead.
export const camera = (vx, vy, f = 420, eye = 1.6) => (x, y, z) => [vx + (x * f) / z, vy + ((eye - y) * f) / z];
export function street(d, o = {}) {
  const P = camera(o.vx ?? 400, o.vy ?? 235, 400), q = (a, b) => d.line([P(...a), P(...b)], b[3]), only = o.only || 9;
  const L = (a, b, pen = 1.6) => d.line([P(...a), P(...b)], { pen });
  if (only > 0) { L([-1.5, 0, 1.75], [-1.5, 0, 60], 2); L([1.5, 0, 1.75], [1.5, 0, 60], 2); L([-2.2, 0.0, 2.4], [-2.2, 0, 60], 1.2); L([2.2, 0, 2.4], [2.2, 0, 60], 1.2); for (let z = 1.9; z < 34; z *= 1.32) L([0, 0, z], [0, 0, z * 1.14], 1.8); }
  const house = (sd, z0, z1, h, roof, win) => {
    const x = 2.7 * sd, X = 6 * sd, w = [P(x, 0, z0), P(x, h, z0), P(x, h, z1), P(x, 0, z1)], fr = [P(x, 0, z0), P(x, h, z0), P(X, h, z0), P(X, 0, z0)], ap = P((x + X) / 2, h + roof, z0), ap2 = P((x + X) / 2, h + roof, z1), rf = [P(x, h, z0), ap, ap2, P(x, h, z1)];
    d.mask([...fr.slice(0, 2), ap, ...fr.slice(2)]); d.mask(w); d.mask(rf);
    d.poly(w, { pen: 1.8 }); d.line([fr[1], ap], { pen: 2 }); d.line([ap, ap2, w[2]], { pen: 1.8 }); d.line([fr[2], ap], { pen: 1.6 }); d.line([fr[1], fr[2]], { pen: 1.2 });
    if (only > 2) {
      const n = Math.max(1, Math.round((z1 - z0) / 1.5));
      for (let i = 0; i < n; i++) for (let s = 0; s < (h > 3.2 ? 2 : 1); s++) { const a = lerp(z0, z1, (i + 0.28) / n), b = lerp(z0, z1, (i + 0.72) / n), y0 = 1 + s * 1.75, y1 = y0 + 1.05, p = [P(x, y0, a), P(x, y1, a), P(x, y1, b), P(x, y0, b)]; hatch(d, polyField(p, 0), { gap: 2.8, angle: -0.8, pen: { pen: 1 }, min: 1 }); d.poly(p, { pen: 1.5 }); }
      for (let u = 0.12; u < 1; u += 0.14) d.line([[lerp(rf[0][0], rf[1][0], u), lerp(rf[0][1], rf[1][1], u)], [lerp(rf[3][0], rf[2][0], u), lerp(rf[3][1], rf[2][1], u)]], { pen: 0.9 });
    }
    if (only > 3) { if (sd > 0) hatch(d, polyField(w, 0.2), { gap: 5, angle: 1.35, pen: { pen: 0.9 } }); hatch(d, polyField([fr[0], fr[1], ap, fr[2], fr[3]].map(p => [clamp(p[0], -20, 820), clamp(p[1], -20, 560)]), 0.3), { gap: sd > 0 ? 5 : 9, angle: -0.8, pen: { pen: 0.9 } }); }
  };
  if (only > 1) { for (const [a, b, h, r] of [[15, 24, 3.2, 1.4], [9.6, 14, 4.6, 1.5], [6, 9, 3, 1.4], [3.7, 5.6, 4.3, 1.3]]) { house(-1, a, b, h, r); house(1, a * 1.04, b * 1.04, h === 3 ? 4.4 : 3.1, r); } }
  if (only > 3) { for (const z of [22, 12, 7, 4.2]) { const x = -1.95, a = P(x, 0, z), b = P(x, 3.1, z); d.line([a, b], { pen: Math.max(1.2, 14 / z) }); const s = 40 / z; d.line(spline([b, [b[0] + s, b[1] - s], [b[0] + s * 2.4, b[1] - s * 0.3]]), { pen: Math.max(1, 9 / z) }); d.mask(ellipsePts(b[0] + s * 2.4, b[1] + s * 0.6, s * 0.7, s * 0.9)); d.ellipse(b[0] + s * 2.4, b[1] + s * 0.6, s * 0.7, s * 0.9, { pen: 1.4 }); } }
}

// ---------- animals ----------
export function owl(d, o = {}) {
  const lvl = o.level || 9; // how many of the drawing stages to show
  const body = spline([[-6, -178], [44, -172], [84, -140], [98, -84], [98, -10], [90, 66], [62, 128], [22, 158], [-22, 158], [-62, 128], [-90, 66], [-98, -10], [-98, -84], [-84, -140], [-46, -172]], true);
  const wing = k => spline([[k * 88, -92], [k * 122, -36], [k * 128, 40], [k * 106, 112], [k * 76, 158], [k * 68, 96], [k * 66, 20], [k * 74, -48]], true);
  const tuft = k => spline([[k * 30, -166], [k * 62, -190], [k * 90, -218], [k * 88, -180], [k * 82, -140]]);
  if (lvl >= 1 && !o.face) {
    for (const k of [-1, 1]) { d.mask(tuft(k)); d.line(tuft(k), { pen: 2 }); }
    d.mask(body); d.line(body, { pen: 2 });
  }
  if (lvl >= 3 && !o.face) { // breast: rows of little U-shaped feathers
    for (let r = 0; r < 14; r++) { const y0 = -58 + r * 15,  hw = 72 * Math.sqrt(clamp(1 - ((y0 - 30) / 150) ** 2)); const n = Math.max(2, Math.round((hw * 2) / 17)); for (let i = 0; i <= n; i++) { const x = lerp(-hw, hw, i / n) + (r % 2 ? 6 : -2), y = y0 + 9 * (1 - (x / 74) ** 2), s = 7.5; if (!inPoly(body, x, y + 9) || Math.abs(x) > 72) continue; const sh = clamp((x + 60) / 130); d.arc(x, y, s, 9, 0.25, 2.9, { pen: lerp(1, 1.9, sh) }); d.seg(x, y + 1, x, y + 7, { pen: lerp(0.9, 1.7, sh) }); if (sh > 0.45) { d.seg(x - 3, y + 1, x - 2.6, y + 6, { pen: 1 }); d.seg(x + 3, y + 1, x + 2.6, y + 6, { pen: 1 }); } } }
  }
  if (lvl >= 2 && !o.face) for (const k of [-1, 1]) { d.mask(wing(k)); d.line(wing(k), { pen: 2.2 }); }
  if (lvl >= 4 && !o.face) for (const k of [-1, 1]) {
    const w = wing(k), F = polyField(w, 0.5);
    for (let r = 0; r < 5; r++) for (let i = 0; i < 3; i++) { const x = k * (82 + i * 15 + r * 1.4), y = -66 + r * 21 + i * 7; if (inPoly(w, x, y + 6)) { d.arc(x, y, 9, 13, 0.1, 3.04, { pen: 1.6 }); for (const q of [-4, 0, 4]) d.seg(x + q, y + 1, x + q * 0.8, y + 9, { pen: 1 }); } }
    for (let i = 0; i < 5; i++) { const a = [k * (74 + i * 11), 34 + i * 3], b = [k * (76 + i * 7), 150 - i * 15]; d.line(spline([a, [k * (82 + i * 11), 84], b]), { pen: 1.8 }); }
    hatch(d, { ...F, tone: (x, y) => (y > 36 && inPoly(w, x, y) && Math.floor((Math.abs(x) + y * 0.1) / 11) % 2 ? 0 : 1) }, { angle: k > 0 ? 0.55 : 2.6, gap: 4, pen: { pen: 1 } });
  }
  // face
  if (lvl >= 1) for (const k of [-1, 1]) {
    const ex = k * 37, ey = -100;
    if (lvl >= 5) for (let a = 0; a < 6.28; a += 0.105) { const r0 = 26 + d.rand(0, 2), r1 = (a > 1.2 && a < 5 && k < 0) || !(a > 1.9 && a < 4.4) || k < 0 ? 43 : 36; d.line([[ex + Math.cos(a) * r0, ey + Math.sin(a) * r0], [ex + Math.cos(a + 0.1) * (r1 + d.rand(-4, 3)), ey + Math.sin(a + 0.1) * (r1 + d.rand(-4, 3))]], { pen: 1.1, taper: 'end' }); }
    d.mask(ellipsePts(ex, ey, 24, 24)); d.ellipse(ex, ey, 24, 24, { pen: 2.6 });
    if (lvl >= 2) d.ellipse(ex, ey, 14, 14, { pen: 1.4 });
    if (lvl >= 5) { d.black(ellipsePts(ex, ey, 14, 14)); d.mask(ellipsePts(ex - 5, ey - 5, 4.6, 4.6)); for (let a = 0; a < 6.28; a += 0.24) d.seg(ex + Math.cos(a) * 16, ey + Math.sin(a) * 16, ex + Math.cos(a) * 21, ey + Math.sin(a) * 21, { pen: 0.9 }); }
  }
  if (lvl >= 1) { const bk = spline([[-10, -92], [0, -98], [10, -92], [6, -74], [0, -62], [-6, -74]], true); d.mask(bk); d.line(bk, { pen: 2 }); if (lvl >= 5) { hatch(d, polyField(bk, x => (x > 0 ? 0 : 1)), { angle: 1.4, gap: 2.8, pen: { pen: 1.1 } }); } }
  if (lvl >= 5 && !o.face) { for (let i = 0; i < 26; i++) { const x = d.rand(-40, 40), y = d.rand(-168, -140); d.line([[x, y], [x * 1.05, y + d.rand(8, 13)]], { pen: 1.3, taper: 'end' }); } for (const k of [-1, 1]) for (let i = 0; i < 7; i++) d.line([[k * (48 + i * 5), -166 - i * 6], [k * (58 + i * 4), -152 - i * 2]], { pen: 1.4, taper: 'end' }); }
  if (lvl >= 4 && !o.face) { // branch and feet
    const top = spline([[-250, 166], [-120, 158], [0, 164], [130, 156], [262, 170]]), bot = spline([[-250, 196], [-110, 192], [10, 200], [140, 190], [262, 192]]), b = [...top, ...bot.slice().reverse()]; d.mask(b); d.line(top, { pen: 1.8 }); d.line(bot, { pen: 3 });
    contour(d, { ...polyField(b, (x, y) => 0.75 - clamp((y - 160) / 40) * 0.6), dir: x => [1, Math.sin(x * 0.03) * 0.12] }, { near: 3.2, far: 7.5, below: 0.72 });
    for (const k of [-1, 1]) for (const i of [-1, 0, 1]) { const p = blob(k * 30 + i * 12, 164, 6, 12); d.mask(p); d.line(p, { pen: 1.7 }); d.line([[k * 30 + i * 12, 172], [k * 30 + i * 12, 182]], { pen: 3, taper: 'end' }); }
  }
}
export function bird(d, o = {}) { // a small round sparrow, beak to the left; `level` shows more of the drawing
  const lvl = o.level || 9, body = spline([[-104, -40], [-84, -68], [-50, -74], [-18, -56], [30, -40], [84, -12], [120, 14], [96, 34], [50, 56], [0, 64], [-48, 50], [-80, 18], [-92, -14]], true), tail = [[94, 4], [212, 44], [206, 62], [88, 34]];
  d.mask(tail); d.poly(tail, { pen: 1.9 }); if (lvl > 1) for (let i = 1; i < 5; i++) d.line([[96, 4 + i * 6], [207, 45 + i * 3.4]], { pen: 1.2 });
  d.mask(body); d.line(body, { pen: 2 }); const bk = [[-101, -48], [-132, -36], [-98, -30]]; d.mask(bk); d.poly(bk, { pen: 1.9 });
  if (lvl > 1) { const w = spline([[-34, -26], [22, -28], [84, 2], [136, 30], [72, 34], [16, 28], [-22, 8]], true); d.mask(w); d.line(w, { pen: 2 }); for (let i = 0; i < 5; i++) d.line(spline([[-10 + i * 15, -18 + i * 3], [22 + i * 15, 2 + i * 4], [66 + i * 14, 20 + i * 2.2]]), { pen: 1.4 }); if (lvl > 2) hatch(d, polyField(w, (x, y) => (y > 2 ? 0 : 1)), { gap: 4, angle: 0.42, pen: { pen: 1 } }); }
  d.black(ellipsePts(-76, -46, 5.6, 5.6)); d.mask(ellipsePts(-78, -48, 1.7, 1.7));
  if (lvl > 2) { fur(d, polyField(body, (x, y) => (y > 28 ? 0.35 : x < -34 && y < -30 ? 0.7 : 1)), x => (x < -34 ? 0.5 : 0.15), { len: 11, near: 6, far: 12, pen: 1.1 }); hatch(d, polyField(bk, (x, y) => (y > -38 ? 0 : 1)), { gap: 2.4, angle: 0.1 }); }
  if (lvl > 2) hatch(d, polyField(body, (x, y) => (y > 34 + Math.abs(x + 10) * 0.12 ? 0 : 1)), { gap: 4.2, angle: -0.5, pen: { pen: 1 } });
  for (const x of [-8, 16]) d.line([[x, 62], [x - 6, 92], [x - 24, 98]], { pen: 2 }), d.line([[x - 6, 92], [x + 12, 97]], { pen: 2 });
}

// ---------- building ----------
export function cottage(d, o = {}) {
  const lvl = o.level || 9, P = (() => { const a = 0.62, c = Math.cos(a), s = Math.sin(a), C = camera(400, 300, 700, 1.5); return (x, y, z) => C(x * c - z * s - 0.35, y, 8.6 + x * s + z * c); })();
  const L = (a, b, pen = 1.7, q = {}) => d.line([P(...a), P(...b)], { pen, ...q }), F = p => p.map(a => P(...a));
  // body: x -2..2 (front, z=-1.4), z -1.4..1.4 (side at x=-2)
  const h = 1.9, r = 3.45, front = F([[-2, 0, -1.4], [2, 0, -1.4], [2, h, -1.4], [-2, h, -1.4]]), gable = F([[-2, 0, -1.4], [-2, h, -1.4], [-2, r, 0], [-2, h, 1.4], [-2, 0, 1.4]]), roof = F([[-2.22, h - 0.12, -1.62], [2.22, h - 0.12, -1.62], [2.22, r + 0.06, 0], [-2.22, r + 0.06, 0]]);
  const ch = [[1.0, 2.6, -0.25], [1.5, 2.6, -0.25], [1.5, 4.1, -0.25], [1.0, 4.1, -0.25]], cs = [[1.0, 2.6, -0.25], [1.0, 2.6, 0.25], [1.0, 4.1, 0.25], [1.0, 4.1, -0.25]];
  if (lvl >= 1) {
    d.mask(F(ch)); d.mask(F(cs)); d.poly(F(ch), { pen: 1.6 }); d.poly(F(cs), { pen: 1.6 });
    if (lvl >= 3) { for (let y = 2.9; y < 4.1; y += 0.14) { L([1, y, -0.25], [1.5, y, -0.25], 1); L([1, y, -0.25], [1, y, 0.25], 1); } }
    if (lvl >= 4) { hatch(d, polyField(F(ch), 0), { gap: 4, angle: 1.3, pen: { pen: 0.9 } }); const [sx, sy] = P(1.25, 4.2, 0); for (let i = 0; i < 3; i++) d.line(spline([[sx + i * 4, sy], [sx + 14 + i * 7, sy - 26], [sx - 2 + i * 9, sy - 50], [sx + 24 + i * 11, sy - 78 - i * 6]]), { pen: 1.1, taper: 'end' }); }
    d.mask(gable); d.mask(front); d.mask(roof); d.poly(front, { pen: 1.8 }); d.poly(gable, { pen: 1.8 }); d.poly(roof, { pen: 2.1 });
  }
  const pane = (pts, bars) => { const p = F(pts); if (lvl >= 3) crosshatch(d, polyField(p, 0.3), { gap: 4, layers: 2, pen: { pen: 1 } }); d.poly(p, { pen: 2 }); if (lvl >= 3) bars.forEach(([a, b]) => { d.line([P(...a), P(...b)], { pen: 3.4, c: 'paper', wob: 0 }); }); };
  if (lvl >= 2) {
    const z = -1.4; pane([[-1.5, 0.75, z], [-0.75, 0.75, z], [-0.75, 1.5, z], [-1.5, 1.5, z]], [[[-1.125, 0.75, z], [-1.125, 1.5, z]], [[-1.5, 1.12, z], [-0.75, 1.12, z]]]);
    pane([[0.95, 0.75, z], [1.65, 0.75, z], [1.65, 1.5, z], [0.95, 1.5, z]], [[[1.3, 0.75, z], [1.3, 1.5, z]], [[0.95, 1.12, z], [1.65, 1.12, z]]]);
    pane([[-2, 1.75, -0.32], [-2, 1.75, 0.32], [-2, 2.45, 0.32], [-2, 2.45, -0.32]], [[[-2, 1.75, 0], [-2, 2.45, 0]]]); pane([[-2, 0.7, -0.4], [-2, 0.7, 0.4], [-2, 1.35, 0.4], [-2, 1.35, -0.4]], [[[-2, 0.7, 0], [-2, 1.35, 0]]]);
    const dr = F([[-0.15, 0, z], [0.55, 0, z], [0.55, 1.5, z], [-0.15, 1.5, z]]); d.poly(dr, { pen: 2.1 }); if (lvl >= 3) { for (let x = -0.03; x < 0.52; x += 0.115) L([x, 0.02, z], [x, 1.48, z], 1.2); d.dot(...P(0.45, 0.72, z), 2.4); } L([-0.3, 0.05, z - 0.25], [0.7, 0.05, z - 0.25], 2); L([-0.3, 0.05, z - 0.25], [-0.3, 0.05, z], 1.4);
  }
  if (lvl >= 3) { // roof tiles: rows of short scallops, some left out where the sun hits
    for (let i = 1; i < 11; i++) { const t = i / 11, y = lerp(h - 0.12, r + 0.06, t), z = lerp(-1.62, 0, t); for (let x = -2.2 + (i % 2) * 0.1; x < 2.1; x += 0.2) { if (d.r() < 0.16 + 0.3 * (1 - (x + 2.2) / 4.4)) continue; const a = P(x, y, z), b = P(x + 0.19, y, z); d.line(spline([a, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 4], b]), { pen: 1.2 }); if (d.r() < 0.5) d.seg(b[0], b[1], b[0] + 1, b[1] - 8, { pen: 1 }); } }
    for (const [x, y] of [[-1.85, 0.2], [-0.6, 0.3], [0.7, 0.35], [1.75, 1.7], [-0.45, 1.68], [1.8, 0.4], [-1.85, 1.65]]) for (let i = 0; i < 5; i++) { const u = x + (i % 3) * 0.24 - 0.24, v = y + Math.floor(i / 3) * 0.12; if (u < -1.98 || u > 1.78) continue; d.poly(F([[u, v, -1.4], [u + 0.21, v, -1.4], [u + 0.21, v + 0.1, -1.4], [u, v + 0.1, -1.4]]), { pen: 1 }); }
  }
  if (lvl >= 4) { hatch(d, polyField(front, 0), { gap: 6, angle: -1.05, max: 60, pen: { pen: 0.8 } }); hatch(d, polyField(F([[-2, h - 0.35, -1.4], [2, h - 0.35, -1.4], [2, h - 0.12, -1.4], [-2, h - 0.12, -1.4]]), 0), { gap: 3, angle: 1.45, pen: { pen: 1.2 } }); hatch(d, polyField(roof, x => 0.2), { gap: 8, angle: 1.1, max: 34, pen: { pen: 0.8 } }); }
  if (lvl >= 5) { // garden
    const g = P(0.2, 0, -1.6); d.line(spline([[40, 432], [170, 424], [290, 440]]), { pen: 1.2 }); d.line(spline([[560, 432], [660, 414], [770, 420]]), { pen: 1.2 });
    d.line(spline([[g[0] - 14, g[1] + 6], [g[0] - 34, g[1] + 40], [g[0] - 100, 520]]), { pen: 1.8 }); d.line(spline([[g[0] + 34, g[1] + 2], [g[0] + 40, g[1] + 40], [g[0] + 26, 520]]), { pen: 1.8 });
    for (let i = 0; i < 13; i++) { const v = g[1] + 24 + i * 7.5, t = (v - g[1]) / 110; d.ellipse(g[0] + lerp(12, -34, t) + d.rand(-1, 1) * lerp(16, 46, t), v, lerp(7, 15, t), lerp(2.4, 5, t), { pen: 1.2 }); }
    foliage(d, [[112, 392, 34], [152, 402, 30], [78, 408, 26]], { k: 0.9, seed: 5 }); foliage(d, [[628, 382, 30], [664, 392, 26], [598, 400, 22]], { k: 0.9, seed: 8 });
    grass(d, 40, 470, 260, 46, 22); grass(d, 470, 452, 290, 46, 20); grass(d, 60, 512, 210, 30, 26, { pen: 1.9 }); grass(d, 480, 508, 260, 36, 26, { pen: 1.9 });
  }
  return P;
}
export function boat(d, x, y, k = 1, o = {}) {
  d.at(x, y, k, () => {
    const hull = spline([[-96, -22], [-40, -14], [40, -14], [104, -28], [82, 4], [60, 14], [-60, 14], [-82, 2]], true), main = spline([[4, -36], [6, -120], [8, -212], [54, -130], [82, -42], [40, -37]].concat([[4, -36]])), jib = spline([[-6, -186], [-46, -110], [-82, -42], [-40, -40], [-6, -44], [-6, -186]]);
    if (o.level !== 1) { d.seg(0, -14, 0, -224, { pen: 3 }); }
    d.mask(main); d.line(main, { pen: 1.7 }); d.mask(jib); d.line(jib, { pen: 1.6 }); d.mask(hull); d.line(hull, { pen: 2.2 });
    if (o.level === 1) return;
    contour(d, { ...polyField(hull, (X, Y) => 0.55 - clamp((Y + 22) / 40) * 0.5), dir: X => [1, X * -0.0016] }, { near: 3, far: 5, below: 0.7 });
    contour(d, { ...polyField(main, X => 0.95 - clamp((X - 20) / 60) * 0.8), dir: (X, Y) => [0.32 + (X / 200), 1] }, { near: 4, far: 9, below: 0.74 });
    hatch(d, polyField(jib, X => (X > -26 ? 0.2 : 1)), { angle: 1.75, gap: 5, pen: { pen: 0.9 } });
  });
}
