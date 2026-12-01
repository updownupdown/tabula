/**
 * Dominoes: a full set of dominoes from 0-0 up to M-M has been laid out to
 * cover a rectangle, and the lines between them rubbed out. Find where every
 * domino lies. Each pair of numbers appears exactly once.
 *
 * The grid is (M + 1) rows by (M + 2) columns. The unknowns are the edges
 * between neighbouring cells: 0 unknown, 1 a domino, 2 no domino.
 * Edges are numbered: all across-edges row by row, then all down-edges.
 */
import type { Deduction, Technique } from '../kit';

export interface DominoesData { max: number; n: number[] }
export interface Dominoes extends DominoesData {
  rows: number;
  cols: number;
  /** The two cells of each edge. */
  ends: [number, number][];
  /** The edges around each cell. */
  around: number[][];
  /** The pair index each edge would make. */
  pairOf: number[];
  /** Edges that would make each pair. */
  byPair: number[][];
}

export const DOMINO = 1, NONE = 2;

export const pairIndex = (a: number, b: number, M: number) => {
  const lo = Math.min(a, b), hi = Math.max(a, b);
  return lo * (M + 1) - (lo * (lo - 1)) / 2 + (hi - lo);
};

export function shape(max: number) {
  return { rows: max + 1, cols: max + 2 };
}

export function load(d: DominoesData): Dominoes {
  const { rows, cols } = shape(d.max);
  const ends: [number, number][] = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c + 1 < cols; c++) ends.push([r * cols + c, r * cols + c + 1]);
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c < cols; c++) ends.push([r * cols + c, (r + 1) * cols + c]);
  const around: number[][] = Array.from({ length: rows * cols }, () => []);
  ends.forEach(([a, b], e) => { around[a].push(e); around[b].push(e); });
  const nPairs = ((d.max + 1) * (d.max + 2)) / 2;
  const pairOf = ends.map(([a, b]) => pairIndex(d.n[a], d.n[b], d.max));
  const byPair: number[][] = Array.from({ length: nPairs }, () => []);
  pairOf.forEach((k, e) => byPair[k].push(e));
  return { ...d, rows, cols, ends, around, pairOf, byPair };
}

export const TECHNIQUES: Technique[] = [
  { id: 'cell-used', name: 'Cell is taken', tier: 1, summary: 'A cell already in a domino can’t be in another, so it joins none of its other neighbours.' },
  { id: 'pair-used', name: 'Pair already found', tier: 1, summary: 'Every pair of numbers appears once, so once a pair is placed, no other neighbours with the same two numbers can be a domino.' },
  { id: 'one-way-out', name: 'Only one partner', tier: 1, summary: 'A cell has only one neighbour left it could pair with, so that is its domino.' },
  { id: 'one-place', name: 'Only one place', tier: 1, summary: 'This pair of numbers can only be in one spot now, so the domino goes there.' },
  { id: 'shared-cell', name: 'Shared cell', tier: 2, summary: 'Every spot left for one pair uses the same cell, so that cell is spoken for: it can’t pair with anything else.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a domino here and follow the easier steps. If that breaks a rule, it isn’t a domino.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const placed = (p: Dominoes, v: ArrayLike<number>, cell: number) => p.around[cell].some((e) => v[e] === DOMINO);

export function contradiction(p: Dominoes, v: ArrayLike<number>): boolean {
  for (let c = 0; c < p.around.length; c++) {
    const es = p.around[c];
    const on = es.filter((e) => v[e] === DOMINO).length;
    if (on > 1) return true;
    if (!on && es.every((e) => v[e] === NONE)) return true;
  }
  for (const es of p.byPair) {
    const on = es.filter((e) => v[e] === DOMINO).length;
    if (on > 1) return true;
    if (!on && es.every((e) => v[e] === NONE)) return true;
  }
  return false;
}

function tier1(p: Dominoes, v: ArrayLike<number>): Deduction | null {
  for (let c = 0; c < p.around.length; c++) {
    const es = p.around[c];
    const on = es.find((e) => v[e] === DOMINO);
    const open = es.filter((e) => !v[e]);
    if (on !== undefined && open.length) return { technique: 'cell-used', set: open.map((e) => ({ i: e, v: NONE })), focus: [on, ...open] };
  }
  for (const es of p.byPair) {
    const on = es.find((e) => v[e] === DOMINO);
    const open = es.filter((e) => !v[e]);
    if (on !== undefined && open.length) return { technique: 'pair-used', set: open.map((e) => ({ i: e, v: NONE })), focus: [on, ...open] };
  }
  for (let c = 0; c < p.around.length; c++) {
    if (placed(p, v, c)) continue;
    const open = p.around[c].filter((e) => !v[e]);
    if (open.length === 1) return { technique: 'one-way-out', set: [{ i: open[0], v: DOMINO }], focus: p.around[c] };
  }
  for (const es of p.byPair) {
    if (es.some((e) => v[e] === DOMINO)) continue;
    const open = es.filter((e) => !v[e]);
    if (open.length === 1) return { technique: 'one-place', set: [{ i: open[0], v: DOMINO }], focus: es };
  }
  return null;
}

function tier2(p: Dominoes, v: ArrayLike<number>): Deduction | null {
  for (const es of p.byPair) {
    if (es.some((e) => v[e] === DOMINO)) continue;
    const open = es.filter((e) => !v[e]);
    if (open.length < 2) continue;
    // A cell common to every remaining spot for this pair.
    for (const cell of p.ends[open[0]]) {
      if (!open.every((e) => p.ends[e].includes(cell))) continue;
      const others = p.around[cell].filter((e) => !v[e] && !open.includes(e));
      if (others.length) return { technique: 'shared-cell', set: others.map((e) => ({ i: e, v: NONE })), focus: [...open, ...others] };
    }
  }
  return null;
}

const STEPS: [number, (p: Dominoes, v: ArrayLike<number>) => Deduction | null][] = [[1, tier1], [2, tier2]];

function propagate(p: Dominoes, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Deduction | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Dominoes, v: ArrayLike<number>): Deduction | null {
  for (let e = 0; e < v.length; e++) {
    if (v[e]) continue;
    const t = Uint8Array.from(v);
    t[e] = DOMINO;
    if (!propagate(p, t, 2)) return { technique: 'what-if', set: [{ i: e, v: NONE }], focus: [e] };
  }
  return null;
}

export function deductions(p: Dominoes, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

/** Every cell in exactly one domino and every pair used once. */
export function isSolved(p: Dominoes, v: ArrayLike<number>): boolean {
  if (p.around.some((es) => es.filter((e) => v[e] === DOMINO).length !== 1)) return false;
  return p.byPair.every((es) => es.filter((e) => v[e] === DOMINO).length === 1);
}

export function grade(p: Dominoes): { tier: number; steps: number } {
  const v = new Uint8Array(p.ends.length);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 3000; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    if (!v.includes(0)) return { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Dominoes, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!propagate(p, v, 2)) return;
    if (isSolved(p, v)) { out.push(Uint8Array.from(v, (x) => (x === DOMINO ? DOMINO : NONE))); return; }
    // Branch on the first cell without a domino, over its open edges.
    const cell = p.around.findIndex((es) => !es.some((e) => v[e] === DOMINO));
    if (cell < 0) return;
    for (const e of p.around[cell].filter((x) => !v[x])) {
      const t = Uint8Array.from(v);
      t[e] = DOMINO;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(new Uint8Array(p.ends.length));
  return out;
}

export const countSolutions = (p: Dominoes, limit = 2) => solutions(p, limit).length;
