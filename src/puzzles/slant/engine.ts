/**
 * Slant: put a diagonal line in every cell, either way. A number on a grid
 * corner says how many diagonals touch that corner, and the diagonals never
 * form a closed loop.
 *
 * Cell values while solving: 0 unknown, 1 back slash (top-left to
 * bottom-right), 2 forward slash (top-right to bottom-left).
 * Corners are numbered row by row on the (rows + 1) × (cols + 1) lattice.
 */
import type { Deduction, Technique } from '../kit';

export interface SlantData { rows: number; cols: number; clues: number[] }
export interface Slant extends SlantData {
  /** For each corner, the cells around it and the value that touches it. */
  around: { i: number; v: number }[][];
  /** The two corners each value of a cell joins: ends[i][v - 1]. */
  ends: [number, number][][];
}

export const BACK = 1, FWD = 2;

export function load(d: SlantData): Slant {
  const W = d.cols + 1;
  const around: { i: number; v: number }[][] = Array.from({ length: (d.rows + 1) * W }, () => []);
  const ends: [number, number][][] = [];
  for (let r = 0; r < d.rows; r++) for (let c = 0; c < d.cols; c++) {
    const i = r * d.cols + c;
    const tl = r * W + c, tr = tl + 1, bl = tl + W, br = bl + 1;
    ends.push([[tl, br], [tr, bl]]);
    around[tl].push({ i, v: BACK });
    around[br].push({ i, v: BACK });
    around[tr].push({ i, v: FWD });
    around[bl].push({ i, v: FWD });
  }
  return { ...d, around, ends };
}

export const TECHNIQUES: Technique[] = [
  { id: 'corner-full', name: 'Corner is full', tier: 1, summary: 'A number already has that many lines touching it, so every other cell around it slants the other way.' },
  { id: 'corner-needs-all', name: 'Corner needs them all', tier: 1, summary: 'A number needs every cell around it that is still open, so they all slant towards it.' },
  { id: 'no-loop', name: 'No loops', tier: 2, summary: 'One way would join two corners that are already linked, closing a loop, so the cell slants the other way.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const other = (v: number) => (v === BACK ? FWD : BACK);

/** Union-find over corners, joined by every placed diagonal. Returns null if a loop exists. */
function components(p: Slant, v: ArrayLike<number>): Int32Array | null {
  const parent = new Int32Array((p.rows + 1) * (p.cols + 1)).map((_, k) => k);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  for (let i = 0; i < v.length; i++) {
    if (!v[i]) continue;
    const [a, b] = p.ends[i][v[i] - 1];
    const ra = find(a), rb = find(b);
    if (ra === rb) return null;
    parent[ra] = rb;
  }
  for (let k = 0; k < parent.length; k++) parent[k] = find(k);
  return parent;
}

/** Cells on a closed loop, for showing a broken rule. */
export function loopCells(p: Slant, v: ArrayLike<number>): Set<number> {
  const out = new Set<number>();
  if (components(p, v)) return out;
  // A cell is on a loop if removing it leaves its two corners still linked.
  for (let i = 0; i < v.length; i++) {
    if (!v[i]) continue;
    const t = Array.from(v);
    t[i] = 0;
    const comp = components(p, t);
    const [a, b] = p.ends[i][v[i] - 1];
    if (!comp || comp[a] === comp[b]) out.add(i);
  }
  return out;
}

export function touching(p: Slant, v: ArrayLike<number>, k: number) {
  let on = 0, open = 0;
  for (const a of p.around[k]) { if (v[a.i] === a.v) on++; else if (!v[a.i]) open++; }
  return { on, open };
}

export function contradiction(p: Slant, v: ArrayLike<number>): boolean {
  for (let k = 0; k < p.clues.length; k++) {
    const n = p.clues[k];
    if (n < 0) continue;
    const { on, open } = touching(p, v, k);
    if (on > n || on + open < n) return true;
  }
  return !components(p, v);
}

type Step = Deduction;

function tier1(p: Slant, v: ArrayLike<number>): Step | null {
  for (let k = 0; k < p.clues.length; k++) {
    const n = p.clues[k];
    if (n < 0) continue;
    const { on, open } = touching(p, v, k);
    if (!open) continue;
    const cells = p.around[k].map((a) => a.i);
    if (on === n) return { technique: 'corner-full', set: p.around[k].filter((a) => !v[a.i]).map((a) => ({ i: a.i, v: other(a.v) })), focus: cells };
    if (on + open === n) return { technique: 'corner-needs-all', set: p.around[k].filter((a) => !v[a.i]).map((a) => ({ i: a.i, v: a.v })), focus: cells };
  }
  return null;
}

function tier2(p: Slant, v: ArrayLike<number>): Step | null {
  const comp = components(p, v);
  if (!comp) return null;
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const g of [BACK, FWD]) {
      const [a, b] = p.ends[i][g - 1];
      if (comp[a] === comp[b]) return { technique: 'no-loop', set: [{ i, v: other(g) }], focus: [i] };
    }
  }
  return null;
}

const STEPS: [number, (p: Slant, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2]];

function propagate(p: Slant, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Slant, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const g of [BACK, FWD]) {
      const t = Uint8Array.from(v);
      t[i] = g;
      if (!propagate(p, t, 2)) return { technique: 'what-if', set: [{ i, v: other(g) }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Slant, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Slant, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] !== BACK && v[i] !== FWD) return false;
  return !contradiction(p, v);
}

export function grade(p: Slant): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 3000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Slant, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!propagate(p, v, 2)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const g of [BACK, FWD]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (out.length >= limit) return; }
  };
  rec(new Uint8Array(p.rows * p.cols));
  return out;
}

export const countSolutions = (p: Slant, limit = 2) => solutions(p, limit).length;
