import '@fontsource-variable/shantell-sans';
import '@fontsource-variable/atkinson-hyperlegible-next';
import './style.css';
import { LESSONS, MODULES, drawStep } from './course.js';
import { Stage } from './stage.js';
import { Drawing, toSVG } from './ink.js';
import { MODELS } from './form.js';
import { put, head, PW, PH } from './lessons/help.js';
import prebuilt from './prebuilt.json';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('ink:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('ink:' + k, JSON.stringify(v)); } catch { /* private mode: progress lasts for this visit only */ } } };
const pdf = l => `practice/${l.pdf}`, thumb = (l, i = 1) => `practice/${l.pdf.replace('.pdf', '')}-${i}.webp`;
const done = new Set(store.get('done', []));
let lesson = LESSONS[0], step = 0, view = 'learn', stage;

const I = { // small line icons
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>', check: '<path d="M5 13l5 5 9-11"/>', down: '<path d="M12 4v11m-5-5l5 5 5-5M5 20h14"/>', replay: '<path d="M5 12a7 7 0 1 0 2.2-5.1M5 4v4h4"/>', pause: '<path d="M9 5v14M15 5v14"/>', play: '<path d="M8 5l11 7-11 7z"/>', left: '<path d="M14 6l-6 6 6 6"/>', right: '<path d="M10 6l6 6-6 6"/>', chev: '<path d="M9 6l6 6-6 6"/>', moon: '<path d="M19 14.5A7.5 7.5 0 0 1 9.5 5a7.5 7.5 0 1 0 9.5 9.5z"/>', undo: '<path d="M8 9H15a4.5 4.5 0 0 1 0 9H8M8 9l3.5-3.5M8 9l3.5 3.5"/>', wipe: '<path d="M6 7h12M9 7V5h6v2M8 7l1 12h6l1-12"/>', print: '<path d="M7 9V4h10v5M7 17H4v-7h16v7h-3M7 14h10v6H7z"/>',
  site: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c-5 5-5 13 0 18 5-5 5-13 0-18"/>', github: '<path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.9a3.4 3.4 0 0 0-.9-2.6c3.1-.4 6.4-1.5 6.4-7a5.4 5.4 0 0 0-1.5-3.8 5 5 0 0 0-.1-3.8s-1.2-.3-3.9 1.5a13 13 0 0 0-7 0C6.3.6 5.1.9 5.1.9A5 5 0 0 0 5 4.7a5.4 5.4 0 0 0-1.5 3.8c0 5.4 3.3 6.6 6.4 7A3.4 3.4 0 0 0 9 18.1V22"/>', linkedin: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 11v6M12 17v-6m0 2.5a2.5 2.5 0 0 1 5 0V17M8 7.5v.1"/>', instagram: '<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><path d="M17 7v.1"/>', youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="M10 9l5 3-5 3z"/>', x: '<path d="M4 4h4l12 16h-4zM4 20l6.5-7M20 4l-6.5 7"/>',
};
const icon = n => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${I[n]}</svg>`;
const MADE_BY = [ // Kamal's own published profiles
  ['site', "Kamal's portfolio", 'https://oykamal.netlify.app'], ['github', 'Kamal on GitHub', 'https://github.com/oyekamal'], ['linkedin', 'Kamal on LinkedIn', 'https://www.linkedin.com/in/oykamal/'],
  ['instagram', 'Kamal on Instagram', 'https://www.instagram.com/oykamal/'], ['youtube', 'Kamal on YouTube', 'https://www.youtube.com/@oykamal'], ['x', 'Kamal on X', 'https://x.com/oykamal'],
];
const bottle = `<svg class="bottle" viewBox="0 0 48 56" aria-hidden="true"><defs><clipPath id="bot"><path d="M17 14h14v5l10 9v20a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V28l10-9z"/></clipPath></defs><g clip-path="url(#bot)"><rect x="0" y="0" width="48" height="56" class="glass"/><path class="level" d="M-24 0q6-3 12 0t12 0 12 0 12 0 12 0 12 0 12 0V60H-24z"/></g><path d="M17 14h14v5l10 9v20a4 4 0 0 1-4 4H11a4 4 0 0 1-4-4V28l10-9z" class="edge"/><rect x="14" y="5" width="20" height="9" rx="2" class="cap"/></svg>`;

$('#app').innerHTML = `
<header>
  <button class="only-small icon-btn" id="menu" aria-label="Open lesson list" aria-expanded="false">${icon('menu')}</button>
  <a class="brand" href="#">${bottle}<span>Inkwell Apprentice</span></a>
  <nav aria-label="Main">${[['learn', 'Lessons'], ['lab', 'Light lab'], ['pages', 'Practice pages']].map(([k, t]) => `<a href="#${k === 'learn' ? '' : k}" data-view="${k}">${t}</a>`).join('')}</nav>
  <button class="icon-btn" id="night" aria-label="Night mode" aria-pressed="false">${icon('moon')}</button>
</header>
<aside id="tree" aria-label="Lessons"><div class="mods"></div><div class="progress">${bottle}<div><b></b><span></span></div></div><div class="made"><p>Made by Kamal</p><ul>${MADE_BY.map(([i, t, u]) => `<li><a href="${u}" target="_blank" rel="noopener" aria-label="${t}" title="${t}">${icon(i)}</a></li>`).join('')}</ul></div></aside>
<div id="shade"></div>
<main>
  <div class="learn">
    <div class="title"><h1></h1><p></p></div>
    <section class="sheet" aria-label="Drawing">
      <i class="tape a"></i><i class="tape b"></i>
      <div class="bar"><div class="chips"><span class="chip pen"></span><span class="chip strokes" aria-hidden="true"></span></div><p class="say" role="status"></p><div class="tools"></div></div>
      <div class="paper"><canvas class="base" role="img"></canvas><canvas class="top"></canvas><div class="onpaper" hidden></div></div>
    </section>
    <ol class="ruler" aria-label="Steps in this lesson"></ol>
  </div>
  <div class="note">
    <div class="words" aria-live="polite"><span class="tag"></span><h2></h2><div class="body"></div></div>
    <div class="go"><button class="btn back">${icon('left')}Back</button><button class="btn main next"></button></div>
    <p class="keys">Arrow keys change step.<br>R draws again. Space pauses.</p>
  </div>
  <div class="side"><div class="goals"><h3>By the end you can</h3><ul></ul></div><a class="take" download><img alt="" loading="lazy"><span><b>Practice page</b><small></small><em>${icon('down')}Download PDF</em></span></a></div>
</main>
<section id="view-lab" hidden></section>
<section id="view-pages" hidden></section>
<p id="toast" role="status" hidden></p>`;

// ---------- drawing service ----------
const cache = new Map(), waiting = new Map(); let worker = null;
try { worker = new Worker(new URL('./draw.worker.js', import.meta.url), { type: 'module' }); worker.onmessage = ({ data }) => { cache.set(data.key, data.items); waiting.get(data.key)?.(data.items); waiting.delete(data.key); }; worker.onerror = () => { worker = null; for (const [k, r] of waiting) { const [id, i] = k.split('/'); const it = drawStep(LESSONS.find(l => l.id === id), +i); cache.set(k, it); r(it); } waiting.clear(); }; } catch { worker = null; }
async function getItems(l, i) {
  const key = `${l.id}/${i}`; if (cache.has(key)) return cache.get(key);
  if (prebuilt.includes(key)) try { const r = await fetch(`steps/${l.id}-${i}.json`); if (r.ok) { const it = await r.json(); cache.set(key, it); return it; } } catch { /* offline or missing: work it out below */ }
  if (!worker) { const it = drawStep(l, i); cache.set(key, it); return it; }
  return new Promise(r => { const old = waiting.get(key); waiting.set(key, x => { old?.(x); r(x); }); if (!old) worker.postMessage({ key, id: l.id, i }); });
}
const fonts = Promise.all(['500 16px "Shantell Sans Variable"', '700 16px "Shantell Sans Variable"'].map(f => document.fonts.load(f))).catch(() => {});

// ---------- lesson list ----------
function tree() {
  $('.mods').innerHTML = MODULES.map((m, k) => { const n = m.lessons.filter(l => done.has(l.id)).length, open = m.lessons.includes(lesson); return `<details ${open ? 'open' : ''}><summary>${icon('chev')}<span>${m.name}</span><small>${n === m.lessons.length ? icon('check') : `${n}/${m.lessons.length}`}</small></summary><ol>${m.lessons.map(l => `<li><a href="#${l.id}" ${l === lesson && view === 'learn' ? 'aria-current="page"' : ''} class="${done.has(l.id) ? 'did' : ''}"><i>${done.has(l.id) ? icon('check') : l.n}</i>${l.title}</a></li>`).join('')}</ol></details>`; }).join('');
  const n = done.size, t = LESSONS.length; $('.progress b').textContent = n === t ? 'The bottle is full' : `${n} of ${t} lessons`; $('.progress span').textContent = n ? (n === t ? 'Now go and use it up.' : 'The ink rises as you finish lessons.') : 'Finish a lesson to pour some ink.';
  document.documentElement.style.setProperty('--ink-level', `${n ? 46 - 27 * (n / t) : 54}px`);
}

// ---------- a step ----------
const stepsOf = l => [...l.steps.map(s => s.name), 'On paper'];
function tools(kind) {
  const b = (id, ic, t) => `<button class="tool" data-do="${id}">${icon(ic)}<span>${t}</span></button>`;
  $('.tools').innerHTML = kind === 'pad' ? b('undo', 'undo', 'Undo') + b('wipe', 'wipe', 'Clear') : kind === 'play' ? b('replay', 'replay', 'Draw again') + b('pause', 'pause', 'Pause') : '';
}
async function show() {
  const l = lesson, i = step, last = i === l.steps.length, s = l.steps[i], names = stepsOf(l);
  document.title = `${l.title}, Inkwell Apprentice`;
  $('.title h1').textContent = l.title; $('.title p').textContent = l.blurb;
  $('.chip.pen').textContent = `${l.pen} pen${/ (and|to) /.test(l.pen) ? 's' : ''}`; $('.say').textContent = ''; $('.say').className = 'say';
  $('.ruler').innerHTML = names.map((n, k) => `<li class="${k < i ? 'past' : ''}"><button ${k === i ? 'aria-current="step"' : ''} data-step="${k}"><b>${k + 1}</b><span>${n}</span></button></li>`).join('');
  const cur = $('.ruler [aria-current]'), ru = $('.ruler'); ru.scrollTo({ left: cur.offsetLeft - ru.clientWidth / 2 + cur.offsetWidth / 2, behavior: 'smooth' });
  const w = $('.words'); w.scrollTop = 0; $('.tag', w).textContent = last ? 'Practice' : s.tag; $('.tag', w).dataset.t = last ? 'Practice' : s.tag;
  $('h2', w).textContent = last ? 'Now with real ink' : s.title;
  $('.body', w).innerHTML = last ? `<p>Print the practice ${l.sheet.length > 1 ? 'pages' : 'page'} on plain A4 paper and draw straight on ${l.sheet.length > 1 ? 'them' : 'it'}. Look at the black example, trace the grey one, then fill the blue one on your own. Bad pages are part of it, so print two copies.</p>` : s.text.map(t => `<p>${t}</p>`).join('') + (s.tip ? `<p class="tip">${s.tip}</p>` : '');
  $('.back').disabled = i === 0 && l.n === 1; const nx = LESSONS[l.n];
  $('.next').innerHTML = last ? (done.has(l.id) ? (nx ? `Next lesson: ${nx.title}` : 'Back to the start') : 'I did it, pour the ink') + icon('right') : `Next: ${names[i + 1]}${icon('right')}`;
  const n = l.goals.length; $('.goals ul').innerHTML = l.goals.map((g, k) => `<li class="${done.has(l.id) || i >= Math.ceil(((k + 1) * l.steps.length) / n) ? 'did' : ''}"><i>${icon('check')}</i>${g}</li>`).join('');
  const t = $('.take'); t.href = pdf(l); t.download = `inkwell-${l.pdf}`; $('img', t).src = thumb(l); $('small', t).textContent = `${l.sheet.length} A4 page${l.sheet.length > 1 ? 's' : ''}, about ${l.min} minutes`;
  const on = $('.onpaper'); on.hidden = !last; $('.sheet').classList.toggle('printing', last);
  $('.base').setAttribute('aria-label', last ? '' : `Pen drawing for this step: ${s.title}`);
  tree(); $('#tree').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false');
  if (last) { stage.play([], 1); tools(''); on.innerHTML = `<div class="spread">${l.sheet.map((_, k) => `<img src="${thumb(l, k + 1)}" alt="Practice page ${k + 1} for ${l.title}">`).join('')}</div><a class="btn main big" href="${pdf(l)}" download="inkwell-${l.pdf}">${icon('down')}Download the practice PDF</a>${done.has(l.id) ? stamp() : ''}`; if (nx) getItems(nx, 0); return; }
  if (s.live) { tools(''); await fonts; if (l !== lesson || i !== step) return; stage.lamp(s.live); say('Drag the lamp.'); return; }
  tools(s.pad ? 'pad' : 'play'); $('.sheet').classList.add('busy');
  const [items] = await Promise.all([getItems(l, i), fonts]); if (l !== lesson || i !== step || view !== 'learn') return; $('.sheet').classList.remove('busy');
  s.pad ? stage.pad(s.pad, items) : stage.play(items, s.dur || 6);
  if (i + 1 < l.steps.length) getItems(l, i + 1);
}
const stamp = fresh => `<div class="stamp ${fresh ? 'fresh' : ''}" aria-hidden="true"><span>Inked</span></div>`;
const say = (t, c = '') => { const s = $('.say'); s.textContent = t; s.className = `say ${c}`; };
stage = new Stage($('.paper'), { strokes: n => { $('.chip.strokes').textContent = `${n} stroke${n === 1 ? '' : 's'}`; }, state: (p, end) => { const b = $('[data-do=pause]'); if (!b) return; b.disabled = end; b.innerHTML = icon(p || end ? 'pause' : 'play') + `<span>${p || end ? 'Pause' : 'Play'}</span>`; }, say });

function go(l, i) { const h = `#${l.id}${i ? '-' + (i + 1) : ''}`; if (location.hash === h) route(); else location.hash = h; }
function next() {
  if (step < lesson.steps.length) return go(lesson, step + 1);
  if (!done.has(lesson.id)) { done.add(lesson.id); store.set('done', [...done]); tree(); const on = $('.onpaper'); on.insertAdjacentHTML('beforeend', stamp(true)); const nx = LESSONS[lesson.n]; $('.next').innerHTML = (nx ? `Next lesson: ${nx.title}` : 'Back to the start') + icon('right'); $$('.goals li').forEach(e => e.classList.add('did')); $$('.bottle').forEach(b => { b.classList.remove('pour'); void b.getBoundingClientRect(); b.classList.add('pour'); }); return; }
  go(LESSONS[lesson.n] || LESSONS[0], 0);
}
function back() { if (step) go(lesson, step - 1); else if (lesson.n > 1) { const p = LESSONS[lesson.n - 2]; go(p, p.steps.length); } }

// ---------- routes ----------
function route() { // #hatching or #hatching-3
  const [, a = '', b] = location.hash.match(/^#(.*?)(?:-(\d+))?$/) || [];
  view = a === 'lab' || a === 'pages' ? a : 'learn';
  document.body.dataset.view = view; $('main').hidden = view !== 'learn'; $('#view-lab').hidden = view !== 'lab'; $('#view-pages').hidden = view !== 'pages';
  $$('nav a').forEach(e => (e.dataset.view === view ? e.setAttribute('aria-current', 'page') : e.removeAttribute('aria-current')));
  stage.stop();
  if (view === 'learn') { const at = store.get('at', {}); lesson = LESSONS.find(l => l.id === a) || (!a && LESSONS.find(l => l.id === at.id)) || LESSONS[0]; step = a ? Math.min(Math.max(0, (+b || 1) - 1), lesson.steps.length) : at.id === lesson.id ? Math.min(at.step || 0, lesson.steps.length) : 0; store.set('at', { id: lesson.id, step }); stage.resize(); show(); }
  else { tree(); view === 'lab' ? lab() : pages(); scrollTo(0, 0); }
}

// ---------- light lab ----------
let labStage; const L = { model: 'pear', tech: 'cross', gap: 5.5, edge: true };
const SIZE = { sphere: 200, cube: 175, cylinder: 185, cone: 195, pear: 200, apple: 215, mug: 200, egg: 215, vase: 180, bottle: 165, mushroom: 200, still: 145 };
const NAMES = { sphere: 'Ball', cube: 'Box', cylinder: 'Tube', cone: 'Cone', egg: 'Egg', pear: 'Pear', apple: 'Apple', mug: 'Mug', vase: 'Vase', bottle: 'Bottle', mushroom: 'Mushroom', still: 'Still life' };
const TECH = { hatch: 'Hatching', cross: 'Cross-hatching', contour: 'Lines across', along: 'Lines along', stipple: 'Dots', scribble: 'Scribble' };
function lab() {
  document.title = 'Light lab, Inkwell Apprentice'; const el = $('#view-lab');
  if (!labStage) {
    const opts = (n, o, v) => `<fieldset><legend>${n}</legend><div class="opts">${Object.entries(o).map(([k, t]) => `<label><input type="radio" name="${v}" value="${k}" ${L[v] === k ? 'checked' : ''}><span>${t}</span></label>`).join('')}</div></fieldset>`;
    el.innerHTML = `<div class="title"><h1>Light lab</h1><p>Drag the lamp. Every line is worked out again from where the light falls.</p></div><div class="labgrid"><section class="sheet"><i class="tape a"></i><i class="tape b"></i><div class="bar"><div class="chips"><span class="chip strokes"></span></div><p class="say">Drag the lamp, or use the arrow keys.</p></div><div class="paper"><canvas class="base" role="img" aria-label="Your lit drawing"></canvas><canvas class="top"></canvas></div></section>
    <form class="note">${opts('Object', NAMES, 'model')}${opts('Shading', TECH, 'tech')}<label class="range">Space between lines<input type="range" name="gap" min="3.5" max="11" step="0.5" value="${L.gap}"></label><label class="tick"><input type="checkbox" name="edge" checked><span>Draw the outline</span></label><button class="btn main" type="button" id="printlab">${icon('print')}Print as a practice page</button></form></div>`;
    labStage = new Stage($('.paper', el), { strokes: n => { $('.chip', el).textContent = `${n} strokes`; }, state() {}, say() {} });
    $('form', el).addEventListener('input', e => { const t = e.target; L[t.name] = t.type === 'checkbox' ? t.checked : t.type === 'range' ? +t.value : t.value; labStage.lamp({ ...L, s: SIZE[L.model] }); });
    if (window.claude?.use) $('#printlab').remove(); /* a hosted artifact cannot print */ else $('#printlab').addEventListener('click', printLab);
  }
  fonts.then(() => { labStage.resize(); labStage.lamp({ ...L, s: SIZE[L.model] }); });
}
async function printLab() {
  const d = new Drawing({ w: PW, h: PH, seed: 9 }); const y = head(d, 14, 1, `${NAMES[L.model]}, ${TECH[L.tech].toLowerCase()}`, 'The top drawing is your example, lit the way you set the lamp. Shade the blue outline below to match it.');
  d.at(120, y - 40, 0.62, () => { for (const it of labStage.lampItems(2)) d.items.push(scale(it, 0.62, 120, y - 40)); });
  d.with({ c: 'guide', lock: true }, () => put(d, L.model, 350, 890, Math.min(SIZE[L.model] * 1.35, L.model === 'still' ? 150 : 270), { even: 1.4 }));
  $('#print').innerHTML = toSVG(d.items, PW, PH); await document.fonts.ready; window.print();
}
const scale = (it, k, x, y) => ({ ...it, p: it.p?.map(q => [q[0] * k + x, q[1] * k + y, Math.max(0.5, (q[2] || 1) * 0.8)]), x: it.x * k + x, y: it.y * k + y, r: it.r * 0.8 });

// ---------- practice pages ----------
function pages() {
  document.title = 'Practice pages, Inkwell Apprentice'; const n = LESSONS.reduce((s, l) => s + l.sheet.length, 0);
  $('#view-pages').innerHTML = `<div class="title"><h1>Practice pages</h1><p>${n} pages to print and draw on. Look, trace, then draw it yourself.</p></div><div class="shelves"><a class="book" href="practice/inkwell-workbook.pdf" download><img src="practice/inkwell-workbook-1.webp" alt="" width="496" height="702"><span><b>The whole workbook</b><small>All ${n} pages in one PDF, with a cover for your name.</small><em class="btn main">${icon('down')}Download</em></span></a>
  ${MODULES.map(m => `<section class="shelf" style="--n:${m.lessons.length}"><h2>${m.name}</h2><div>${m.lessons.map(l => `<article><a class="leaf ${l.sheet.length > 1 ? 'two' : ''}" href="${pdf(l)}" download="inkwell-${l.pdf}"><img src="${thumb(l)}" alt="" loading="lazy" width="372" height="526"><span class="sr">Download practice PDF:</span><b>${l.title}</b><small>${l.sheet.length} page${l.sheet.length > 1 ? 's' : ''}, ${l.min} minutes</small></a><a class="see" href="#${l.id}">See the lesson</a></article>`).join('')}</div></section>`).join('')}</div>`;
}

// Published as a Claude artifact, the page may not start a download itself. It has to ask the viewer.
async function saveHosted(a) {
  toast('Getting your PDF');
  try {
    const [dl, r] = await Promise.all([window.claude.use('downloads'), fetch(a.href)]);
    if (!dl || !r.ok) throw 0;
    await dl.save({ filename: a.download || a.href.split('/').pop(), data: await r.blob() }); toast('');
  } catch { toast('The PDF was not saved. Try again, or open the course on its own website.'); }
}
let toastTimer; const toast = t => { const e = $('#toast'); e.textContent = t; e.hidden = !t; clearTimeout(toastTimer); toastTimer = setTimeout(() => { e.hidden = true; }, 6000); };

// ---------- events ----------
document.addEventListener('click', e => {
  const file = e.target.closest('a[download]'); if (file && window.claude?.use) { e.preventDefault(); saveHosted(file); return; }
  const d = e.target.closest('[data-do]')?.dataset.do, s = e.target.closest('[data-step]');
  if (d === 'replay') stage.replay(); else if (d === 'pause') stage.toggle(); else if (d === 'wipe') stage.wipe(); else if (d === 'undo') stage.undo(); else if (s) go(lesson, +s.dataset.step);
});
$('.next').addEventListener('click', next); $('.back').addEventListener('click', back);
$('#menu').addEventListener('click', () => { const o = $('#tree').classList.toggle('open'); $('#menu').setAttribute('aria-expanded', o); });
$('#shade').addEventListener('click', () => { $('#tree').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false'); });
const night = on => { document.documentElement.dataset.theme = on ? 'night' : ''; $('#night').setAttribute('aria-pressed', on); store.set('night', on ? 1 : 0); };
$('#night').addEventListener('click', () => night(document.documentElement.dataset.theme !== 'night')); $('#night').setAttribute('aria-pressed', document.documentElement.dataset.theme === 'night');
addEventListener('keydown', e => {
  if (e.key === 'Escape') { $('#tree').classList.remove('open'); $('#menu').setAttribute('aria-expanded', 'false'); }
  if (view !== 'learn' || e.ctrlKey || e.metaKey || e.altKey || e.target.closest('input,textarea')) return;
  if (e.key === 'ArrowRight') next(); else if (e.key === 'ArrowLeft') back(); else if (e.key === 'r' || e.key === 'R') stage.replay(); else if (e.key === ' ' && !e.target.closest('button,a,summary')) { e.preventDefault(); stage.toggle(); }
});
addEventListener('hashchange', route);
route();
