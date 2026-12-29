// Form engine: small 3D models (signed distance fields) are seen by a camera,
// lit by a movable lamp, and then *drawn* with pen techniques.
import { clamp, smooth, lerp, rng, inPoly, bbox } from './ink.js';

// ---------- primitives (return distance) ----------
const L3 = Math.hypot;
export const sph = (x, y, z, r) => (a, b, c) => L3(a - x, b - y, c - z) - r;
export const ell = (x, y, z, rx, ry, rz, rot = 0) => {
  const cs = Math.cos(rot), sn = Math.sin(rot);
  return (a, b, c) => { const p = a - x, q = b - y, u = (p * cs + q * sn) / rx, v = (q * cs - p * sn) / ry, w = (c - z) / rz, k = L3(u, v, w); return (k * (k - 1)) / (L3(u / rx, v / ry, w / rz) + 1e-9); };
};
export const box = (x, y, z, hx, hy, hz, ry = 0, rd = 0) => { const cs = Math.cos(ry), sn = Math.sin(ry); return (a, b, c) => { const p = a - x, r = c - z, u = Math.abs(p * cs - r * sn) - hx + rd, v = Math.abs(b - y) - hy + rd, w = Math.abs(p * sn + r * cs) - hz + rd; return L3(Math.max(u, 0), Math.max(v, 0), Math.max(w, 0)) + Math.min(0, Math.max(u, v, w)) - rd; }; };
export const cyl = (x, y, z, r, h, rd = 0) => (a, b, c) => { const u = L3(a - x, c - z) - r + rd, v = Math.abs(b - y) - h + rd; return Math.min(0, Math.max(u, v)) + L3(Math.max(u, 0), Math.max(v, 0)) - rd; };
export const cap = (x0, y0, z0, x1, y1, z1, r0, r1 = r0) => { const X = x1 - x0, Y = y1 - y0, Z = z1 - z0, q = X * X + Y * Y + Z * Z; return (a, b, c) => { const t = clamp(((a - x0) * X + (b - y0) * Y + (c - z0) * Z) / q); return L3(a - x0 - X * t, b - y0 - Y * t, c - z0 - Z * t) - lerp(r0, r1, t); }; };
export const torXY = (x, y, z, R, r, sy = 1) => (a, b, c) => { const q = L3(a - x, (b - y) / sy) - R; return L3(q, c - z) - r; };
// Surface of revolution from a profile [[radius, y], ...] (bottom to top).
export const lathe = (x, z, prof) => {
  const P = [[0, prof[0][1]], ...prof, [0, prof[prof.length - 1][1]]];
  const exact = (r, b) => {
    let d = 1e9, s = 1;
    for (let i = 0, j = P.length - 1; i < P.length; j = i++) {
      const [x0, y0] = P[i], [x1, y1] = P[j], ex = x1 - x0, ey = y1 - y0, wx = r - x0, wy = b - y0, t = clamp((wx * ex + wy * ey) / (ex * ex + ey * ey || 1e-9));
      // the centre axis is not a surface
      if (x0 || x1) d = Math.min(d, L3(wx - ex * t, wy - ey * t));
      const c1 = b >= y0, c2 = b < y1, c3 = ex * wy > ey * wx; if ((c1 && c2 && c3) || (!c1 && !c2 && !c3)) s = -s;
    }
    return d * s;
  };
  // distance table over (radius, height): makes every later lookup cheap
  const q = 0.02, R = Math.max(...prof.map(a => a[0])) + 0.3, Y0 = prof[0][1] - 0.3, Y1 = prof[prof.length - 1][1] + 0.3, nx = Math.ceil(R / q) + 2, ny = Math.ceil((Y1 - Y0) / q) + 2;
  let tab = null;
  return (a, b, c) => {
    const r = L3(a - x, c - z), cr = Math.min(r, R), cy = clamp(b, Y0, Y1), out = L3(r - cr, b - cy);
    if (out > 0) return out + 0.2;
    if (!tab) { tab = new Float32Array(nx * ny); for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) tab[j * nx + i] = exact(i * q, Y0 + j * q); }
    const u = cr / q, v = (cy - Y0) / q, i = Math.floor(u), j = Math.floor(v), k = j * nx + i, fu = u - i, fv = v - j;
    return (tab[k] * (1 - fu) + tab[k + 1] * fu) * (1 - fv) + (tab[k + nx] * (1 - fu) + tab[k + nx + 1] * fu) * fv;
  };
};
export const cone = (x, y, z, r, h) => lathe(x, z, [[r, y], [0.01, y + h]]);
export const cut = (f, g) => (a, b, c) => Math.max(f(a, b, c), -g(a, b, c));
export const both = (f, g) => (a, b, c) => Math.max(f(a, b, c), g(a, b, c));
export const blend = (k, ...fs) => (a, b, c) => { let d = fs[0](a, b, c); for (let i = 1; i < fs.length; i++) { const e = fs[i](a, b, c), h = clamp(0.5 + (0.5 * (e - d)) / k); d = lerp(e, d, h) - k * h * (1 - h); } return d; };

