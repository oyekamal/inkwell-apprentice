// Printable pages. sheet.html?l=hatching prints one lesson, ?l=all prints the whole workbook.
import '@fontsource-variable/shantell-sans';
import '@fontsource-variable/atkinson-hyperlegible-next';
import { LESSONS, MODULES, drawPage, drawStep } from './course.js';
import { PW, PH } from './lessons/help.js';
import { toSVG, W, H } from './ink.js';
const id = new URLSearchParams(location.search).get('l') || 'all', all = id === 'all', list = all ? LESSONS : LESSONS.filter(l => l.id === id);
let n = all ? 2 : 0; const start = {};
const page = (l, i) => { n++; start[l.id] ??= n; return `<section class="pg"><div class="hd"><h1><small>Lesson ${l.n}, ${l.mod.toLowerCase()}</small>${l.title}</h1><div>Pen: ${l.pen}<br>Date: ______________</div></div>${toSVG(drawPage(l, i), PW, PH)}<div class="ft"><span>Inkwell Apprentice</span><span>Black: look. Grey: trace. Blue: your turn.</span><span>${all ? n : `Page ${i + 1} of ${l.sheet.length}`}</span></div></section>`; };
const body = list.map(l => l.sheet.map((_, i) => page(l, i)).join('')).join('');
const front = !all ? '' : `<section class="pg cover"><div><h1>Inkwell Apprentice</h1><p>The practice book. ${LESSONS.length} lessons in black ink, from your first line to a finished owl.</p></div>${toSVG(drawStep(LESSONS[0], 0), W, H)}<p>This book belongs to ______________________</p></section>
<section class="pg idx"><h1>How to use this book</h1><div class="how" style="border:0"><p><b>Look</b>Black drawings are examples. Study one before you touch the paper.</p><p><b>Trace</b>Go over the grey ones with your pen, slowly at first.</p><p><b>Your turn</b>Blue lines are only guides. Fill them, ignore them, improve them.</p></div>${MODULES.map(m => `<h2>${m.name}</h2>${m.lessons.map(l => `<div><span>${l.n}. ${l.title}</span>${start[l.id]}</div>`).join('')}`).join('')}</section>`;
document.body.innerHTML = front + body;
await document.fonts.ready;
document.title = all ? 'Inkwell Apprentice workbook' : `${list[0].title}, practice pages`;
document.body.dataset.ready = '1';
