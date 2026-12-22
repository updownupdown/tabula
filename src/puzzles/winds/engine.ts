/**
 * Winds (Four Winds): draw straight lines out from the numbered cells, up,
 * down, left or right, until every empty cell is covered. A number is how many
 * cells its lines cover in all. Lines never cross or overlap.
 *
 * Values are per empty cell: which way its number lies (1 up, 2 right,
 * 3 down, 4 left), or 0.
 */
import type { Technique } from '../kit';
import { ladder } from '../ladder';
import { brokenCover, copyLive, countCovers, coverTrials, leavesGap, live, type Live, liveIn, makeCover, onlyGroup, onlyOwner, shared, type Cover, type Opt } from '../cover';

export interface WindsData { rows: number; cols: number; /** Per cell: a number, or 0 for an empty cell. */ nums: number[] }
export interface Winds extends WindsData { keys: number[]; cover: Cover }
const DR = [0, -1, 0, 1, 0], DC = [0, 0, 1, 0, -1];
/** A cell reached going one way has its number the other way. */
export const back = (d: number) => ((d + 1) % 4) + 1;

export function load(d: WindsData): Winds {
  const N = d.nums.length, keys: number[] = [], open: number[] = [];
  d.nums.forEach((x, i) => (x ? keys : open).push(i));
  const opts: Opt[] = [];
  keys.forEach((k, group) => {
    const n = d.nums[k], arms = [1, 2, 3, 4].map((dir) => {
      const o: number[] = [];
      let r = Math.floor(k / d.cols) + DR[dir], c = (k % d.cols) + DC[dir];
      while (r >= 0 && c >= 0 && r < d.rows && c < d.cols && !d.nums[r * d.cols + c]) { o.push(r * d.cols + c); r += DR[dir]; c += DC[dir]; }
      return o;
    });
    for (let a = 0; a <= Math.min(n, arms[0].length); a++) for (let b = 0; a + b <= n && b <= arms[1].length; b++) for (let c = 0; a + b + c <= n && c <= arms[2].length; c++) {
      const e = n - a - b - c;
      if (e <= arms[3].length) opts.push({ cells: [...arms[0].slice(0, a), ...arms[1].slice(0, b), ...arms[2].slice(0, c), ...arms[3].slice(0, e)], group });
    }
  });
  return { ...d, keys, cover: makeCover(N, open, opts, keys.length) };
}
/** Which way number k lies from cell i. */
export const toward = (p: WindsData, i: number, k: number) => {
  const a = Math.floor(i / p.cols), b = Math.floor(k / p.cols);
  return a === b ? (k > i ? 2 : 4) : b > a ? 3 : 1;
};
/** The number a drawn cell belongs to, or -1. */
export function ownerOf(p: WindsData, i: number, dir: number) {
  let r = Math.floor(i / p.cols), c = i % p.cols;
  for (;;) { r += DR[dir]; c += DC[dir]; if (r < 0 || c < 0 || r >= p.rows || c >= p.cols) return -1; if (p.nums[r * p.cols + c]) return r * p.cols + c; }
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-reach', name: 'Only one can reach', tier: 1, summary: 'A cell that just one number can reach belongs to it, along with every cell on the way.' },
  { id: 'must-stretch', name: 'Has to stretch', tier: 1, summary: 'Even at full length the other ways, a number’s lines fall short, so it must go at least this far here.' },
  { id: 'blocked', name: 'Blocked off', tier: 2, summary: 'Cells a number is sure to cover are closed to every other number, which shortens their reach.' },
  { id: 'gap', name: 'Leaves a gap', tier: 3, summary: 'Drawn like this, a number would leave a cell nobody can reach, or another number without room.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try one way to draw a number and follow the easier steps. If a cell ends up out of reach, that way is out.' },
];

const L = ladder<Winds, Live>({
  techniques: TECHNIQUES,
  blank: (p) => new Uint8Array(p.nums.length),
  done: (p, v) => p.cover.cells.every((i) => v[i]),
  start: (p, v) => {
    const mine: number[][] = p.keys.map(() => []);
    for (const i of p.cover.cells) if (v[i]) { const k = p.keys.indexOf(ownerOf(p, i, v[i])); if (k >= 0) mine[k].push(i); }
    return live(p.cover, (o) => o.cells.every((i) => !v[i] || v[i] === toward(p, i, p.keys[o.group])) && mine[o.group].every((i) => o.cells.includes(i)));
  },
  copy: copyLive,
  broken: (p, c) => brokenCover(p.cover, c),
  elims: {
    // What a number must cover shows up as soon as its ways are listed.
    'must-stretch': (p, c) => onlyGroup(p.cover, c),
    'one-reach': (p, c) => onlyOwner(p.cover, c),
    blocked: (p, c) => shared(p.cover, c),
    gap: (p, c) => leavesGap(p.cover, c),
  },
  // Whatever every way to draw a number covers is certain, right out from the number.
  settled: (p, c, v) => p.keys.flatMap((k, g) => {
    if (!c.group[g]) return [];
    const ks = liveIn(p.cover, c, g);
    let cells = p.cover.opts[ks[0]].cells;
    for (const x of ks) { if (!cells.length) break; const o = p.cover.opts[x].cells; cells = cells.filter((i) => o.includes(i)); }
    const set = cells.filter((i) => !v[i]).map((i) => ({ i, v: toward(p, i, k) }));
    return set.length ? [{ set, focus: [k] }] : [];
  }),
  trials: (p, c) => coverTrials(p.cover, c),
});
export const deductions = L.deductions, grade = L.grade;

export function solve(p: Winds, limit = 2, maxNodes = 40000): { count: number; first?: number[] } {
  const s = countCovers(p.cover, limit, maxNodes);
  if (!s.first) return { count: s.count };
  const v = new Array(p.nums.length).fill(0);
  for (const k of s.first) { const o = p.cover.opts[k]; for (const i of o.cells) v[i] = toward(p, i, p.keys[o.group]); }
  return { count: s.count, first: v };
}
/** Every cell covered, each number's cells joined to it in straight runs and adding up. */
export function isSolved(p: Winds, v: ArrayLike<number>) {
  const n = new Map<number, number>(p.keys.map((k) => [k, 0]));
  for (const i of p.cover.cells) {
    if (!v[i]) return false;
    const next = i + DR[v[i]] * p.cols + DC[v[i]], k = ownerOf(p, i, v[i]);
    if (k < 0 || (!p.nums[next] && v[next] !== v[i])) return false;
    n.set(k, n.get(k)! + 1);
  }
  return p.keys.every((k) => n.get(k) === p.nums[k]);
}
