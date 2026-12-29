// Rounds a drawing for storage: a twentieth of a unit is finer than any screen shows.
const r = v => (typeof v === 'number' ? Math.round(v * 20) / 20 : v);
export const pack = items => items.map(it => Object.fromEntries(Object.entries(it).filter(([, v]) => v !== undefined && typeof v !== 'function').map(([k, v]) => [k, k === 'p' ? v.map(q => q.map(r)) : r(v)])));
