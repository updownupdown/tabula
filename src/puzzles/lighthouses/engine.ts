/**
 * Lighthouses: place one-cell boats in the sea. Each numbered lighthouse
 * counts the boats in its whole row and column together. Boats never touch
 * each other or a lighthouse, not even at a corner, and every boat lies in
 * the row or column of at least one lighthouse.
 *
 * Cell values: 0 unknown, 1 boat, 2 water. Lighthouse cells stay 0.
 */
import type { Deduction, Technique } from '../kit';

export const BOAT = 1, WATER = 2;
export interface LHData { rows: number; cols: number; light: number[] }
export interface LH extends LHData {
  /** For each lighthouse cell: its row (left part, right part) and column (top, bottom) as runs of cells. */
  cross: Map<number, number[][]>;
  lit: boolean[];
  shore: boolean[];
  nb: number[][];
}

export const TECHNIQUES: Technique[] = [
  { id: 'shore', name: 'Shore and dark', tier: 1, summary: 'Boats never touch a lighthouse, so the cells around one are rocks. A cell in no lighthouse’s row or column can’t hold a boat either.' },
  { id: 'touch', name: 'Room to moor', tier: 1, summary: 'Boats never touch, so every cell around a boat is water.' },
  { id: 'full', name: 'Count reached', tier: 1, summary: 'When a lighthouse already sees all its boats, the rest of its row and column is water. When it needs every cell it has left, they’re all boats.' },
  { id: 'spacing', name: 'Spacing', tier: 2, summary: 'Boats in a line need a gap between them, so a run of three free cells holds at most two. When a lighthouse needs as many boats as its lines can possibly hold, they have to go in the only spots that fit.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Suppose a cell holds a boat (or water) and take two easy steps. If a count already breaks, the cell is the other one. A short chain you can follow in your head.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a cell holds a boat and follow the easier steps. If that breaks a lighthouse’s count, it’s water (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: LHData): LH {
  const { rows: R, cols: C, light } = d;
  const cross = new Map<number, number[][]>();
  const lit = new Array(R * C).fill(false), shore = new Array(R * C).fill(false);
  const nb: number[][] = [];
  for (let i = 0; i < R * C; i++) {
    const r = Math.floor(i / C), c = i % C, o: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < R && cc < C) o.push(rr * C + cc);
    }
    nb.push(o);
  }
  for (let i = 0; i < R * C; i++) {
    if (light[i] < 0) continue;
    const r = Math.floor(i / C), c = i % C;
    const left = Array.from({ length: c }, (_, k) => r * C + (c - 1 - k));
    const right = Array.from({ length: C - 1 - c }, (_, k) => r * C + (c + 1 + k));
    const up = Array.from({ length: r }, (_, k) => (r - 1 - k) * C + c);
    const down = Array.from({ length: R - 1 - r }, (_, k) => (r + 1 + k) * C + c);
    cross.set(i, [left, right, up, down]);
    for (const run of [left, right, up, down]) for (const j of run) lit[j] = true;
    for (const j of nb[i]) shore[j] = true;
  }
  return { ...d, cross, lit, shore, nb };
}

const isLight = (p: LH, i: number) => p.light[i] >= 0;
/** Whether cell i can still take a boat as far as fixed facts go. */
const open = (p: LH, v: ArrayLike<number>, i: number) => !isLight(p, i) && v[i] !== WATER && !p.shore[i] && p.lit[i];

type Found = { i: number; v: number; technique: string; focus: number[] };

function simple(p: LH, v: ArrayLike<number>): Found[] {
  const out: Found[] = [];
  const N = p.rows * p.cols;
  for (let i = 0; i < N; i++) {
    if (v[i] || isLight(p, i)) continue;
    if (p.shore[i]) out.push({ i, v: WATER, technique: 'shore', focus: [i, ...p.nb[i].filter((j) => isLight(p, j))] });
    else if (!p.lit[i]) out.push({ i, v: WATER, technique: 'shore', focus: [i] });
    else {
      const boat = p.nb[i].find((j) => v[j] === BOAT);
      if (boat !== undefined) out.push({ i, v: WATER, technique: 'touch', focus: [boat, ...p.nb[boat]] });
    }
  }
  if (out.length) return out;
  for (const [L, runs] of p.cross) {
    const cells = runs.flat();
    const boats = cells.filter((j) => v[j] === BOAT).length;
    const free = cells.filter((j) => !v[j] && open(p, v, j));
    const need = p.light[L] - boats;
    if (!free.length) continue;
    if (need === 0) for (const j of free) out.push({ i: j, v: WATER, technique: 'full', focus: [L, ...cells] });
    else if (need === free.length) for (const j of free) out.push({ i: j, v: BOAT, technique: 'full', focus: [L, ...cells] });
    if (out.length) return out;
  }
  return out;
}

/**
 * Every way a lighthouse's four runs can hold exactly its count, with no two
 * boats side by side. Returns forced values per cell, or null if none fit.
 */
