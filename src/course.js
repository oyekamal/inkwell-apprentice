import a from './lessons/a.js';
import b from './lessons/b.js';
import { Drawing } from './ink.js';
import { PW, PH } from './lessons/help.js';

export const LESSONS = [...a, ...b].map((l, i) => ({ ...l, n: i + 1, pdf: `${String(i + 1).padStart(2, '0')}-${l.id}.pdf` }));
export const MODULES = [...new Set(LESSONS.map(l => l.mod))].map(name => ({ name, lessons: LESSONS.filter(l => l.mod === name) }));

export function drawStep(lesson, i) {
  const d = new Drawing({ seed: lesson.n * 31 + i });
  lesson.steps[i].draw(d);
  return d.items;
}
export function drawPage(lesson, i) {
  const d = new Drawing({ seed: lesson.n * 77 + i, w: PW, h: PH });
  lesson.sheet[i](d);
  return d.items;
}
