/**
 * Galaxies: split the grid into galaxies, one around each dot. A galaxy is
 * one connected piece that looks the same turned half way round its dot.
 *
 * Dots sit on a doubled grid: cell (r, c) has its centre at (2r+1, 2c+1), so
 * a dot can be in a cell, on an edge between two cells, or on a corner.
 * The cell opposite (r, c) across dot (Y, X) is (Y-1-r, X-1-c).
 *
 * State v[i] = dot + 1, or 0 for no galaxy yet. The solver keeps, for each
 * cell, the set of dots it could still belong to.
 */
import type { Deduction, Technique } from '../kit';

export interface GalaxiesData {
  size: number;
  /** Dot positions on the doubled grid, as [Y, X] pairs. */
  dots: [number, number][];
}
export interface Galaxies extends GalaxiesData {
  /** For each dot, the 1, 2 or 4 cells it touches. */
  core: number[][];
  /** twin[d][i]: the cell opposite i across dot d, or -1 off the grid. */
  twin: Int16Array[];
  /** The dot whose core holds each cell, or -1. */
  owner: Int16Array;
}

export function load(d: GalaxiesData): Galaxies {
  const N = d.size, n = N * N;
  const owner = new Int16Array(n).fill(-1);
  const core = d.dots.map(([Y, X], k) => {
    const rs = Y % 2 ? [(Y - 1) / 2] : [Y / 2 - 1, Y / 2];
    const cs = X % 2 ? [(X - 1) / 2] : [X / 2 - 1, X / 2];
    const out: number[] = [];
    for (const r of rs) for (const c of cs) { out.push(r * N + c); owner[r * N + c] = k; }
    return out;
  });
  const twin = d.dots.map(([Y, X]) => Int16Array.from({ length: n }, (_, i) => {
    const r = Y - 1 - Math.floor(i / N), c = X - 1 - (i % N);
    return r >= 0 && c >= 0 && r < N && c < N ? r * N + c : -1;
  }));
  return { ...d, core, twin, owner };
}

/** A fresh board: only the cells under the dots are filled in. */
export function startState(p: Galaxies): Uint8Array<ArrayBuffer> {
  const v = new Uint8Array(p.size * p.size);
  p.core.forEach((cs, d) => cs.forEach((i) => (v[i] = d + 1)));
  return v;
}

export const TECHNIQUES: Technique[] = [
  { id: 'mirror', name: 'Turn it around', tier: 1, summary: 'A galaxy looks the same turned half way round its dot, so a cell in it means the cell opposite, across the dot, is in it too.' },
  { id: 'no-twin', name: 'No room opposite', tier: 1, summary: 'A cell can only join a galaxy if the cell opposite it, across the dot, is free. When just one galaxy is left for a cell, it joins that one.' },
  { id: 'reach', name: 'Out of reach', tier: 2, summary: 'A galaxy is one piece. A cell that the galaxy cannot reach through cells that could still join it must belong elsewhere.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell joining a galaxy and follow the easier steps. If some cell is left with no galaxy, it joins another one.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Candidates: cand[i * D + d] is 1 while cell i could belong to dot d. */
type Cand = Uint8Array;

function neighbours(N: number, i: number) {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
}

function initial(p: Galaxies, v: ArrayLike<number>): Cand {
  const n = p.size * p.size, D = p.dots.length;
  const c = new Uint8Array(n * D);
  for (let i = 0; i < n; i++) {
    if (v[i]) { c[i * D + v[i] - 1] = 1; continue; }
    for (let d = 0; d < D; d++) if (p.twin[d][i] >= 0) c[i * D + d] = 1;
  }
  return c;
}

const count = (c: Cand, D: number, i: number) => { let k = 0; for (let d = 0; d < D; d++) k += c[i * D + d]; return k; };
const only = (c: Cand, D: number, i: number) => { for (let d = 0; d < D; d++) if (c[i * D + d]) return d; return -1; };

/** Twins must agree: a cell keeps a dot only while its twin can take it too. */
function twins(p: Galaxies, c: Cand): boolean {
  const n = p.size * p.size, D = p.dots.length;
  let changed = false;
  for (let i = 0; i < n; i++) for (let d = 0; d < D; d++) {
    if (!c[i * D + d]) continue;
    const t = p.twin[d][i];
    if (t < 0 || !c[t * D + d]) { c[i * D + d] = 0; changed = true; continue; }
    // A cell settled on d pulls its twin onto d as well.
    if (count(c, D, i) === 1 && count(c, D, t) > 1) { for (let e = 0; e < D; e++) c[t * D + e] = e === d ? 1 : 0; changed = true; }
  }
  return changed;
}

/** Cells a dot cannot reach through its own candidates lose it. */
function reach(p: Galaxies, c: Cand): number[] | null {
  const N = p.size, n = N * N, D = p.dots.length;
  for (let d = 0; d < D; d++) {
    const seen = new Uint8Array(n), stack = [...p.core[d]];
    for (const i of stack) seen[i] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      for (const j of neighbours(N, i)) if (!seen[j] && c[j * D + d]) { seen[j] = 1; stack.push(j); }
    }
    const cut: number[] = [];
    for (let i = 0; i < n; i++) if (c[i * D + d] && !seen[i]) { c[i * D + d] = 0; cut.push(i); }
    if (cut.length) return cut;
  }
  return null;
}

export function contradiction(p: Galaxies, c: Cand): boolean {
  const n = p.size * p.size, D = p.dots.length;
  for (let i = 0; i < n; i++) if (!count(c, D, i)) return true;
  return false;
}

function reduce(p: Galaxies, c: Cand, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 5000; guard++) {
    if (twins(p, c)) { used.add('no-twin'); continue; }
    if (contradiction(p, c)) return false;
    if (maxTier >= 2 && reach(p, c)) { used.add('reach'); continue; }
    return !contradiction(p, c);
  }
  return !contradiction(p, c);
}

