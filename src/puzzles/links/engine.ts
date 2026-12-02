/**
 * Links: join each pair of matching numbers with a line through the middle
 * of the cells, moving side to side. Lines never cross or branch, and
 * together they pass through every cell.
 *
 * State is per edge between neighbouring cells: 1 = line. Horizontal edges
 * come first (r*(N-1)+c joins (r,c) and (r,c+1)), then vertical ones
 * (N*(N-1) + r*N + c joins (r,c) and (r+1,c)).
 */
import type { Deduction, Technique } from '../kit';

export interface LinksData {
  size: number;
  /** ends[i] = pair number (1..P) on the two cells of each pair, else 0. */
  ends: number[];
}
export interface Links extends LinksData {
  pairs: number;
  /** The two cells joined by each edge. */
  edge: [number, number][];
  /** The edges around each cell. */
  around: number[][];
}

export function load(d: LinksData): Links {
  const N = d.size, edge: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c + 1 < N; c++) edge.push([r * N + c, r * N + c + 1]);
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c < N; c++) edge.push([r * N + c, (r + 1) * N + c]);
  const around: number[][] = Array.from({ length: N * N }, () => []);
  edge.forEach(([a, b], k) => { around[a].push(k); around[b].push(k); });
  return { ...d, pairs: Math.max(0, ...d.ends), edge, around };
}

export const edgeCount = (N: number) => 2 * N * (N - 1);
export const need = (p: Links, i: number) => (p.ends[i] ? 1 : 2);

export const TECHNIQUES: Technique[] = [
  { id: 'only-way', name: 'Only way through', tier: 1, summary: 'A cell needs two lines, or one if it holds a number. When it has just that many open sides, all of them are used; once it has its lines, its other sides close.' },
  { id: 'no-mix', name: 'Colours stay apart', tier: 2, summary: 'A line can never join two different numbers, so a side between two cells that already belong to different pairs stays closed.' },
  { id: 'no-loop', name: 'No loops', tier: 2, summary: 'Joining two cells that are already linked would close a loop, so that side stays closed.' },
  { id: 'reach', name: 'Out of reach', tier: 3, summary: 'A pair can only use cells it can reach from its numbers without crossing other lines. A cell only one pair can reach belongs to that pair.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a line in one place and follow the easier steps. If a cell is left stuck, the line goes elsewhere.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const ON = 1, OFF = 2;
/** Solver state: edge values and, per cell, a bitmask of pairs it could belong to. */
interface S { e: Uint8Array; col: Uint32Array }

function init(p: Links, v: ArrayLike<number>): S {
  const n = p.size * p.size, all = (2 ** p.pairs - 1) * 2;
  const col = Uint32Array.from({ length: n }, (_, i) => (p.ends[i] ? 2 ** p.ends[i] : all));
  return { e: Uint8Array.from({ length: p.edge.length }, (_, k) => (v[k] === ON ? ON : 0)), col };
}

/** A tiny union-find over cells joined by lines. */
function groups(p: Links, e: Uint8Array) {
  const up = Int32Array.from({ length: p.size * p.size }, (_, i) => i);
  const find = (x: number): number => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
  e.forEach((x, k) => { if (x === ON) up[find(p.edge[k][0])] = find(p.edge[k][1]); });
  return find;
}

function bad(p: Links, s: S): boolean {
  for (let i = 0; i < s.col.length; i++) {
    if (!s.col[i]) return true;
    let on = 0, open = 0;
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open++; }
    if (on > need(p, i) || on + open < need(p, i)) return true;
  }
  return false;
}

/** One pass of a rule; true if it changed anything. */
function onlyWay(p: Links, s: S): boolean {
  let changed = false;
  for (let i = 0; i < s.col.length; i++) {
    let on = 0;
    const open: number[] = [];
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open.push(k); }
    if (!open.length) continue;
    if (on === need(p, i)) { for (const k of open) s.e[k] = OFF; changed = true; }
    else if (on + open.length === need(p, i)) { for (const k of open) s.e[k] = ON; changed = true; }
  }
  // Lines carry colour both ways.
  s.e.forEach((x, k) => {
    if (x !== ON) return;
    const [a, b] = p.edge[k], m = s.col[a] & s.col[b];
    if (m !== s.col[a] || m !== s.col[b]) { s.col[a] = m; s.col[b] = m; changed = true; }
  });
  return changed;
}

function noMix(p: Links, s: S): boolean {
  let changed = false;
  s.e.forEach((x, k) => {
    if (x) return;
    const [a, b] = p.edge[k];
    if (!(s.col[a] & s.col[b])) { s.e[k] = OFF; changed = true; }
  });
  return changed;
}

function noLoop(p: Links, s: S): boolean {
  const find = groups(p, s.e);
  let changed = false;
  s.e.forEach((x, k) => {
    if (x) return;
    if (find(p.edge[k][0]) === find(p.edge[k][1])) { s.e[k] = OFF; changed = true; }
  });
  return changed;
}

