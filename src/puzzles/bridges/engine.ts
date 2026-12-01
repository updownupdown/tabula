/**
 * Bridges: join every island with straight bridges so each island has as many
 * bridges as its number. At most two bridges join a pair, bridges never cross,
 * and every island ends up connected to every other.
 *
 * The solver tracks, for each possible bridge slot ("edge"), the fewest (lo)
 * and most (hi) bridges it could still hold.
 */
import type { Deduction, Technique } from '../kit';

export interface BridgesData {
  rows: number;
  cols: number;
  /** [cell index, number] */
  islands: [number, number][];
}

export interface Edge { a: number; b: number; cells: number[]; horiz: boolean }
export interface Bridges {
  rows: number;
  cols: number;
  isl: { r: number; c: number; n: number; cell: number }[];
  edges: Edge[];
  /** Edges that would cross each edge. */
  crosses: number[][];
  /** Edges touching each island. */
  at: number[][];
}

export const TECHNIQUES: Technique[] = [
  { id: 'just-enough', name: 'Just enough', tier: 1, summary: 'An island whose number equals all the bridges it could possibly take must take every one of them, doubles included.' },
  { id: 'at-least-one', name: 'At least one', tier: 2, summary: 'If the other neighbours can’t cover an island’s number on their own, the last neighbour must get at least one bridge.' },
  { id: 'stay-connected', name: 'Stay connected', tier: 3, summary: 'Never close off a group of islands from the rest. Two 1s can’t join each other, and a group with one way out must use it.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a bridge is there and follow the easy steps. If an island ends up stranded or over its number, the bridge can’t be there.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: BridgesData): Bridges {
  const { rows, cols } = d;
  const isl = d.islands.map(([cell, n]) => ({ r: Math.floor(cell / cols), c: cell % cols, n, cell }));
  const where = new Map(isl.map((x, k) => [x.cell, k]));
  const edges: Edge[] = [];
  isl.forEach((x, a) => {
    for (const [dr, dc] of [[0, 1], [1, 0]]) {
      const cells: number[] = [];
      let r = x.r + dr, c = x.c + dc;
      while (r < rows && c < cols) {
        const k = where.get(r * cols + c);
        if (k !== undefined) { if (cells.length) edges.push({ a, b: k, cells, horiz: dr === 0 }); break; }
        cells.push(r * cols + c);
        r += dr; c += dc;
      }
    }
  });
  const crosses = edges.map((e) => {
    const s = new Set(e.cells);
    return edges.map((f, j) => (f.horiz !== e.horiz && f.cells.some((x) => s.has(x)) ? j : -1)).filter((j) => j >= 0);
  });
  const at = isl.map((_, k) => edges.map((e, j) => (e.a === k || e.b === k ? j : -1)).filter((j) => j >= 0));
  return { rows, cols, isl, edges, crosses, at };
}

type B = { lo: Int8Array; hi: Int8Array };

function init(p: Bridges, v?: ArrayLike<number>): B {
  const lo = new Int8Array(p.edges.length), hi = new Int8Array(p.edges.length);
  p.edges.forEach((e, j) => { lo[j] = v?.[j] ?? 0; hi[j] = Math.max(lo[j], Math.min(2, p.isl[e.a].n, p.isl[e.b].n)); });
  return { lo, hi };
}

/** Basic bookkeeping everyone does: caps, crossings. Returns false on a contradiction. */
function tidy(p: Bridges, s: B): boolean {
  let changed = true;
  while (changed) {
    changed = false;
    for (let j = 0; j < p.edges.length; j++) {
      if (s.lo[j] > 0) for (const x of p.crosses[j]) if (s.hi[x] > 0) { if (s.lo[x] > 0) return false; s.hi[x] = 0; changed = true; }
    }
    for (let k = 0; k < p.isl.length; k++) {
      let sumLo = 0;
      for (const j of p.at[k]) sumLo += s.lo[j];
      const need = p.isl[k].n - sumLo;
      if (need < 0) return false;
      for (const j of p.at[k]) {
        const cap = s.lo[j] + need;
        if (s.hi[j] > cap) { s.hi[j] = cap; changed = true; }
      }
    }
    for (let j = 0; j < p.edges.length; j++) if (s.lo[j] > s.hi[j]) return false;
  }
  return true;
}

function islandRule(p: Bridges, s: B, strong: boolean): boolean {
  let any = false;
  for (let k = 0; k < p.isl.length; k++) {
    let sumHi = 0;
    for (const j of p.at[k]) sumHi += s.hi[j];
    const n = p.isl[k].n;
    for (const j of p.at[k]) {
      const must = strong ? n - (sumHi - s.hi[j]) : sumHi === n ? s.hi[j] : 0;
      if (must > s.lo[j]) { s.lo[j] = must; any = true; }
    }
  }
  return any;
}

function comps(p: Bridges, s: B, useHi: boolean): Int32Array {
  const id = new Int32Array(p.isl.length).fill(-1);
  let c = 0;
  for (let k = 0; k < p.isl.length; k++) {
    if (id[k] >= 0) continue;
    const stack = [k];
    id[k] = c;
    while (stack.length) {
      const x = stack.pop()!;
      for (const j of p.at[x]) {
        if ((useHi ? s.hi[j] : s.lo[j]) <= 0) continue;
        const y = p.edges[j].a === x ? p.edges[j].b : p.edges[j].a;
        if (id[y] < 0) { id[y] = c; stack.push(y); }
      }
    }
    c++;
  }
  return id;
}

function connectRule(p: Bridges, s: B): boolean {
  let any = false;
  const N = p.isl.length;
  if (N < 2) return false;
  // Don't close a finished group off from the rest.
  for (let j = 0; j < p.edges.length; j++) {
    if (s.lo[j] >= s.hi[j]) continue;
    s.lo[j]++;
    const id = comps(p, s, false);
    const g = id[p.edges[j].a];
    let size = 0, open = false;
    for (let k = 0; k < N; k++) if (id[k] === g) {
      size++;
      let sum = 0;
      for (const x of p.at[k]) sum += s.lo[x];
      if (sum < p.isl[k].n) open = true;
    }
    s.lo[j]--;
    if (!open && size < N) { s.hi[j] = s.lo[j]; any = true; }
  }
  // A group with a single way out must use it.
  const id = comps(p, s, false);
  const groups = new Map<number, Set<number>>();
  for (let j = 0; j < p.edges.length; j++) {
    const e = p.edges[j];
    if (id[e.a] === id[e.b] || s.hi[j] <= 0) continue;
    for (const g of [id[e.a], id[e.b]]) { if (!groups.has(g)) groups.set(g, new Set()); groups.get(g)!.add(j); }
  }
  for (const [, exits] of groups) {
    if (exits.size === 1) { const j = [...exits][0]; if (s.lo[j] < 1) { s.lo[j] = 1; any = true; } }
  }
  return any;
}

/** Apply rules up to a tier until nothing changes. */
function reduce(p: Bridges, s: B, maxTier: number, used?: Set<string>): boolean {
  for (let guard = 0; guard < 500; guard++) {
    if (!tidy(p, s)) return false;
    if (islandRule(p, s, false)) { used?.add('just-enough'); continue; }
    if (maxTier >= 2 && islandRule(p, s, true)) { used?.add('at-least-one'); continue; }
    if (maxTier >= 3 && connectRule(p, s)) { used?.add('stay-connected'); continue; }
    return ok(p, s);
  }
  return ok(p, s);
}

function ok(p: Bridges, s: B): boolean {
  for (let k = 0; k < p.isl.length; k++) {
    let lo = 0, hi = 0;
    for (const j of p.at[k]) { lo += s.lo[j]; hi += s.hi[j]; }
    if (lo > p.isl[k].n || hi < p.isl[k].n) return false;
  }
  const id = comps(p, s, true);
  for (let k = 1; k < p.isl.length; k++) if (id[k] !== id[0]) return false;
  return true;
}

function whatIf(p: Bridges, s: B): boolean {
  for (let j = 0; j < p.edges.length; j++) {
    if (s.lo[j] >= s.hi[j]) continue;
    const t = { lo: s.lo.slice(), hi: s.hi.slice() };
    t.lo[j]++;
    if (!reduce(p, t, 3)) { s.hi[j] = s.lo[j]; return true; }
    const u = { lo: s.lo.slice(), hi: s.hi.slice() };
    u.hi[j] = u.lo[j];
    if (!reduce(p, u, 3)) { s.lo[j]++; return true; }
  }
  return false;
}

/**
 * Bridges that can be added now, found with the easiest technique that gets
 * there. Bridges already drawn are taken as given (Check finds wrong ones).
 */
export function deductions(p: Bridges, v: ArrayLike<number>): Deduction[] {
  for (let tier = 1; tier <= 5; tier++) {
    const s = init(p, v);
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(tier, 3), used)) return [];
    if (tier === 5) {
      let guard = 0;
      while (!gains(s, v).length && guard++ < 200 && whatIf(p, s)) { used.add('what-if'); reduce(p, s, 3, used); }
    }
    const g = gains(s, v);
    if (g.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'just-enough';
      return g.map((j) => ({
        technique: hardest,
        set: [{ i: j, v: s.lo[j] }],
        focus: [...new Set([...p.at[p.edges[j].a], ...p.at[p.edges[j].b]])],
      }));
    }
  }
  return [];
}
const gains = (s: B, v: ArrayLike<number>) => { const out: number[] = []; for (let j = 0; j < s.lo.length; j++) if (s.lo[j] > (v[j] ?? 0)) out.push(j); return out; };