function whatIf(p: Galaxies, v: ArrayLike<number>, c: Cand): boolean {
  const n = p.size * p.size, D = p.dots.length;
  for (let i = 0; i < n; i++) {
    if (v[i] || count(c, D, i) < 2) continue;
    for (let d = 0; d < D; d++) {
      if (!c[i * D + d]) continue;
      const t = c.slice();
      for (let e = 0; e < D; e++) t[i * D + e] = e === d ? 1 : 0;
      if (!reduce(p, t, 2, new Set())) { c[i * D + d] = 0; return true; }
    }
  }
  return false;
}

export function deductions(p: Galaxies, v: ArrayLike<number>): Deduction[] {
  const N = p.size, n = N * N, D = p.dots.length;
  // Mirror first: a filled cell whose twin is still empty.
  const mirror: Deduction[] = [];
  for (let i = 0; i < n; i++) {
    if (!v[i]) continue;
    const t = p.twin[v[i] - 1][i];
    if (t >= 0 && !v[t]) mirror.push({ technique: 'mirror', set: [{ i: t, v: v[i] }], focus: [i, t, ...p.core[v[i] - 1]] });
  }
  if (mirror.length) return mirror;
  const c = initial(p, v);
  for (const maxTier of [1, 2, 5]) {
    const used = new Set<string>();
    if (!reduce(p, c, Math.min(maxTier, 2), used)) return [];
    if (maxTier === 5) {
      let guard = 0;
      const ready = () => Array.from({ length: n }, (_, i) => i).some((i) => !v[i] && count(c, D, i) === 1);
      while (!ready() && guard++ < 400 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 2, used); }
    }
    const tech = maxTier === 5 && used.has('what-if') ? 'what-if' : maxTier === 2 && used.has('reach') ? 'reach' : 'no-twin';
    const out: Deduction[] = [];
    for (let i = 0; i < n; i++) {
      if (v[i] || count(c, D, i) !== 1) continue;
      const d = only(c, D, i);
      out.push({ technique: tech, set: [{ i, v: d + 1 }], focus: [i, ...p.core[d]] });
    }
    if (out.length) return out;
  }
  return [];
}

export function grade(p: Galaxies): { tier: number; steps: number } {
  const v = startState(p);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 600; guard++) {
    if (v.every((x) => x)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Galaxies, limit = 2): number {
  const n = p.size * p.size, D = p.dots.length;
  let found = 0;
  const rec = (c: Cand) => {
    if (found >= limit) return;
    if (!reduce(p, c, 2, new Set())) return;
    let best = -1, bc = 1e9;
    for (let i = 0; i < n; i++) { const k = count(c, D, i); if (k > 1 && k < bc) { bc = k; best = i; } }
    if (best < 0) { if (isSolved(p, Array.from({ length: n }, (_, i) => only(c, D, i) + 1))) found++; return; }
    for (let d = 0; d < D; d++) {
      if (!c[best * D + d]) continue;
      const t = c.slice();
      for (let e = 0; e < D; e++) t[best * D + e] = e === d ? 1 : 0;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(initial(p, startState(p)));
  return found;
}

/** Every cell placed, each galaxy symmetric about its dot and in one piece. */
export function isSolved(p: Galaxies, v: ArrayLike<number>): boolean {
  const N = p.size, n = N * N, D = p.dots.length;
  for (let i = 0; i < n; i++) {
    if (!v[i]) return false;
    const t = p.twin[v[i] - 1][i];
    if (t < 0 || v[t] !== v[i]) return false;
  }
  for (let d = 0; d < D; d++) {
    if (p.core[d].some((i) => v[i] !== d + 1)) return false;
    const seen = new Uint8Array(n), stack = [p.core[d][0]];
    seen[stack[0]] = 1;
    let k = 0;
    while (stack.length) {
      const i = stack.pop()!;
      k++;
      for (const j of neighbours(N, i)) if (!seen[j] && v[j] === d + 1) { seen[j] = 1; stack.push(j); }
    }
    let total = 0;
    for (let i = 0; i < n; i++) if (v[i] === d + 1) total++;
    if (k !== total) return false;
  }
  return true;
}