/** Each pair keeps only the cells it can reach from its first number. */
function reach(p: Links, s: S): boolean | null {
  const N = p.size, n = N * N;
  let changed = false;
  const start = new Int32Array(p.pairs + 1).fill(-1), finish = new Int32Array(p.pairs + 1).fill(-1);
  p.ends.forEach((x, i) => { if (x) { if (start[x] < 0) start[x] = i; else finish[x] = i; } });
  for (let k = 1; k <= p.pairs; k++) {
    const bit = 2 ** k, seen = new Uint8Array(n), stack = [start[k]];
    seen[start[k]] = 1;
    while (stack.length) {
      const i = stack.pop()!;
      for (const ed of p.around[i]) {
        if (s.e[ed] === OFF) continue;
        const j = p.edge[ed][0] === i ? p.edge[ed][1] : p.edge[ed][0];
        if (seen[j] || !(s.col[j] & bit)) continue;
        // A number of another pair is a dead end, never a way through.
        seen[j] = 1;
        if (!p.ends[j]) stack.push(j);
      }
    }
    if (!seen[finish[k]]) return null;
    for (let i = 0; i < n; i++) if (!seen[i] && s.col[i] & bit) { s.col[i] &= ~bit; changed = true; }
  }
  return changed;
}

/** Run the rules up to a tier until nothing changes; false on a contradiction. */
function reduce(p: Links, s: S, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (bad(p, s)) return false;
    if (onlyWay(p, s)) { used.add('only-way'); continue; }
    if (maxTier >= 2 && noMix(p, s)) { used.add('no-mix'); continue; }
    if (maxTier >= 2 && noLoop(p, s)) { used.add('no-loop'); continue; }
    if (maxTier >= 3) {
      const r = reach(p, s);
      if (r === null) return false;
      if (r) { used.add('reach'); continue; }
    }
    return !bad(p, s);
  }
  return !bad(p, s);
}

const clone = (s: S): S => ({ e: s.e.slice(), col: s.col.slice() });

function whatIf(p: Links, s: S): boolean {
  for (let k = 0; k < s.e.length; k++) {
    if (s.e[k]) continue;
    for (const x of [ON, OFF]) {
      const t = clone(s);
      t.e[k] = x;
      if (!reduce(p, t, 3, new Set())) { s.e[k] = x === ON ? OFF : ON; return true; }
    }
  }
  return false;
}

export function deductions(p: Links, v: ArrayLike<number>): Deduction[] {
  const N = p.size, E = p.edge.length;
  const s = init(p, v);
  if (bad(p, s) || !reduce(p, clone(s), 3, new Set())) return [];
  for (const maxTier of [1, 2, 3, 5]) {
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(maxTier, 3), used)) return [];
    if (maxTier === 5) {
      let guard = 0;
      const fresh = () => s.e.some((x, k) => x === ON && v[k] !== ON);
      while (!fresh() && guard++ < 300 && whatIf(p, s)) { used.add('what-if'); reduce(p, s, 3, used); }
    }
    const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'only-way';
    const out: Deduction[] = [];
    s.e.forEach((x, k) => {
      if (x !== ON || v[k] === ON) return;
      out.push({ technique: tech, set: [{ i: k, v: ON }], focus: p.edge[k].map((i) => E + i) });
    });
    if (out.length) return out;
  }
  void N;
  return [];
}

export function grade(p: Links): { tier: number; steps: number } {
  const v = new Uint8Array(p.edge.length);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Links, limit = 2): number {
  return solutions(p, limit).length;
}

/** Up to `limit` answers, each as an edge array. */
export function solutions(p: Links, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  let found = 0;
  const rec = (s: S) => {
    if (found >= limit) return;
    if (!reduce(p, s, 3, new Set())) return;
    // Branch on an open side of the most constrained cell.
    let best = -1, bc = 9;
    for (let i = 0; i < s.col.length; i++) {
      let open = 0;
      for (const k of p.around[i]) if (!s.e[k]) open++;
      if (open && open < bc) { bc = open; best = i; }
    }
    if (best < 0) { const v = s.e.map((x) => (x === ON ? ON : 0)); if (isSolved(p, v)) { found++; out.push(v); } return; }
    const k = p.around[best].find((ed) => !s.e[ed])!;
    for (const x of [ON, OFF]) {
      const t = clone(s);
      t.e[k] = x;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(init(p, []));
  return out;
}

/** For each cell, the pair whose number its line reaches (0 if none). */
export function colours(p: Links, v: ArrayLike<number>): Int16Array {
  const n = p.size * p.size, out = new Int16Array(n);
  p.ends.forEach((x, i) => {
    if (!x || out[i]) return;
    const stack = [i];
    out[i] = x;
    while (stack.length) {
      const a = stack.pop()!;
      for (const k of p.around[a]) {
        if (v[k] !== ON) continue;
        const b = p.edge[k][0] === a ? p.edge[k][1] : p.edge[k][0];
        if (!out[b]) { out[b] = x; stack.push(b); }
      }
    }
  });
  return out;
}

/** Pairs whose two numbers are joined by a line. */
export function linked(p: Links, v: ArrayLike<number>): number {
  const find = groups(p, Uint8Array.from({ length: p.edge.length }, (_, k) => (v[k] === ON ? ON : 0)));
  const first = new Map<number, number>();
  let n = 0;
  p.ends.forEach((x, i) => { if (!x) return; if (first.has(x)) { if (find(first.get(x)!) === find(i)) n++; } else first.set(x, i); });
  return n;
}

/** Every cell has its lines, every pair is joined, and nothing else is. */
export function isSolved(p: Links, v: ArrayLike<number>): boolean {
  const n = p.size * p.size;
  for (let i = 0; i < n; i++) {
    let on = 0;
    for (const k of p.around[i]) if (v[k] === ON) on++;
    if (on !== need(p, i)) return false;
  }
  if (linked(p, v) !== p.pairs) return false;
  // With every number joined to its partner, any cell left uncoloured sits on a loop.
  const col = colours(p, v);
  return col.every((x) => x > 0);
}