// ---------- render a model to small buffers ----------
const cache = new Map();
/* model: { parts:[{f, a?:albedo 0..1, faces?:bool, gloss?}], box:[x0,y0,x1,y1] view-space bounds, pitch } */
export function see(name, model, scale, g = 2) {
  const key = `${name}|${scale}|${g}`;
  if (cache.has(key)) return cache.get(key);
  const { parts, pitch = 0.32 } = model, cp = Math.cos(pitch), sp = Math.sin(pitch), [X0, Y0, X1, Y1] = model.box;
  const nx = Math.ceil(((X1 - X0) * scale) / g) + 1, ny = Math.ceil(((Y1 - Y0) * scale) / g) + 1, N = nx * ny;
  const id = new Uint8Array(N), dep = new Float32Array(N).fill(-99), nor = new Float32Array(N * 3), pos = new Float32Array(N * 3);
  let hit = 0;
  const sdf = (a, b, c) => { let d = 1e9; for (let i = 0; i < parts.length; i++) { const e = parts[i].f(a, b, c); if (e < d) { d = e; hit = i; } } return d; };
  // view axes: right (1,0,0), up (0,cp,-sp), toward viewer (0,sp,cp)
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i, vx = X0 + (i * g) / scale, vy = Y1 - (j * g) / scale, R = 6;
    const ox = vx, oy = vy * cp + R * sp, oz = -vy * sp + R * cp;
    let t = 0, ok = false;
    for (let s = 0; s < 90; s++) {
      const y = oy - sp * t; if (y < -0.002) break;
      const d = sdf(ox, y, oz - cp * t); if (d < 0.004) { ok = true; break; }
      t += d * 0.9; if (t > 12) break;
    }
    if (ok) {
      const x = ox, y = oy - sp * t, z = oz - cp * t, h = hit, e = 0.004;
      let a = sdf(x + e, y, z) - sdf(x - e, y, z), b = sdf(x, y + e, z) - sdf(x, y - e, z), c = sdf(x, y, z + e) - sdf(x, y, z - e);
      const l = L3(a, b, c) || 1; a /= l; b /= l; c /= l;
      let f = 1 + h * 7;
      if (parts[h].faces) { const A = Math.abs(a), B = Math.abs(b), C = Math.abs(c); f += B > A && B > C ? 0 : (parts[h].turn ? a * Math.cos(parts[h].turn) - c * Math.sin(parts[h].turn) > (a * Math.sin(parts[h].turn) + c * Math.cos(parts[h].turn)) : A > C) ? (a > 0 ? 1 : 2) : 3; }
      else if (parts[h].top && b > 0.92) f += 1;
      if (b < 0.7 && parts[h].inner?.(x, y, z)) f += 4;
      id[k] = f; dep[k] = R - t; nor.set([a, b, c], k * 3); pos.set([x, y, z], k * 3);
    } else if (oy / sp > 0) { const t0 = oy / sp; pos.set([ox, 0, oz - cp * t0], k * 3); }
  }
  const S = { nx, ny, g, scale, id, dep, nor, pos, parts, sdf, cp, sp, X0, Y1, w: (nx - 1) * g, h: (ny - 1) * g, model };
  // where the model's own point (x,y,z) lands, in local px
  S.proj = (x, y, z) => [(x - X0) * scale, (Y1 - (y * cp - z * sp)) * scale];
  cache.set(key, S);
  return S;
}

