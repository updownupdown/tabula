/**
 * Liars: everyone in the crowd says how many liars stand next to them, corners
 * included. Honest people give the right number and liars a wrong one.
 *
 * Values are per person: 1 liar, 2 honest, 0 not decided.
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

export const LIAR = 1, HONEST = 2;
export interface LiarsData { rows: number; cols: number; says: number[]; /** People already found out, as [person, 1 liar or 2 honest]. */ known?: [number, number][] }
export interface Liars extends LiarsData { near: number[][]; givens: Uint8Array }

export function load(d: LiarsData): Liars {
  const near = d.says.map((_, i) => {
    const r = Math.floor(i / d.cols), c = i % d.cols, o: number[] = [];
    for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if ((a || b) && r + a >= 0 && c + b >= 0 && r + a < d.rows && c + b < d.cols) o.push((r + a) * d.cols + c + b);
    return o;
  });
  const givens = new Uint8Array(d.says.length);
  for (const [i, v] of d.known ?? []) givens[i] = v;
  return { ...d, near, givens };
}

export const TECHNIQUES: Technique[] = [
  { id: 'cant-be', name: 'Can’t be true', tier: 1, summary: 'The number is more than the liars there could be, or fewer than those already found. Whoever says it is lying.' },
  { id: 'honest-count', name: 'Trust the honest', tier: 1, summary: 'An honest person’s number is right: once it is reached the rest around them are honest, and if everyone left is needed they are all liars.' },
  { id: 'must-be', name: 'It has to be true', tier: 2, summary: 'Everyone around is known and the number is right, so this person is honest.' },
  { id: 'catch-lie', name: 'Keep the lie a lie', tier: 2, summary: 'A liar’s number must be wrong. If one neighbour is left, they are whichever keeps it wrong.' },
  { id: 'if-honest', name: 'Would it hold?', tier: 3, summary: 'Suppose someone is honest, and see what their number makes of the people around them. If that leaves anyone impossible, they are lying.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Suppose someone is honest and follow the easier steps. If the crowd can’t agree, they are a liar.' },
];

/** Per person: bit 0 can be a liar, bit 1 can be honest. */
type C = Uint8Array;
const tally = (p: Liars, c: C, i: number) => { let liars = 0, open = 0; for (const j of p.near[i]) { if (c[j] === 1) liars++; else if (c[j] === 3) open++; } return { liars, open }; };
const bad = (p: Liars, c: C, i: number) => {
  if (!c[i]) return true;
  const { liars, open } = tally(p, c, i), n = p.says[i];
  const can = n >= liars && n <= liars + open, must = !open && liars === n;
  return (c[i] === 2 && !can) || (c[i] === 1 && must);
};

const L = ladder<Liars, C>({
  techniques: TECHNIQUES,
  blank: (p) => p.givens.slice(),
  done: (p, v) => p.says.every((_, i) => v[i]),
  start: (p, v) => Uint8Array.from(p.says, (_, i) => v[i] || 3),
  copy: (c) => c.slice(),
  broken: (p, c) => p.says.some((_, i) => bad(p, c, i)),
  elims: {
    'cant-be': (p, c) => {
      let hit = false;
      p.says.forEach((n, i) => { const t = tally(p, c, i); if (c[i] === 3 && (n < t.liars || n > t.liars + t.open)) { c[i] = 1; hit = true; } });
      return hit;
    },
    'honest-count': (p, c) => {
      let hit = false;
      p.says.forEach((n, i) => {
        if (c[i] !== 2) return;
        const t = tally(p, c, i);
        if (!t.open || (t.liars !== n && t.liars + t.open !== n)) return;
        for (const j of p.near[i]) if (c[j] === 3) c[j] = t.liars === n ? 2 : 1;
        hit = true;
      });
      return hit;
    },
    'must-be': (p, c) => {
      let hit = false;
      p.says.forEach((n, i) => { const t = tally(p, c, i); if (c[i] === 3 && !t.open && t.liars === n) { c[i] = 2; hit = true; } });
      return hit;
    },
    'catch-lie': (p, c) => {
      let hit = false;
      p.says.forEach((n, i) => {
        if (c[i] !== 1) return;
        const t = tally(p, c, i);
        if (t.open !== 1 || (n !== t.liars && n !== t.liars + 1)) return;
        for (const j of p.near[i]) if (c[j] === 3) c[j] = n === t.liars ? 1 : 2;
        hit = true;
      });
      return hit;
    },
    'if-honest': (p, c) => {
      let hit = false;
      for (let i = 0; i < c.length; i++) for (const x of [2, 1]) {
        if (c[i] !== 3) continue;
        // Take what this alone would settle around them, then see if anyone nearby is left impossible.
        const t = c.slice();
        t[i] = x;
        const q = tally(p, t, i);
        if (x === 2 && (q.liars === p.says[i] || q.liars + q.open === p.says[i])) for (const j of p.near[i]) if (t[j] === 3) t[j] = q.liars === p.says[i] ? 2 : 1;
        const near = new Set([i, ...p.near[i], ...p.near[i].flatMap((j) => (t[j] !== c[j] ? p.near[j] : []))]);
        if ([...near].some((j) => bad(p, t, j))) { c[i] = 3 - x; hit = true; }
      }
      return hit;
    },
  },
  settled: (p, c, v) => p.says.flatMap((_, i) => (!v[i] && c[i] !== 3 ? [{ set: [{ i, v: c[i] }], focus: [i, ...p.near[i].filter((j) => v[j])] }] : [])),
  trials: (_p, c) => {
    const out: Trial<C>[] = [];
    for (let i = 0; i < c.length; i++) if (c[i] === 3) for (const x of [2, 1]) out.push({ take: (t) => { t[i] = x; }, drop: (t) => { t[i] = 3 - x; } });
    return out;
  },
});
export const deductions = L.deductions, grade = L.grade;

export function solve(p: Liars, limit = 2): { count: number; first?: number[] } {
  const c = Uint8Array.from(p.givens, (x) => x || 3);
  let count = 0, first: number[] | undefined;
  const go = (i: number) => {
    if (i === c.length) { count++; first ??= Array.from(c); return; }
    const was = c[i];
    for (const x of was === 3 ? [1, 2] : [was]) {
      c[i] = x;
      if (count < limit && !bad(p, c, i) && !p.near[i].some((j) => bad(p, c, j))) go(i + 1);
    }
    c[i] = was;
  };
  go(0);
  return { count, first };
}
export const isSolved = (p: Liars, v: ArrayLike<number>) => p.says.every((n, i) => v[i] && (p.near[i].filter((j) => v[j] === LIAR).length === n) === (v[i] === HONEST));
