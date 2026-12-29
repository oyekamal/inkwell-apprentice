// Draws steps off the main thread, so the page never stutters while a picture is worked out.
import { LESSONS, drawStep } from './course.js';
onmessage = ({ data: { key, id, i } }) => postMessage({ key, items: drawStep(LESSONS.find(l => l.id === id), i) });