// Tone per cell: 1 = paper white, 0 = solid black.
export function light(S, az = -0.9, el = 0.85, o = {}) {
  const key = `${az}|${el}|${o.noCast ? 1 : 0}`; if (S.lit?.key === key) return S.lit.tone;
  const { nx, ny, id, nor, pos, parts, sdf } = S, N = nx * ny, tone = new Float32Array(N).fill(1);
  const lx = Math.cos(el) * Math.sin(az), ly = Math.sin(el), lz = Math.cos(el) * Math.cos(az);
  const shadow = (x, y, z) => { let r = 1, t = 0.05; for (let i = 0; i < 26; i++) { const d = sdf(x + lx * t, y + ly * t, z + lz * t); if (d < 0.004) return 0; r = Math.min(r, (9 * d) / t); t += Math.max(0.03, d); if (t > 3.6) break; } return clamp(r); };
  for (let k = 0; k < N; k++) {
    const x = pos[k * 3], y = pos[k * 3 + 1], z = pos[k * 3 + 2];
    if (!id[k]) {
      if (o.noCast || (!x && !z)) continue;
      // the table is lit at half resolution: it only holds soft shadows
      const i = k % nx, j = (k - i) / nx; if (i % 2 || j % 2) { const q = (j - (j % 2)) * nx + i - (i % 2); if (!id[q]) { tone[k] = tone[q]; continue; } }
      const s = shadow(x, 0.004, z); if (s > 0.98) continue;
      const near = clamp(sdf(x, 0.004, z) / 0.7); // darkest where the object touches the table
      tone[k] = lerp(lerp(0.12, 0.5, near), 1, s);
      continue;
    }
    const a = nor[k * 3], b = nor[k * 3 + 1], c = nor[k * 3 + 2], p = parts[Math.floor((id[k] - 1) / 7)], nl = a * lx + b * ly + c * lz;
    const s = nl > 0.02 ? shadow(x + a * 0.02, y + b * 0.02, z + c * 0.02) : 0;
    let v = 0.12 + 0.98 * Math.pow(Math.max(0, nl), 1.12) * s;
    v += 0.17 * Math.max(0, -nl) + 0.1 * Math.max(0, -b); // light bouncing back from the table
    v *= p.a ?? 1;
    const hz = lz + S.cp, hy = ly + S.sp, hl = L3(lx, hy, hz), sp = Math.max(0, (a * lx + b * hy + c * hz) / hl);
    if (s > 0.5) v += (p.gloss ?? 0.25) * Math.pow(sp, p.gloss > 0.6 ? 60 : 26) * 1.6;
    tone[k] = clamp(v);
  }
  S.lit = { key, tone };
  return tone;
}

// A field answers "how light is it here?" for any point, plus which way the surface runs.
export function field(S, tone, o = {}) {
  const { nx, ny, g, id, nor, dep } = S;
  const at = (x, y) => { const i = Math.round(x / g), j = Math.round(y / g); return i < 0 || j < 0 || i >= nx || j >= ny ? -1 : j * nx + i; };
  return {
    box: [0, 0, S.w, S.h],
    tone: (x, y) => { const k = at(x, y); return k < 0 ? 1 : o.only && !o.only(id[k]) ? 1 : tone[k]; },
    id: (x, y) => { const k = at(x, y); return k < 0 ? 0 : id[k]; },
    depth: (x, y) => { const k = at(x, y); return k < 0 ? -99 : dep[k]; },
    // screen direction that wraps around the form (latitude) or runs down it (longitude)
    dir: (x, y, down) => {
      const k = at(x, y); if (k < 0 || !id[k]) return [1, 0];
      const a = nor[k * 3], b = nor[k * 3 + 1], c = nor[k * 3 + 2];
      let t = Math.abs(b) > 0.985 ? [1, 0, 0] : [c, 0, -a]; // n × up
      if (down) t = [b * t[2], c * t[0] - a * t[2], -b * t[0]];
      const u = t[0], v = -(t[1] * S.cp - t[2] * S.sp), l = Math.hypot(u, v) || 1;
      return [u / l, v / l];
    },
  };
}
export const polyField = (poly, tone = () => 0.4, holes = []) => ({ box: bbox(poly), tone: (x, y) => (inPoly(poly, x, y) && !holes.some(h => inPoly(h, x, y)) ? (typeof tone === 'number' ? tone : tone(x, y)) : 1), id: (x, y) => (inPoly(poly, x, y) ? 1 : 0), depth: () => 0, dir: () => [1, 0] });

