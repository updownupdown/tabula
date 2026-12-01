/**
 * Cages: fill an N×N grid with 1..N, each once per row and column. The grid
 * is split into outlined cages; each cage shows a target and an operation,
 * and its digits must reach the target with it (add, multiply, or for two
 * cells, subtract or divide the larger by the smaller). Digits may repeat in
 * a cage as long as they are in different rows and columns.
 *
 * The solver works on candidate bitmasks (bit d = digit d possible) and names
 * each step after the technique a person would use.
 */
import type { Deduction, Technique } from '../kit';

export type Op = '+' | '−' | '×' | '÷' | '';
export interface Cage { cells: number[]; target: number; op: Op }
export interface CagesData { size: number; cages: Cage[] }
export interface Cages extends CagesData {
  /** Cage index of each cell. */
  cageOf: number[];
}

export function load(d: CagesData): Cages {
  const cageOf = new Array(d.size * d.size).fill(-1);
  d.cages.forEach((c, k) => { for (const i of c.cells) cageOf[i] = k; });
  return { ...d, cageOf };
}

export const TECHNIQUES: Technique[] = [
  { id: 'single', name: 'Single cell', tier: 1, summary: 'A cage of one cell just tells you its digit.' },
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell sees every other digit in its row and column, so only one is left for it.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A digit has just one cell left in a row or column where it can go.' },
  { id: 'cage-maths', name: 'Cage maths', tier: 2, summary: 'Only a few sets of digits reach a cage’s target. Digits that appear in none of them can be ruled out of that cage.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells in a row or column that can only hold the same two digits use them up, so no other cell there can have them.' },
  { id: 'cage-lines', name: 'Cages and lines', tier: 3, summary: 'If every way to fill a cage puts a digit in one row or column, that digit can’t go anywhere else in that line.' },
  { id: 'hidden-pairs', name: 'Hidden pairs', tier: 4, summary: 'Two digits that can only go in the same two cells of a line claim those cells; nothing else fits there.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easier steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

export function lines(N: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < N; r++) out.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) out.push(Array.from({ length: N }, (_, r) => r * N + c));
  return out;
}

/** Whether a full set of digits meets a cage. */
export function meets(cage: Cage, ds: number[]): boolean {
  switch (cage.op) {
    case '': return ds[0] === cage.target;
    case '+': return ds.reduce((a, b) => a + b, 0) === cage.target;
    case '×': return ds.reduce((a, b) => a * b, 1) === cage.target;
    case '−': return Math.abs(ds[0] - ds[1]) === cage.target;
    case '÷': return Math.max(ds[0], ds[1]) === cage.target * Math.min(ds[0], ds[1]);
  }
}

/**
 * Every way to fill a cage from the current candidates, as a union per cell,
 * plus the rows and columns each digit must use. Null if nothing fits.
 */
function cageUnion(N: number, cage: Cage, c: Uint16Array): { per: number[]; fills: number[][] } | null {
  const cells = cage.cells, n = cells.length;
  const per = new Array(n).fill(0);
  const fills: number[][] = [];
  const ds = new Array(n).fill(0);
  const rec = (t: number, sum: number, prod: number) => {
    if (cage.op === '+' && sum > cage.target) return;
    if (cage.op === '×' && cage.target % prod) return;
    if (t === n) {
      if (!meets(cage, ds)) return;
      for (let k = 0; k < n; k++) per[k] |= bit(ds[k]);
      fills.push(ds.slice());
      return;
    }
    const i = cells[t], r = Math.floor(i / N), col = i % N;
    let m = c[i];
    for (let k = 0; k < t; k++) {
      const j = cells[k];
      if (Math.floor(j / N) === r || j % N === col) m &= ~bit(ds[k]);
    }
    while (m) {
      const d = low(m);
      m &= m - 1;
      ds[t] = d;
      rec(t + 1, sum + d, prod * d);
    }
  };
  rec(0, 0, 1);
  return fills.length ? { per, fills } : null;
}

type Elim = { technique: string; cells: number[] };

function cageMaths(p: Cages, c: Uint16Array): Elim | null {
  for (const cage of p.cages) {
    if (cage.cells.every((i) => pop(c[i]) === 1)) continue;
    const u = cageUnion(p.size, cage, c);
    if (!u) { for (const i of cage.cells) c[i] = 0; return { technique: 'cage-maths', cells: cage.cells }; }
    let changed = false;
    cage.cells.forEach((i, t) => { const m = c[i] & u.per[t]; if (m !== c[i]) { c[i] = m; changed = true; } });
    if (changed) return { technique: 'cage-maths', cells: cage.cells };
  }
  return null;
}

/** A digit every fill of a cage places in one row (or column) is used up there. */
function cageLines(p: Cages, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const cage of p.cages) {
    if (cage.cells.length < 2) continue;
    const u = cageUnion(N, cage, c);
    if (!u) continue;
    for (let d = 1; d <= N; d++) {
      for (const axis of [0, 1]) {
        const key = (i: number) => (axis === 0 ? Math.floor(i / N) : i % N);
        for (let L = 0; L < N; L++) {
          if (!cage.cells.some((i) => key(i) === L)) continue;
          const always = u.fills.every((f) => f.some((x, k) => x === d && key(cage.cells[k]) === L));
          if (!always) continue;
          const line = Array.from({ length: N }, (_, k) => (axis === 0 ? L * N + k : k * N + L));
          let changed = false;
          for (const j of line) if (p.cageOf[j] !== p.cageOf[cage.cells[0]] && c[j] & bit(d)) { c[j] &= ~bit(d); changed = true; }
          if (changed) return { technique: 'cage-lines', cells: [...cage.cells, ...line] };
        }
      }
    }
  }
  return null;
}

