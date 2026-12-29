// npm test : every step and practice page draws, stays on the paper, and has its PDF.
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { LESSONS, drawStep, drawPage } from '../src/course.js';
import { W, H } from '../src/ink.js';
import { pack } from '../src/pack.js';
import { PW, PH } from '../src/lessons/help.js';

const inside = (items, w, h, pad, name) => items.forEach(it => (it.p || [[it.x, it.y]]).forEach(([x, y]) => {
  assert(Number.isFinite(x) && Number.isFinite(y), `${name}: a point is not a number`);
  if (it.k !== 'm') assert(x > -pad && x < w + pad && y > -pad && y < h + pad, `${name}: ink off the page at ${x | 0},${y | 0}`);
}));
const prebuilt = JSON.parse(readFileSync(new URL('../src/prebuilt.json', import.meta.url)));
let steps = 0, pages = 0;
for (const l of LESSONS) {
  assert(l.goals.length && l.steps.length > 3 && l.sheet.length, `${l.id} is incomplete`);
  l.steps.forEach((s, i) => { const it = drawStep(l, i); assert(it.length || s.pad || s.live, `${l.id}/${i + 1} is empty`); inside(it, W, H, 260, `${l.id}/${i + 1}`); steps++;
    if (prebuilt.includes(`${l.id}/${i}`)) assert.equal(JSON.stringify(pack(it)), readFileSync(new URL(`../public/steps/${l.id}-${i}.json`, import.meta.url), 'utf8'), `${l.id}/${i + 1} is out of date, run npm run steps`); });
  l.sheet.forEach((_, i) => { inside(drawPage(l, i), PW, PH, 6, `${l.id} page ${i + 1}`); pages++; });
  assert(existsSync(new URL(`../public/practice/${l.pdf}`, import.meta.url)), `${l.pdf} is missing, run npm run practice`);
}
console.log(`${LESSONS.length} lessons, ${steps} steps, ${pages} practice pages: all fine`);