// ---------- outlines ----------
export function edges(S, o = {}) {
  const key = o.jump || 0.16;
  if (S.edges) return S.edges;
  const { nx, ny, g, id, dep, nor } = S, nb = new Map();
  const V = (i, j) => j * (nx + 1) + i;
  const link = (a, b) => { (nb.get(a) || nb.set(a, []).get(a)).push(b); (nb.get(b) || nb.set(b, []).get(b)).push(a); };
  const diff = (a, b) => id[a] !== id[b] || (id[a] && Math.abs(dep[a] - dep[b]) > key);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const k = j * nx + i;
    if (i + 1 < nx && diff(k, k + 1)) link(V(i + 1, j), V(i + 1, j + 1));
    if (j + 1 < ny && diff(k, k + nx)) link(V(i, j + 1), V(i + 1, j + 1));
  }
  const used = new Set(), ek = (a, b) => (a < b ? a * 1e7 + b : b * 1e7 + a), out = [];
  const walk = (s, n) => { const c = [s]; let a = s, b = n; while (b !== undefined && !used.has(ek(a, b))) { used.add(ek(a, b)); c.push(b); const l = nb.get(b); if (l.length !== 2) break; const nx2 = l[0] === a ? l[1] : l[0]; a = b; b = nx2; } return c; };
  const keys = [...nb.keys()];
  for (const v of keys) if (nb.get(v).length !== 2) for (const n of nb.get(v)) if (!used.has(ek(v, n))) out.push(walk(v, n));
  for (const v of keys) for (const n of nb.get(v)) if (!used.has(ek(v, n))) out.push(walk(v, n));
  S.edges = out.filter(c => c.length > 5).map(c => {
    let p = c.map(v => [((v % (nx + 1)) - 0.5) * g, (Math.floor(v / (nx + 1)) - 0.5) * g]);
    const loop = c[0] === c[c.length - 1], n = p.length;
    for (let r = 0; r < 14; r++) p = p.map((q, i) => { if (!loop && (i === 0 || i === n - 1)) return q; const a = p[i ? i - 1 : n - 2], b = p[i < n - 1 ? i + 1 : 1]; return [(a[0] + 2 * q[0] + b[0]) / 4, (a[1] + 2 * q[1] + b[1]) / 4]; });
    const s = p.filter((_, i) => i % 3 === 0 || i === n - 1);
    return s;
  }).sort((a, b) => b.length - a.length);
  return S.edges;
}
// Draw the outline. weight(x,y) can thicken the shadow side.
export function outline(d, S, o = {}) {
  if (S.model.wire) { for (const [a, b] of S.model.wire) { const p = S.proj(...a), q = S.proj(...b); d.line([p, q], { w: o.weight ? (t, a) => o.weight(...inv(d, a)) : undefined, taper: 'none', wob: 0.7, ...o }); } return; }
  for (const c of edges(S)) d.line(c, { w: o.weight ? (t, a) => o.weight(...inv(d, a)) : undefined, taper: 'none', wob: 0.7, ...o });
}
const inv = (d, a) => { const [k, x, y] = d.s.m; return [(a[0] - x) / k, (a[1] - y) / k]; };
export const shadowWeight = (F, a = 0.7, b = 2.1) => (x, y) => { let t = 1; for (const [i, j] of [[-7, 0], [7, 0], [0, -7], [0, 7]]) t = Math.min(t, F.tone(x + i, y + j)); return lerp(b, a, smooth(0.2, 0.75, t)); };

