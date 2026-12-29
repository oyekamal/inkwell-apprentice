// The sheet of paper in the middle: plays drawings, takes the learner's own ink, and holds the lamp.
import { Drawing, W, H, COLORS, paintItem, paintAll, lerp, clamp } from './ink.js';
import { form, field, light, see, MODELS, hatch, crosshatch, contour, stipple, scribble, outline, shadowWeight } from './form.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const JUMP = 9; // cost of lifting the pen between strokes

export class Stage {
  constructor(root, on) {
    this.on = on; // { strokes(n), state(playing), say(text, tone) }
    this.el = root; this.base = root.querySelector('.base'); this.top = root.querySelector('.top');
    this.g = this.base.getContext('2d', { willReadFrequently: true }); this.t = this.top.getContext('2d');
    this.items = []; this.pen = { x: 900, y: 600 }; this.mode = 'play'; this.playing = false;
    new ResizeObserver(() => this.resize()).observe(root);
    this.top.addEventListener('pointerdown', e => this.down(e)); this.top.addEventListener('pointermove', e => this.move(e));
    for (const n of ['pointerup', 'pointercancel']) this.top.addEventListener(n, e => this.up(e));
    this.top.addEventListener('keydown', e => this.key(e));
    this.resize();
  }
  resize() {
    const w = this.el.clientWidth; if (!w) return;
    const k = (w * Math.min(2.5, devicePixelRatio || 1)) / W; if (k === this.k) return;
    this.k = k; for (const c of [this.base, this.top]) { c.width = Math.round(W * k); c.height = Math.round(H * k); }
    this.repaint();
  }
  clear(g) { g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, W * this.k + 2, H * this.k + 2); g.setTransform(this.k, 0, 0, this.k, 0, 0); }
  repaint() {
    this.clear(this.g); this.clear(this.t);
    if (this.mode === 'pad') return this.paintPad();
    if (this.mode === 'lamp') return this.paintLamp();
    paintAll(this.g, this.items.slice(0, this.done)); if (this.playing) this.frame(this.last);
  }
  stop() { cancelAnimationFrame(this.raf); this.playing = false; this.on.state(false, this.done >= this.items.length); }

  // ---- watching ----
  play(items, dur = 5) {
    this.stop(); this.mode = 'play'; this.top.className = 'top'; this.top.removeAttribute('tabindex'); this.items = items; this.dur = dur;
    this.clear(this.g); this.clear(this.t);
    this.done = 0; while (this.done < items.length && items[this.done].still) this.done++;
    paintAll(this.g, items.slice(0, this.done));
    this.total = items.slice(this.done).reduce((s, i) => s + i.L + JUMP, 0); this.spent = 0; this.at = 0; this.count(true);
    if (calm.matches || !this.total) { paintAll(this.g, items.slice(this.done)); this.done = items.length; this.count(true); this.on.state(false, true); return; }
    this.rate = this.total / (clamp(this.total / 900, 1.2, dur) * 1000); this.pen = { x: W + 60, y: H * 0.7 };
    this.resume();
  }
  resume() { if (this.mode !== 'play' || this.done >= this.items.length) return; this.playing = true; this.on.state(true); this.last = performance.now(); this.raf = requestAnimationFrame(t => this.frame(t)); }
  toggle() { if (this.playing) this.stop(); else if (this.done < this.items.length) this.resume(); else this.replay(); }
  replay() { if (this.mode === 'pad') this.wipe(); else if (this.mode === 'play') this.play(this.items, this.dur); }
  count(force) { const n = this.done; if (force || !(this.tick = ((this.tick || 0) + 1) % 4)) this.on.strokes(this.items.slice(0, n).reduce((s, i) => s + (i.k === 's' || i.k === 'd' ? 1 : 0), 0)); }
  frame(now) {
    const dt = Math.min(60, now - this.last); this.last = now;
    // start gently, then settle into a steady pace
    const ease = clamp(0.35 + this.spent / (this.total * 0.08 + 1)); this.at += dt * this.rate * ease; this.spent += dt * this.rate * ease;
    let tip = null, it = this.items[this.done];
    while (it && this.at >= it.L + JUMP) { tip = paintItem(this.g, it) || tip; this.at -= it.L + JUMP; this.done++; it = this.items[this.done]; }
    this.clear(this.t); this.count();
    if (!it) { this.stop(); this.count(true); this.leave(now); return; }
    const p = clamp(this.at / Math.max(1, it.L)); if (p > 0.02) tip = paintItem(this.t, it, p) || tip;
    if (tip) { const q = it.k === 's' && it.L > 40 ? 0.75 : 0.35; this.pen.x = lerp(this.pen.x, tip[0], q); this.pen.y = lerp(this.pen.y, tip[1], q); }
    this.drawPen(it.c); if (this.playing) this.raf = requestAnimationFrame(t => this.frame(t));
  }
  leave(t0) { const s = { ...this.pen }; const f = now => { if (this.playing || this.mode !== 'play') return; const t = clamp((now - t0) / 420); this.clear(this.t); if (t >= 1) return; this.pen.x = s.x + 160 * t * t; this.pen.y = s.y + 420 * t * t; this.drawPen('ink'); this.raf = requestAnimationFrame(f); }; this.raf = requestAnimationFrame(f); }
  drawPen(c) {
    const g = this.t, blue = c === 'guide', red = c === 'red', body = blue ? '#8fd0ec' : red ? '#e8604f' : '#262b45', { x, y } = this.pen;
    g.save(); g.translate(x, y); g.rotate(-0.62);
    g.fillStyle = 'rgba(21,24,43,.10)'; g.beginPath(); g.moveTo(3, 4); g.lineTo(26, 40); g.lineTo(34, 236); g.lineTo(14, 236); g.closePath(); g.fill();
    g.fillStyle = blue ? '#4aa3cf' : '#c9ced6'; g.beginPath(); g.moveTo(-0.9, 0); g.lineTo(0.9, 0); g.lineTo(blue ? 5.5 : 1.8, blue ? 16 : 11); g.lineTo(blue ? -5.5 : -1.8, blue ? 16 : 11); g.fill();
    if (blue) { g.fillStyle = '#f2dcb8'; g.beginPath(); g.moveTo(-2.4, 7); g.lineTo(2.4, 7); g.lineTo(7.5, 26); g.lineTo(-7.5, 26); g.fill(); }
    else { g.fillStyle = '#e9ecf0'; g.beginPath(); g.moveTo(-2.6, 10); g.lineTo(2.6, 10); g.lineTo(6, 27); g.lineTo(-6, 27); g.fill(); }
    g.fillStyle = body; g.beginPath(); g.roundRect(-7.6, 26, 15.2, 210, 3); g.fill();
    g.fillStyle = 'rgba(255,255,255,.22)'; g.fillRect(-4.6, 30, 2.6, 200);
    if (!blue) { g.fillStyle = red ? '#fff' : '#ffc93c'; g.fillRect(-7.6, 46, 15.2, 5); }
    g.restore();
  }

  // ---- drawing on the pad ----
  pad(spec, items = []) {
    this.stop(); this.mode = 'pad'; this.spec = spec; this.under = items; this.top.className = 'top draw'; this.top.removeAttribute('tabindex');
    this.wipe();
  }
  wipe() { this.mine = []; this.cover = (this.spec.guides || []).map(g => ({ pts: dense(g), hit: new Set(), dev: [] })); this.repaint(); this.on.strokes(0); this.on.say(this.spec.kind === 'tone' ? 'Pick a box and start.' : 'Pick up the pen. Trace the blue lines.', ''); }
  undo() { this.mine.pop(); this.repaint(); this.on.strokes(this.mine.length); if (this.spec.kind === 'tone') this.measure(); }
  paintPad() {
    const g = this.g; paintAll(g, this.under); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = COLORS.guide; g.lineWidth = 2;
    for (const p of this.spec.guides || []) { g.beginPath(); p.forEach((q, i) => (i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1]))); g.stroke(); }
    for (const b of this.spec.boxes || []) { g.strokeRect(b.x, b.y, b.w, b.h); this.meter(b, 0); }
    for (const s of this.mine) this.ink(g, s);
    if (this.spec.boxes && this.mine.length) this.measure();
  }
  ink(g, s) { g.fillStyle = g.strokeStyle = COLORS.ink; g.lineCap = 'round'; if (s.length === 1) { g.beginPath(); g.arc(s[0][0], s[0][1], this.spec.dot ? 2.7 : 1.6, 0, 7); g.fill(); return; } for (let i = 1; i < s.length; i++) this.bit(g, s, i); }
  bit(g, s, i) { g.lineWidth = s[i][2]; g.beginPath(); const a = s[i - 1], b = s[i], z = s[i - 2] || a; g.moveTo((z[0] + a[0]) / 2, (z[1] + a[1]) / 2); g.quadraticCurveTo(a[0], a[1], (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); g.stroke(); }
  xy(e) { const r = this.top.getBoundingClientRect(); return [((e.clientX - r.left) / r.width) * W, ((e.clientY - r.top) / r.height) * H]; }
  down(e) {
    if (this.mode === 'lamp') { this.top.setPointerCapture(e.pointerId); this.drag = true; this.setLamp(this.xy(e)); return; }
    if (this.mode !== 'pad' || e.button) return; e.preventDefault(); this.top.setPointerCapture(e.pointerId);
    const [x, y] = this.xy(e); this.cur = [[x, y, 2]]; this.mine.push(this.cur); this.ink(this.g, this.cur); this.on.strokes(this.mine.length);
  }
  move(e) {
    if (this.drag) return this.setLamp(this.xy(e));
    if (!this.cur || this.spec.dot) return;
    for (const q of e.getCoalescedEvents?.() || [e]) {
      const [x, y] = this.xy(q), l = this.cur[this.cur.length - 1], v = Math.hypot(x - l[0], y - l[1]); if (v < 1.5) continue;
      const w = q.pointerType === 'pen' && q.pressure ? 0.8 + q.pressure * 4 : clamp(3 - v * 0.04, 1.4, 2.8); this.cur.push([x, y, lerp(l[2], w, 0.3)]); this.bit(this.g, this.cur, this.cur.length - 1);
    }
  }
  up() {
    if (this.drag) { this.drag = false; this.paintLamp(2); return; }
    if (!this.cur) return; const s = this.cur; this.cur = null;
    if (this.spec.kind === 'tone') this.measure(); else if (this.spec.kind === 'trace') this.judge(s);
  }
  // How close did that stroke stay to a blue line, and is the line finished?
  judge(s) {
    if (s.length < 4) return; let best = null, bd = 1e9;
    for (const c of this.cover) { let d = 0; for (let i = 0; i < s.length; i += 2) d += near(c.pts, s[i])[0]; d /= Math.ceil(s.length / 2); if (d < bd) { bd = d; best = c; } }
    if (bd > 26) return this.on.say('That one went its own way. Aim for a blue line.', '');
    for (const p of s) { const [d, i] = near(best.pts, p); if (d < 26) for (let k = -3; k <= 3; k++) best.hit.add(i + k); } best.dev.push(bd);
    const full = this.cover.filter(c => c.pts.filter((_, i) => c.hit.has(i)).length / c.pts.length > 0.8), score = Math.round(clamp(100 - bd * 5.5, 5, 100)), all = this.cover.length;
    if (full.length === all) { const m = Math.round(clamp(100 - (this.cover.reduce((a, c) => a + Math.min(...c.dev), 0) / all) * 5.5, 5, 100)); return this.on.say(`All ${all} traced. Average closeness ${m} out of 100.`, 'good'); }
    this.on.say(`${score > 88 ? 'Lovely line' : score > 70 ? 'Good' : 'Keep going'}: ${score} out of 100. ${full.length} of ${all} lines done.`, score > 88 ? 'good' : '');
  }
  measure() {
    let hit = 0; for (const b of this.spec.boxes) {
      const k = this.k, d = this.g.getImageData((b.x + 3) * k, (b.y + 3) * k, (b.w - 6) * k, (b.h - 6) * k).data; let n = 0, t = 0; for (let i = 3; i < d.length; i += 16) { n += d[i] / 255; t++; }
      b.now = Math.round((n / t) * 100); const ok = Math.abs(b.now - b.target) <= Math.max(1, b.target * 0.12); hit += ok; this.meter(b, b.now, ok);
    }
    const n = this.spec.boxes.length; this.on.say(hit === n ? 'All three tones hit. Squint at them.' : hit ? `${hit} of ${n} tones hit.` : 'Keep adding strokes until the bar reaches the mark.', hit === n ? 'good' : '');
  }
  meter(b, now, ok) {
    const g = this.g, y = b.y + b.h + 22, m = Math.max(b.target * 1.5, 12); g.clearRect(b.x - 4, b.y + b.h + 6, b.w + 8, 66);
    g.fillStyle = '#e3e8ea'; g.fillRect(b.x, y, b.w, 10); g.fillStyle = ok ? '#1f6b5d' : now > b.target ? COLORS.red : COLORS.ink; g.fillRect(b.x, y, b.w * clamp(now / m), 10);
    g.fillStyle = COLORS.ink; g.fillRect(b.x + b.w * (b.target / m) - 1.5, y - 5, 3, 20); g.font = '500 16px "Shantell Sans Variable"'; g.textAlign = 'left';
    g.fillText(ok ? `${now}%, that is it` : now > b.target ? `${now}%, too dark for ${b.target}%` : `${now}% of ${b.target}%`, b.x, y + 34);
  }

  // ---- the lamp ----
  lamp(o) {
    this.stop(); this.mode = 'lamp'; this.L = { model: 'sphere', tech: 'cross', s: 190, gap: 5.5, edge: true, ...o }; this.lampAt = this.lampAt || [170, 90];
    this.top.className = 'top lamp'; this.top.tabIndex = 0; this.top.setAttribute('aria-label', 'Lamp. Use the arrow keys to move it.'); this.repaint();
  }
  setLamp([x, y]) { this.lampAt = [clamp(x, 24, W - 24), clamp(y, 24, H - 120)]; if (!this.queued) { this.queued = true; requestAnimationFrame(() => { this.queued = false; this.paintLamp(3); }); } }
  key(e) { if (this.mode !== 'lamp') return; const d = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[e.key]; if (!d) return; e.preventDefault(); e.stopPropagation(); this.setLamp([this.lampAt[0] + d[0], this.lampAt[1] + d[1]]); }
  lampItems(g = 2) {
    const o = this.L, d = new Drawing({ seed: 4 }), S = see(o.model, MODELS[o.model], o.s, g), [ox, oy] = S.proj(0, 0, 0), X = 390 - ox, Y = 455 - oy;
    const az = clamp((this.lampAt[0] - 390) / 330, -1, 1) * 1.55, el = clamp(1.42 - (this.lampAt[1] - 30) / 300, 0.22, 1.42), F = field(S, light(S, az, el)), k = o.gap / 5.5;
    d.at(X, Y, 1, () => {
      const t = { hatch: () => { hatch(d, F, { gap: o.gap * 1.1, pen: { pen: 1.2 } }); hatch(d, F, { gap: o.gap * 1.1, shift: 0.5, below: 0.42, pen: { pen: 1.2 } }); }, cross: () => crosshatch(d, F, { gap: o.gap, pen: { pen: 1.1 } }), contour: () => contour(d, F, { near: 3.4 * k, far: 9 * k }), along: () => contour(d, F, { down: true, near: 3.4 * k, far: 9 * k }), stipple: () => stipple(d, F, { near: 2.9 * k, far: 12 * k, r: 1.2 }), scribble: () => scribble(d, F, { near: 4.8 * k, far: 16 * k, pen: { pen: 1.1 } }) };
      t[o.tech](); if (o.edge) outline(d, S, { weight: shadowWeight(F) });
    });
    return d.items;
  }
  paintLamp(g = 2) {
    const it = this.lampItems(g); this.clear(this.g); paintAll(this.g, it); this.on.strokes(it.length); this.clear(this.t);
    const t = this.t, [x, y] = this.lampAt, a = Math.atan2(310 - y, 390 - x);
    t.save(); t.translate(x, y); t.rotate(a - Math.PI / 2); t.fillStyle = 'rgba(255,201,60,.16)'; t.beginPath(); t.moveTo(-13, 8); t.lineTo(13, 8); t.lineTo(56, 120); t.lineTo(-56, 120); t.fill(); t.restore();
    t.lineWidth = 2.4; t.strokeStyle = COLORS.ink; t.fillStyle = '#ffc93c'; t.beginPath(); t.arc(x, y, 17, 0, 7); t.fill(); t.stroke();
    for (let i = 0; i < 8; i++) { const q = (i / 8) * 6.283; t.beginPath(); t.moveTo(x + Math.cos(q) * 23, y + Math.sin(q) * 23); t.lineTo(x + Math.cos(q) * 30, y + Math.sin(q) * 30); t.stroke(); }
  }
}
const dense = p => { const o = []; for (let i = 1; i < p.length; i++) { const l = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.max(1, Math.round(l / 8)); for (let j = 0; j < n; j++) o.push([lerp(p[i - 1][0], p[i][0], j / n), lerp(p[i - 1][1], p[i][1], j / n)]); } o.push(p[p.length - 1]); return o; };
const near = (pts, q) => { let b = 1e9, k = 0; pts.forEach((p, i) => { const d = (p[0] - q[0]) ** 2 + (p[1] - q[1]) ** 2; if (d < b) { b = d; k = i; } }); return [Math.sqrt(b), k]; };
