// Some drawings take a second or more to work out, longer on a phone. Save those as files.
// Run after changing any drawing code: npm run steps   (npm test fails if they are out of date)
import { mkdirSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { LESSONS, drawStep } from '../src/course.js';
import { pack } from '../src/pack.js';
const dir = new URL('../public/steps/', import.meta.url); mkdirSync(dir, { recursive: true });
for (const f of readdirSync(dir)) if (f.endsWith('.json')) rmSync(new URL(f, dir));
const list = []; let size = 0;
for (const l of LESSONS) l.steps.forEach((s, i) => {
  const t = performance.now(), it = drawStep(l, i), ms = performance.now() - t; if (ms < 120 && !(l.n === 1 && i === 0)) return;
  const j = JSON.stringify(pack(it)); size += j.length; writeFileSync(new URL(`${l.id}-${i}.json`, dir), j); list.push(`${l.id}/${i}`);
});
writeFileSync(new URL('../src/prebuilt.json', import.meta.url), JSON.stringify(list));
console.log(list.length, 'steps saved,', size >> 10, 'KB');