// ---------- pen techniques: each one turns tone into marks ----------
export function hatch(d, F, o = {}) {
  const [x0, y0, x1, y1] = F.box, ang = o.angle ?? -0.85, sp = o.gap || 6, th = o.below ?? 0.7, j = o.jitter ?? 0.22;
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, R = Math.hypot(x1 - x0, y1 - y0) / 2, c = Math.cos(ang), s = Math.sin(ang);
  const strokes = [];
  for (let v = -R + (o.shift || 0) * sp; v < R; v += sp) {
    const q = v + d.rand(-j, j) * sp; let run = null, pid = 0;
    const thr = Math.min(0.998, th + d.rand(-0.03, 0.03));
    const end = () => { if (run && run.length > (o.min || 3)) strokes.push(run); run = null; };
    for (let u = -R; u < R; u += 2) {
      const x = cx + u * c - q * s, y = cy + u * s + q * c, k = F.id(x, y);
      if (F.tone(x, y) < thr && (!run || k === pid)) { if (!run) { run = []; pid = k; } run.push([x, y]); if (o.max && run.length * 2 > o.max * d.rand(0.8, 1.2)) { end(); u += 4; } } else end();
    }
    end();
  }
  if (o.order === 'x') strokes.sort((a, b) => a[0][0] - b[0][0]);
  for (const r of strokes) d.line([r[0], ...(o.bow ? [[(r[0][0] + r[r.length - 1][0]) / 2 - s * o.bow, (r[0][1] + r[r.length - 1][1]) / 2 + c * o.bow]] : []), r[r.length - 1]], { taper: 'both', ...o.pen });
}
// Layered hatching: more directions where it is darker.
export function crosshatch(d, F, o = {}) {
  const g = o.gap || 6, a = o.angle ?? -0.85, T = o.levels || [0.76, 0.52, 0.34, 0.19];
  [[a, 0], [a + 1.05, 0.5], [a + 0.5, 0.25], [a + 1.6, 0.7]].slice(0, o.layers || 4).forEach(([q, sh], i) => hatch(d, F, { ...o, angle: q, below: T[i], shift: sh, gap: g }));
}
// Lines that wrap around the form (evenly spaced streamlines, closer where darker).
export function contour(d, F, o = {}) {
  const [x0, y0, x1, y1] = F.box, below = o.below ?? 0.74, near = o.near || 3.4, far = o.far || 9, cs = 4, nx = Math.ceil((x1 - x0) / cs) + 1, ny = Math.ceil((y1 - y0) / cs) + 1, grid = Array.from({ length: nx * ny }, () => []);
  const sep = t => lerp(near, far, smooth(0.12, below, t));
  const cell = (x, y) => Math.floor((y - y0) / cs) * nx + Math.floor((x - x0) / cs);
  const free = (x, y, r) => { const R = Math.ceil(r / cs), ci = Math.floor((x - x0) / cs), cj = Math.floor((y - y0) / cs); for (let j = Math.max(0, cj - R); j <= Math.min(ny - 1, cj + R); j++) for (let i = Math.max(0, ci - R); i <= Math.min(nx - 1, ci + R); i++) for (const p of grid[j * nx + i]) if ((p[0] - x) ** 2 + (p[1] - y) ** 2 < r * r) return false; return true; };
  const ok = (x, y, i) => x > x0 && y > y0 && x < x1 && y < y1 && F.id(x, y) === i && F.tone(x, y) < below;
  const lines = [], r = rng(o.seed || 5);
  const trace = (x, y, sgn, i) => { const p = []; let px = 0, py = 0, dp = F.depth(x, y); for (let n = 0; n < 400; n++) { let [u, v] = F.dir(x, y, o.down); if (n === 0) { u *= sgn; v *= sgn; } else if (u * px + v * py < 0) { u = -u; v = -v; } px = u; py = v; x += u * 2; y += v * 2; if (!ok(x, y, i) || Math.abs(F.depth(x, y) - dp) > 0.12 || !free(x, y, sep(F.tone(x, y)) * 0.62)) break; dp = F.depth(x, y); p.push([x, y]); } return p; };
  for (let y = y0 + 1; y < y1; y += 2) for (let q = 0; q < (x1 - x0) / 14; q++) {
    const x = x0 + r() * (x1 - x0), i = F.id(x, y); if (!i || !ok(x, y, i) || !free(x, y, sep(F.tone(x, y)))) continue;
    const l = [...trace(x, y, -1, i).reverse(), [x, y], ...trace(x, y, 1, i)]; if (l.length < 6) continue;
    for (const p of l) grid[cell(p[0], p[1])]?.push(p);
    lines.push(l);
  }
  for (const l of lines) d.line(l.filter((_, i) => i % 3 === 0 || i === l.length - 1), { w: (t, a) => { const [x, y] = inv(d, a); return lerp(1.5, 0.65, smooth(0.15, below, F.tone(x, y))); }, wob: 0.5, ...o.pen });
}
export function dots(F, o = {}) {
  const [x0, y0, x1, y1] = F.box, below = o.below ?? 0.86, near = o.near || 2.7, far = o.far || 11, r = rng(o.seed || 3), cs = near, nx = Math.ceil((x1 - x0) / cs) + 1, m = new Map(), out = [];
  const n = o.tries || Math.min(90000, ((x1 - x0) * (y1 - y0)) / 1.6);
  for (let q = 0; q < n; q++) {
    const x = x0 + r() * (x1 - x0), y = y0 + r() * (y1 - y0), t = F.tone(x, y); if (t >= below) continue;
    const s = lerp(near, far, Math.pow(clamp((t - 0.08) / (below - 0.08)), 1.35)), R = Math.ceil(s / cs), ci = Math.floor((x - x0) / cs), cj = Math.floor((y - y0) / cs); let good = true;
    for (let j = cj - R; good && j <= cj + R; j++) for (let i = ci - R; i <= ci + R; i++) { const p = m.get(j * nx + i); if (p && (p[0] - x) ** 2 + (p[1] - y) ** 2 < s * s) { good = false; break; } }
    if (good) { const p = [x, y, t]; m.set(cj * nx + ci, p); out.push(p); }
  }
  return out;
}
export function stipple(d, F, o = {}) {
  const p = dots(F, o).sort((a, b) => a[2] - b[2]);
  // work patch by patch, the way a hand does
  p.sort((a, b) => Math.floor(a[0] / 60) - Math.floor(b[0] / 60) || Math.floor(a[1] / 60) - Math.floor(b[1] / 60));
  for (const [x, y, t] of p) d.dot(x, y, (o.r || 1.15) * lerp(1.15, 0.8, t) * d.rand(0.85, 1.15));
}
// One wandering, looping line that lingers in the darks.
export function scribble(d, F, o = {}) {
  const pts = dots(F, { near: o.near || 5, far: o.far || 17, below: o.below ?? 0.76, seed: o.seed }), left = new Set(pts); let cur = pts[0]; if (!cur) return;
  let run = [], ph = 0; const flush = () => { if (run.length > 4) d.line(run, { wob: 0, taper: 'both', gap: 3, ...o.pen }); run = []; };
  while (cur) {
    left.delete(cur); let best = null, bd = 1e9;
    for (const q of left) { const e = (q[0] - cur[0]) ** 2 + (q[1] - cur[1]) ** 2; if (e < bd) { bd = e; best = q; } }
    if (!best || bd > 1000) { flush(); cur = best; continue; }
    const L = Math.sqrt(bd), n = Math.max(3, Math.ceil(L / 1.1));
    for (let i = 0; i < n; i++) { ph += 0.75; const t = i / n, R = lerp(2.6, 5.5, clamp(cur[2])) * (o.loop || 1); run.push([lerp(cur[0], best[0], t) + Math.cos(ph) * R, lerp(cur[1], best[1], t) + Math.sin(ph) * R]); }
    if (run.length > 900) flush();
    cur = best;
  }
  flush();
}