function spacing(p: LH, v: ArrayLike<number>, L: number): Map<number, number> | null {
  const runs = p.cross.get(L)!;
  const seq: number[] = [];
  const brk: boolean[] = [];
  for (const run of runs) run.forEach((j, k) => { seq.push(j); brk.push(k === 0); });
  const n = seq.length, need = p.light[L];
  const can = (k: number) => v[seq[k]] !== WATER && open(p, v, seq[k]);
  const must = (k: number) => v[seq[k]] === BOAT;
  // f[k][c][prev]: can positions k.. finish with c boats still to place, given whether k-1 held a boat (within the same run).
  const memo = new Map<number, boolean>();
  const f = (k: number, c: number, prev: number): boolean => {
    if (c < 0) return false;
    if (k === n) return c === 0;
    const key = (k * 64 + c) * 2 + prev;
    if (memo.has(key)) return memo.get(key)!;
    const pv = brk[k] ? 0 : prev;
    let ok = false;
    if (!must(k) && f(k + 1, c, 0)) ok = true;
    if (!ok && can(k) && !pv && f(k + 1, c - 1, 1)) ok = true;
    memo.set(key, ok);
    return ok;
  };
  if (!f(0, need, 0)) return null;
  const boat = new Uint8Array(n), water = new Uint8Array(n);
  const seen = new Set<number>();
  const walk = (k: number, c: number, prev: number) => {
    if (k === n) return;
    const key = (k * 64 + c) * 2 + prev;
    if (seen.has(key)) return;
    seen.add(key);
    const pv = brk[k] ? 0 : prev;
    if (!must(k) && f(k + 1, c, 0)) { water[k] = 1; walk(k + 1, c, 0); }
    if (can(k) && !pv && f(k + 1, c - 1, 1)) { boat[k] = 1; walk(k + 1, c - 1, 1); }
  };
  walk(0, need, 0);
  const out = new Map<number, number>();
  for (let k = 0; k < n; k++) {
    if (v[seq[k]]) continue;
    if (boat[k] && !water[k]) out.set(seq[k], BOAT);
    else if (water[k] && !boat[k]) out.set(seq[k], WATER);
  }
  return out;
}

function spacingSteps(p: LH, v: ArrayLike<number>): Found[] | null {
  const out: Found[] = [];
  for (const [L, runs] of p.cross) {
    const r = spacing(p, v, L);
    if (!r) return null;
    for (const [i, x] of r) out.push({ i, v: x, technique: 'spacing', focus: [L, ...runs.flat()] });
    if (out.length) return out;
  }
  return out;
}

function ok(p: LH, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] === BOAT && (!open(p, v, i) || p.nb[i].some((j) => v[j] === BOAT))) return false;
  for (const L of p.cross.keys()) if (!spacing(p, v, L)) return false;
  return true;
}

/** Apply the tier-1 and tier-2 steps until stuck. False on a contradiction. */
function propagate(p: LH, v: Uint8Array, limit = 1000): boolean {
  for (let guard = 0; guard < limit; guard++) {
    if (!ok(p, v)) return false;
    let fs = simple(p, v);
    if (!fs.length) { const s = spacingSteps(p, v); if (!s) return false; fs = s; }
    if (!fs.length) return true;
    for (const f of fs) if (!v[f.i]) v[f.i] = f.v;
  }
  return true;
}

function shortChain(p: LH, v: ArrayLike<number>): Found | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] || isLight(p, i)) continue;
    for (const guess of [BOAT, WATER]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 2) || !ok(p, t)) return { i, v: guess === BOAT ? WATER : BOAT, technique: 'short-chain', focus: [i] };
    }
  }
  return null;
}

function whatIf(p: LH, v: ArrayLike<number>): Found | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] || isLight(p, i)) continue;
    for (const guess of [BOAT, WATER]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t)) return { i, v: guess === BOAT ? WATER : BOAT, technique: 'what-if', focus: [i] };
    }
  }
  return null;
}

const undecided = (p: LH, v: ArrayLike<number>) => { for (let i = 0; i < v.length; i++) if (!v[i] && !isLight(p, i)) return true; return false; };

export function deductions(p: LH, v: ArrayLike<number>): Deduction[] {
  if (!undecided(p, v)) return [];
  let fs = simple(p, v);
  if (!fs.length) fs = spacingSteps(p, v) ?? [];
  if (!fs.length) { const w = shortChain(p, v); fs = w ? [w] : []; }
  if (!fs.length) { const w = whatIf(p, v); fs = w ? [w] : []; }
  // One hint per technique and focus.
  const groups = new Map<string, Found[]>();
  for (const f of fs) { const key = `${f.technique}:${f.focus.join()}`; groups.set(key, [...(groups.get(key) ?? []), f]); }
  return [...groups.values()].map((g) => ({ technique: g[0].technique, set: g.map((f) => ({ i: f.i, v: f.v })), focus: g[0].focus }));
}

export function grade(p: LH): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 3000; guard++) {
    if (!undecided(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Number of answers, up to limit. */
export function countSolutions(p: LH, limit = 2): number {
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, v)) return;
    let best = -1;
    for (let i = 0; i < v.length; i++) if (!v[i] && !isLight(p, i)) { best = i; break; }
    if (best < 0) { if (check(p, Array.from(v, (x) => (x === BOAT ? 1 : 0)))) found++; return; }
    for (const g of [BOAT, WATER]) { const t = v.slice(); t[best] = g; rec(t); if (found >= limit) return; }
  };
  rec(new Uint8Array(p.rows * p.cols));
  return found;
}

/** Whether a boat layout (1 = boat) meets every rule. */
export function check(p: LH, b: ArrayLike<number>): boolean {
  for (let i = 0; i < b.length; i++) {
    if (!b[i]) continue;
    if (isLight(p, i) || p.shore[i] || !p.lit[i] || p.nb[i].some((j) => b[j])) return false;
  }
  for (const [L, runs] of p.cross) if (runs.flat().filter((j) => b[j]).length !== p.light[L]) return false;
  return true;
}