export function grade(p: Bridges): { tier: number; steps: number } {
  const v = new Int8Array(p.edges.length);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = Math.max(v[x.i], x.v);
    steps++;
  }
  return { tier: 0, steps };
}

export function isSolved(p: Bridges, v: ArrayLike<number>): boolean {
  for (let k = 0; k < p.isl.length; k++) {
    let sum = 0;
    for (const j of p.at[k]) sum += v[j];
    if (sum !== p.isl[k].n) return false;
  }
  for (let j = 0; j < p.edges.length; j++) if (v[j]) for (const x of p.crosses[j]) if (v[x]) return false;
  const s = { lo: Int8Array.from(v), hi: Int8Array.from(v) };
  const id = comps(p, s, false);
  for (let k = 1; k < p.isl.length; k++) if (id[k] !== id[0]) return false;
  return true;
}

export function countSolutions(p: Bridges, limit = 2): number {
  let found = 0;
  const rec = (s: B) => {
    if (found >= limit) return;
    if (!reduce(p, s, 3)) return;
    let j = -1;
    for (let x = 0; x < s.lo.length; x++) if (s.lo[x] < s.hi[x]) { j = x; break; }
    if (j < 0) { if (isSolved(p, s.lo)) found++; return; }
    for (let val = s.lo[j]; val <= s.hi[j]; val++) {
      const t = { lo: s.lo.slice(), hi: s.hi.slice() };
      t.lo[j] = val; t.hi[j] = val;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(init(p));
  return found;
}
