/**
 * Number Fit: put the listed numbers into the grid, crossword style, each used
 * once. Where two numbers cross they share a digit.
 *
 * Values are per cell: a digit 1 to 9, or 0 (dark cells stay 0).
 */
import type { Technique } from '../kit';
import { ladder, type Trial } from '../ladder';

export interface NumfitData { rows: number; cols: number; dark: number[]; list: string[]; /** Digits printed at the start, per cell (or 0). */ givens: number[] }
export interface Numfit extends NumfitData { block: Uint8Array; slots: number[][]; at: number[][] }

export function slotsOf(rows: number, cols: number, dark: ArrayLike<number>) {
  const out: number[][] = [];
  const run = (cells: number[]) => {
    let cur: number[] = [];
    for (const i of [...cells, -1]) { if (i >= 0 && !dark[i]) cur.push(i); else { if (cur.length > 1) out.push(cur); cur = []; } }
  };
  for (let r = 0; r < rows; r++) run(Array.from({ length: cols }, (_, c) => r * cols + c));
  for (let c = 0; c < cols; c++) run(Array.from({ length: rows }, (_, r) => r * cols + c));
  return out;
}
export function load(d: NumfitData): Numfit {
  const block = new Uint8Array(d.rows * d.cols);
  for (const i of d.dark) block[i] = 1;
  const slots = slotsOf(d.rows, d.cols, block), at: number[][] = Array.from(block, () => []);
  slots.forEach((s, k) => s.forEach((i) => at[i].push(k)));
  return { ...d, block, slots, at };
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-number', name: 'Only one fits', tier: 1, summary: 'Just one number of the right length matches the digits already in an entry.' },
  { id: 'one-entry', name: 'Only one place', tier: 1, summary: 'A number that fits in just one entry must go there.' },
  { id: 'crossing', name: 'Check the crossing', tier: 2, summary: 'A number whose digit matches nothing the crossing entry could hold can be ruled out.' },
  { id: 'few-left', name: 'Shared out', tier: 3, summary: 'Two entries can hold only the same two numbers, so no other entry gets either.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try a number in an entry and follow the easier steps. If another entry is left with nothing, it doesn’t go there.' },
];

/** The numbers each entry could still hold, as indices into the list. */
type C = number[][];
const cut = (c: C, k: number, f: (w: number) => boolean) => { const o = c[k].filter(f); if (o.length === c[k].length) return false; c[k] = o; return true; };

const L = ladder<Numfit, C>({
  techniques: TECHNIQUES,
  blank: (p) => Uint8Array.from(p.givens),
  done: (p, v) => p.at.every((a, i) => !a.length || v[i]),
  start: (p, v) => {
    const c = p.slots.map((s) => p.list.map((_, w) => w).filter((w) => p.list[w].length === s.length && s.every((i, k) => !v[i] || +p.list[w][k] === v[i])));
    // Numbers already written in full are used up.
    const gone = new Set<number>();
    p.slots.forEach((s, k) => { if (s.every((i) => v[i]) && c[k].length) { gone.add(c[k][0]); c[k] = [c[k][0]]; } });
    p.slots.forEach((s, k) => { if (!s.every((i) => v[i])) c[k] = c[k].filter((w) => !gone.has(w)); });
    return c;
  },
  copy: (c) => c.map((x) => x.slice()),
  broken: (_p, c) => c.some((x) => !x.length),
  elims: {
    'one-number': (_p, c) => {
      let hit = false;
      for (let k = 0; k < c.length; k++) if (c[k].length === 1) for (let j = 0; j < c.length; j++) if (j !== k && cut(c, j, (w) => w !== c[k][0])) hit = true;
      return hit;
    },
    'one-entry': (p, c) => {
      const n = new Array(p.list.length).fill(0), at = new Array(p.list.length).fill(-1);
      c.forEach((ws, k) => ws.forEach((w) => { n[w]++; at[w] = k; }));
      if (n.some((x) => !x)) { c[0] = []; return true; }
      let hit = false;
      n.forEach((x, w) => { if (x === 1 && c[at[w]].length > 1) { c[at[w]] = [w]; hit = true; } });
      return hit;
    },
    crossing: (p, c) => {
      let hit = false;
      p.at.forEach((a, i) => {
        if (a.length < 2) return;
        const [x, y] = a, kx = p.slots[x].indexOf(i), ky = p.slots[y].indexOf(i);
        const dx = new Set(c[x].map((w) => p.list[w][kx])), dy = new Set(c[y].map((w) => p.list[w][ky]));
        if (cut(c, x, (w) => dy.has(p.list[w][kx]))) hit = true;
        if (cut(c, y, (w) => dx.has(p.list[w][ky]))) hit = true;
      });
      return hit;
    },
    'few-left': (_p, c) => {
      let hit = false;
      for (let a = 0; a < c.length; a++) if (c[a].length === 2) for (let b = a + 1; b < c.length; b++) if (c[b].length === 2 && c[b][0] === c[a][0] && c[b][1] === c[a][1]) for (let k = 0; k < c.length; k++) if (k !== a && k !== b && cut(c, k, (w) => !c[a].includes(w))) hit = true;
      return hit;
    },
  },
  settled: (p, c, v) => c.flatMap((ws, k) => {
    if (ws.length !== 1) return [];
    const set = p.slots[k].map((i, j) => ({ i, v: +p.list[ws[0]][j] })).filter((x) => !v[x.i]);
    return set.length ? [{ set, focus: p.slots[k] }] : [];
  }),
  trials: (_p, c) => {
    const o: Trial<C>[] = [];
    for (const k of [...c.keys()].filter((x) => c[x].length > 1).sort((a, b) => c[a].length - c[b].length)) for (const w of c[k]) o.push({ take: (t) => { t[k] = [w]; }, drop: (t) => { t[k] = t[k].filter((x) => x !== w); } });
    return o;
  },
});
export const deductions = L.deductions, grade = L.grade;

/** Whole answers, up to limit; -1 if it gave up. */
export function solve(p: Numfit, limit = 2, maxNodes = 40000): { count: number; first?: number[] } {
  const v = p.givens.slice(), used = new Uint8Array(p.list.length), done = new Uint8Array(p.slots.length);
  let count = 0, nodes = 0, first: number[] | undefined;
  const fit = (k: number) => p.list.map((_, w) => w).filter((w) => !used[w] && p.list[w].length === p.slots[k].length && p.slots[k].every((i, j) => !v[i] || v[i] === +p.list[w][j]));
  const go = () => {
    if (count >= limit || ++nodes > maxNodes) return;
    let best = -1, ws: number[] = [];
    for (let k = 0; k < p.slots.length; k++) if (!done[k]) { const f = fit(k); if (best < 0 || f.length < ws.length) { best = k; ws = f; if (!f.length) return; } }
    if (best < 0) { count++; first ??= v.slice(); return; }
    done[best] = 1;
    for (const w of ws) {
      const put: number[] = [];
      p.slots[best].forEach((i, j) => { if (!v[i]) { v[i] = +p.list[w][j]; put.push(i); } });
      used[w] = 1;
      go();
      used[w] = 0;
      for (const i of put) v[i] = 0;
    }
    done[best] = 0;
  };
  go();
  return { count: nodes > maxNodes && count < limit ? -1 : count, first };
}
export const isSolved = (p: Numfit, v: ArrayLike<number>) => p.slots.map((s) => s.map((i) => v[i]).join('')).sort().join() === p.list.slice().sort().join();