function nakedPairs(p: Cages, c: Uint16Array): Elim | null {
  for (const line of lines(p.size)) {
    for (let x = 0; x < line.length; x++) {
      const m = c[line[x]];
      if (pop(m) !== 2) continue;
      for (let y = x + 1; y < line.length; y++) {
        if (c[line[y]] !== m) continue;
        let changed = false;
        for (const k of line) if (k !== line[x] && k !== line[y] && c[k] & m) { c[k] &= ~m; changed = true; }
        if (changed) return { technique: 'pairs', cells: line };
      }
    }
  }
  return null;
}

function hiddenPairs(p: Cages, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const line of lines(N)) {
    for (let d1 = 1; d1 <= N; d1++) for (let d2 = d1 + 1; d2 <= N; d2++) {
      const s1 = line.filter((k) => c[k] & bit(d1)), s2 = line.filter((k) => c[k] & bit(d2));
      if (s1.length !== 2 || s2.length !== 2 || s1[0] !== s2[0] || s1[1] !== s2[1]) continue;
      const m = bit(d1) | bit(d2);
      let changed = false;
      for (const k of s1) if (c[k] & ~m) { c[k] &= m; changed = true; }
      if (changed) return { technique: 'hidden-pairs', cells: line };
    }
  }
  return null;
}

export function baseCandidates(p: Cages, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = v[i] ? bit(v[i]) : all;
  for (const cage of p.cages) if (cage.op === '' && !v[cage.cells[0]]) c[cage.cells[0]] = bit(cage.target);
  settle(p, c, v);
  return c;
}

function settle(p: Cages, c: Uint16Array, v?: ArrayLike<number>) {
  const N = p.size;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < N * N; i++) {
      if (pop(c[i]) !== 1) continue;
      if (v && !v[i]) continue; // only placed digits rule out others until a step places them
      const r = Math.floor(i / N), col = i % N;
      for (let k = 0; k < N; k++) for (const j of [r * N + k, k * N + col]) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

const ELIMS: [number, (p: Cages, c: Uint16Array) => Elim | null][] = [
  [2, cageMaths], [3, nakedPairs], [3, cageLines], [4, hiddenPairs],
];

function contradiction(p: Cages, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    let union = 0;
    for (const k of line) union |= c[k];
    if (pop(union) < p.size) return true;
  }
  return false;
}

function reduce(p: Cages, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

type Place = { i: number; d: number; kind: 'single' | 'last-digit' | 'only-place'; line?: number[] };
function placements(p: Cages, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size;
  const out: Place[] = [];
  const seen = new Set<number>();
  for (const cage of p.cages) if (cage.op === '' && !v[cage.cells[0]]) { out.push({ i: cage.cells[0], d: cage.target, kind: 'single' }); seen.add(cage.cells[0]); }
  if (out.length) return out;
  for (let i = 0; i < N * N; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-digit' }); seen.add(i); }
  for (const line of lines(N)) {
    for (let d = 1; d <= N; d++) {
      if (line.some((k) => v[k] === d)) continue;
      const spots = line.filter((k) => !v[k] && c[k] & bit(d));
      if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', line }); seen.add(spots[0]); }
    }
  }
  return out;
}

function rowCol(N: number, i: number) {
  const r = Math.floor(i / N), col = i % N;
  const out: number[] = [];
  for (let k = 0; k < N; k++) { out.push(r * N + k); if (k !== r) out.push(k * N + col); }
  return out;
}

function whatIf(p: Cages, v: ArrayLike<number>, c: Uint16Array): boolean {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= N; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      for (let k = 0; k < 4; k++) { settle(p, t); reduce(p, t, 3, new Set()); }
      settle(p, t);
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

/** Every placement available now, found with the easiest technique that gets there. */
export function deductions(p: Cages, v: ArrayLike<number>): Deduction[] {
  const N = p.size;
  const c = baseCandidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) { reduce(p, c, Math.min(tier, 4), used); settle(p, c); reduce(p, c, Math.min(tier, 4), used); }
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < N * N * N && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({
        technique: x.kind === 'single' ? 'single' : hardest && TIER[hardest] > 1 ? hardest : x.kind,
        set: [{ i: x.i, v: x.d }],
        focus: x.kind === 'single' ? [x.i] : x.line ?? (hardest ? p.cages[p.cageOf[x.i]].cells : rowCol(N, x.i)),
      }));
    }
  }
  return [];
}

export function grade(p: Cages): { tier: number; steps: number } {
  const v = new Array(p.size * p.size).fill(0);
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 600) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Cages, limit = 2): number {
  const N = p.size;
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    for (let k = 0; k < 6; k++) { settle(p, c); if (!cageMaths(p, c)) break; }
    settle(p, c);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < N * N; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      if (satisfies(p, Array.from(c, low))) found++;
      return;
    }
    for (let d = 1; d <= N; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(baseCandidates(p, new Array(N * N).fill(0)));
  return found;
}

export function satisfies(p: Cages, v: ArrayLike<number>): boolean {
  const N = p.size;
  for (const line of lines(N)) {
    const s = new Set(line.map((k) => v[k]));
    if (s.size !== N || s.has(0)) return false;
  }
  return p.cages.every((cg) => meets(cg, cg.cells.map((i) => v[i])));
}

export const label = (c: Cage) => `${c.target}${c.op}`;