// ---------- models ----------
const pearProf = [[0.12, 0], [0.4, 0.03], [0.62, 0.17], [0.72, 0.4], [0.7, 0.62], [0.58, 0.85], [0.42, 1.06], [0.32, 1.25], [0.27, 1.42], [0.19, 1.54], [0.07, 1.6]];
const soft = (prof, k = 4) => { const o = []; for (let i = 0; i < prof.length - 1; i++) { const a = prof[Math.max(0, i - 1)], b = prof[i], c = prof[i + 1], e = prof[Math.min(prof.length - 1, i + 2)]; for (let j = 0; j < k; j++) { const t = j / k; o.push([0, 1].map(q => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - e[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + e[q]) * t * t * t))); } } o.push(prof[prof.length - 1]); return o; };
const T = 0.55;
const cubeWire = (h, t) => { const c = [[-1, 1], [1, 1], [1, -1], [-1, -1]].map(([x, z]) => [h * (x * Math.cos(t) + z * Math.sin(t)), h * (z * Math.cos(t) - x * Math.sin(t))]); const b = i => [c[i][0], 0, c[i][1]], u = i => [c[i][0], h * 2, c[i][1]]; return [[u(0), u(1)], [u(1), u(2)], [u(2), u(3)], [u(3), u(0)], [u(0), b(0)], [u(1), b(1)], [b(0), b(1)], c[2][0] > c[1][0] ? [b(1), b(2)] : [b(3), b(0)], c[2][0] > c[1][0] ? [u(2), b(2)] : [u(3), b(3)]]; };
const mugAt = (x, z, k = 1) => [
  { f: blend(0.05, cut(cyl(x, 0.55 * k, z, 0.5 * k, 0.55 * k, 0.03), cyl(x, 0.68 * k, z, 0.43 * k, 0.6 * k)), cut(torXY(x + 0.56 * k, 0.56 * k, z, 0.27 * k, 0.065 * k, 1.12), cyl(x, 0.6 * k, z, 0.48 * k, 0.7 * k))), a: 1, inner: (a, b, c) => b > 0.12 * k && L3(a - x, c - z) < 0.438 * k },
];
const pearAt = (x, z, k = 1) => [{ f: lathe(x, z, soft(pearProf, 2).map(([a, b]) => [a * k, b * k])) }, { f: cap(x, 1.56 * k, z, x + 0.13 * k, 1.9 * k, z, 0.03 * k, 0.042 * k), a: 0.5 }];
export const MODELS = {
  sphere: { parts: [{ f: sph(0, 0.8, 0, 0.8) }], box: [-1.15, -0.75, 2.0, 1.75] },
  cube: { parts: [{ f: box(0, 0.6, 0, 0.6, 0.6, 0.6, T), faces: true, turn: T }], box: [-1.15, -0.6, 2.0, 1.75], wire: cubeWire(0.6, T) },
  cylinder: { parts: [{ f: cyl(0, 0.75, 0, 0.55, 0.75), top: true }], box: [-0.95, -0.6, 2.1, 1.75] },
  cone: { parts: [{ f: cone(0, 0, 0, 0.75, 1.65) }], box: [-1.0, -0.6, 2.0, 1.7] },
  pear: { parts: pearAt(0, 0), box: [-1.0, -0.6, 2.1, 2.0] },
  apple: { parts: [{ f: blend(0.12, cut(ell(0, 0.66, 0, 0.78, 0.7, 0.78), sph(0, 1.6, 0, 0.36))) }, { f: cap(0, 1.18, 0, 0.12, 1.56, 0, 0.028, 0.04), a: 0.5 }], box: [-1.05, -0.65, 2.0, 1.65] },
  mug: { parts: mugAt(0, 0, 1.2), box: [-0.95, -0.6, 2.1, 1.65] },
  egg: { parts: [{ f: lathe(0, 0, soft([[0.1, 0], [0.42, 0.08], [0.62, 0.36], [0.66, 0.62], [0.58, 0.95], [0.4, 1.25], [0.18, 1.46], [0.03, 1.5]], 3)) }], box: [-0.95, -0.6, 2.1, 1.6] },
  vase: { parts: [{ f: cut(lathe(0, 0, soft([[0.3, 0], [0.42, 0.08], [0.66, 0.42], [0.72, 0.75], [0.56, 1.12], [0.33, 1.4], [0.33, 1.6], [0.45, 1.82]], 3)), blend(0.05, cyl(0, 1.7, 0, 0.25, 0.4), sph(0, 1.95, 0, 0.36))), gloss: 0.7, inner: (a, b, c) => b > 1.45 && L3(a, c) < 0.3 && L3(a, c) < 0.25 + 0.62 * Math.max(0, b - 1.66) }], box: [-1.0, -0.6, 2.2, 2.0] },
  bottle: { parts: [{ f: lathe(0, 0, soft([[0.38, 0], [0.45, 0.04], [0.46, 0.5], [0.46, 1.0], [0.4, 1.22], [0.18, 1.45], [0.145, 1.6], [0.145, 1.95]], 3)), a: 0.45, gloss: 0.95 }, { f: cyl(0, 2.0, 0, 0.17, 0.09), a: 0.8 }], box: [-0.75, -0.5, 1.9, 2.2] },
  mushroom: { parts: [{ f: both(ell(0, 0.92, 0, 0.85, 0.66, 0.85), (a, b) => 0.88 - b + 0.06 * Math.cos(a * 2)) }, { f: blend(0.1, cap(0, 0.08, 0, 0.02, 0.9, 0, 0.27, 0.17), sph(0, 0.1, 0, 0.27)) }], box: [-1.1, -0.6, 2.1, 1.75] },
  still: { parts: [...pearAt(-0.35, 0.3, 0.95), ...mugAt(-1.55, -0.25, 1.15), { f: blend(0.12, cut(ell(0.95, 0.5, 0.35, 0.6, 0.53, 0.6), sph(0.95, 1.22, 0.35, 0.28))) }, { f: cap(0.95, 0.9, 0.35, 1.05, 1.22, 0.35, 0.024, 0.036), a: 0.5 }, { f: lathe(0.45, -0.75, soft([[0.38, 0], [0.45, 0.04], [0.46, 0.5], [0.46, 1.0], [0.4, 1.22], [0.18, 1.45], [0.145, 1.6], [0.145, 2.0]], 2)), a: 0.42, gloss: 0.95 }, { f: cyl(0.45, 2.07, -0.75, 0.17, 0.1), a: 0.85 }], box: [-2.35, -0.75, 3.0, 2.45] },
  owl: { parts: [{ f: blend(0.22, ell(0, 0.85, 0, 0.62, 0.85, 0.55), ell(0, 1.62, 0.05, 0.56, 0.46, 0.5)) }, { f: blend(0.08, ell(-0.56, 0.85, 0.05, 0.2, 0.66, 0.4, 0.12)), a: 0.75 }, { f: blend(0.08, ell(0.56, 0.85, 0.05, 0.2, 0.66, 0.4, -0.12)), a: 0.75 }, { f: cap(-0.36, 1.92, 0.05, -0.46, 2.2, 0.02, 0.13, 0.02), a: 0.7 }, { f: cap(0.36, 1.92, 0.05, 0.46, 2.2, 0.02, 0.13, 0.02), a: 0.7 }], box: [-1.05, -0.5, 1.9, 2.3], pitch: 0.14 },
};
// Convenience: model name -> buffers + lit field at a scale.
export function form(name, scale = 150, az = -0.9, el = 0.85, o = {}) {
  const S = see(name, MODELS[name], scale, o.g || 2), F = field(S, light(S, az, el, o), o);
  return { S, F };
}
