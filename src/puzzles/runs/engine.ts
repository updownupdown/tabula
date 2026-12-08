/**
 * Runs: fill the white cells of an N×N grid with 1..N. No digit repeats in a
 * row or column (digits printed in black cells count too). Each unbroken
 * stretch of white cells across or down (a "run") holds a set of
 * consecutive digits, in any order. Black cells stay empty.
 *
 * The solver works on candidate bitmasks (bit d = digit d possible).
 */
import type { Deduction, Technique } from '../kit';

export interface RunsData {
  size: number;
  /** 1 for a black cell. */
  black: number[];
  /** Printed digits: in a black cell a clue, in a white cell a given. */
  givens: number[];
}
export interface Runs extends RunsData {
  /** Every run of white cells, across then down. */
  runs: number[][];
  /** For each cell, the runs it belongs to. */
  runOf: number[][];
  /** For each white cell, the white cells sharing its row or column. */
  peers: number[][];
  /** For each cell, digits printed in black cells of its row and column. */
  blocked: number[];
}

export function load(d: RunsData): Runs {
  const N = d.size, runs: number[][] = [], runOf: number[][] = Array.from({ length: N * N }, () => []);
  for (const across of [true, false]) {
    for (let a = 0; a < N; a++) {
      let cur: number[] = [];
      const flush = () => { if (cur.length) { runs.push(cur); for (const k of cur) runOf[k].push(runs.length - 1); } cur = []; };
      for (let b = 0; b < N; b++) {
        const i = across ? a * N + b : b * N + a;
        if (d.black[i]) flush(); else cur.push(i);
      }
      flush();
    }
  }
  const peers = Array.from({ length: N * N }, (_, i) => {
    if (d.black[i]) return [];
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    for (let k = 0; k < N; k++) {
      if (k !== c && !d.black[r * N + k]) out.push(r * N + k);
      if (k !== r && !d.black[k * N + c]) out.push(k * N + c);
    }
    return out;
  });
  const blocked = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N;
    let m = 0;
    for (let k = 0; k < N; k++) for (const j of [r * N + k, k * N + c]) if (d.black[j] && d.givens[j]) m |= 1 << d.givens[j];
    return m;
  });
  return { ...d, runs, runOf, peers, blocked };
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'Every other digit is already in the cell’s row or column, or too far from a digit in its run.' },
  { id: 'reach', name: 'Reach', tier: 1, summary: 'A run of 3 cells holding a 5 can only use digits from 3 to 7: no digit can sit further from the 5 than the run is long.' },
  { id: 'fit', name: 'Fitting the run', tier: 2, summary: 'Try each stretch of consecutive digits the run could hold. Digits that fit in no stretch are ruled out.' },
  { id: 'sure', name: 'Sure digits', tier: 3, summary: 'A digit that turns up in every stretch a run could hold must be in that run, so it can’t go anywhere else in the line. If only one cell of the run can take it, it goes there.' },
  { id: 'pairs', name: 'Pairs', tier: 4, summary: 'Two cells in a row or column that can only hold the same two digits use them up, so no other cell in that line can have them.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easier steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
export const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const range = (a: number, b: number) => (a > b ? 0 : ((1 << (b + 1)) - 1) & ~((1 << a) - 1));

function settle(p: Runs, c: Uint16Array) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < c.length; i++) {
      if (p.black[i] || pop(c[i]) !== 1) continue;
      for (const j of p.peers[i]) if (c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

type Elim = { technique: string; cells: number[] };

/** A run with a settled digit: the rest lie within reach of it. */
function reach(p: Runs, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const run of p.runs) {
    const L = run.length;
    let lo = 1, hi = N;
    for (const k of run) if (pop(c[k]) === 1) { const d = low(c[k]); lo = Math.max(lo, d - L + 1); hi = Math.min(hi, d + L - 1); }
    const keep = range(lo, hi);
    let changed = false;
    for (const k of run) if (c[k] & ~keep) { c[k] &= keep; changed = true; }
    if (changed) return { technique: 'reach', cells: run };
  }
  return null;
}

/** Can the run's cells take the digits lo..lo+L-1, one each? */
function matches(run: number[], c: Uint16Array, lo: number): boolean {
  const L = run.length, win = range(lo, lo + L - 1);
  const owner = new Map<number, number>();
  const tryCell = (x: number, seen: Set<number>): boolean => {
    let m = c[run[x]] & win;
    while (m) {
      const d = low(m); m &= m - 1;
      if (seen.has(d)) continue;
      seen.add(d);
      const o = owner.get(d);
      if (o === undefined || tryCell(o, seen)) { owner.set(d, x); return true; }
    }
    return false;
  };
  for (let x = 0; x < L; x++) if (!tryCell(x, new Set())) return false;
  return true;
}

/** The starting digits of every stretch the run could hold. */
export function windows(p: Runs, run: number[], c: Uint16Array): number[] {
  const out: number[] = [];
  for (let lo = 1; lo + run.length - 1 <= p.size; lo++) if (matches(run, c, lo)) out.push(lo);
  return out;
}

function fit(p: Runs, c: Uint16Array): Elim | null {
  for (const run of p.runs) {
    let keep = 0;
    for (const lo of windows(p, run, c)) keep |= range(lo, lo + run.length - 1);
    let changed = false;
    for (const k of run) if (c[k] & ~keep) { c[k] &= keep; changed = true; }
    if (changed) return { technique: 'fit', cells: run };
  }
  return null;
}

function sure(p: Runs, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const run of p.runs) {
    const ws = windows(p, run, c);
    if (!ws.length) continue;
    let must = (1 << (N + 1)) - 2;
    for (const lo of ws) must &= range(lo, lo + run.length - 1);
    let changed = false;
    const inRun = new Set(run);
    // Same line, outside the run.
    const r0 = Math.floor(run[0] / N), c0 = run[0] % N;
    const across = run.length > 1 && Math.floor(run[1] / N) === r0;
    const line = Array.from({ length: N }, (_, k) => (across ? r0 * N + k : k * N + c0)).filter((k) => !p.black[k] && !inRun.has(k));
    for (const k of line) if (c[k] & must) { c[k] &= ~must; changed = true; }
    // Only one cell of the run can take a sure digit.
    for (let m = must; m; m &= m - 1) {
      const d = low(m);
      const spots = run.filter((k) => c[k] & bit(d));
      if (spots.length === 1 && c[spots[0]] !== bit(d)) { c[spots[0]] = bit(d); changed = true; }
    }
    if (changed) return { technique: 'sure', cells: run };
  }
  return null;
}

function lineCells(p: Runs): number[][] {
  const N = p.size, out: number[][] = [];
  for (let a = 0; a < N; a++) {
    out.push(Array.from({ length: N }, (_, b) => a * N + b).filter((k) => !p.black[k]));
    out.push(Array.from({ length: N }, (_, b) => b * N + a).filter((k) => !p.black[k]));
  }
  return out;
}

function pairs(p: Runs, c: Uint16Array): Elim | null {
  for (const line of lineCells(p)) {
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

const ELIMS: [number, (p: Runs, c: Uint16Array) => Elim | null][] = [[1, reach], [2, fit], [3, sure], [4, pairs]];

export function contradiction(p: Runs, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!p.black[i] && !c[i]) return true;
  for (const run of p.runs) if (!windows(p, run, c).length) return true;
  return false;
}

function reduce(p: Runs, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 3000; guard++) {
    if (contradiction(p, c)) return;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); settle(p, c); break; }
    }
    if (!hit) return;
  }
}

export function baseCandidates(p: Runs, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = Uint16Array.from({ length: N * N }, (_, i) => (p.black[i] ? 0 : v[i] ? bit(v[i]) : all & ~p.blocked[i]));
  settle(p, c);
  return c;
}

function whatIf(p: Runs, v: ArrayLike<number>, c: Uint16Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (p.black[i] || v[i] || pop(c[i]) < 2) continue;
    for (let m = c[i]; m; m &= m - 1) {
      const d = low(m);
      const t = c.slice();
      t[i] = bit(d);
      settle(p, t);
      reduce(p, t, 4, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Runs, v: ArrayLike<number>, maxTier = 5): Deduction[] {
  const c = baseCandidates(p, v);
  const used = new Set<string>();
  const singles = () => {
    const out: number[] = [];
    for (let i = 0; i < c.length; i++) if (!p.black[i] && !v[i] && pop(c[i]) === 1) out.push(i);
    return out;
  };
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 4), used);
    if (tier === 5) {
      let guard = 0;
      while (!singles().length && guard++ < 400 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const s = singles();
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return s.map((i) => ({ technique: hardest ?? 'last-digit', set: [{ i, v: low(c[i]) }], focus: [i, ...p.runOf[i].flatMap((r) => p.runs[r])] }));
    }
  }
  return [];
}

export function grade(p: Runs, maxTier = 5): { tier: number; steps: number } {
  const v = p.givens.map((x, i) => (p.black[i] ? 0 : x));
  let tier = 1, steps = 0;
  const open = () => v.some((x, i) => !p.black[i] && !x);
  while (open()) {
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 600) return { tier: 0, steps };
  }
  return { tier, steps };
}

/** Solutions up to limit. Gives up after budget search nodes and reports count -1. */
export function countSolutions(p: Runs, limit = 2, start?: Uint16Array, pick?: (m: number) => number[], budget = 20000): { count: number; first?: number[] } {
  let found = 0, first: number[] | undefined, nodes = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit || nodes > budget) return;
    nodes++;
    reduce(p, c, 3, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { if (p.black[i]) continue; const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      const sol = Array.from(c, (m, i) => (p.black[i] ? 0 : low(m)));
      if (satisfies(p, sol)) { found++; first ??= sol; }
      return;
    }
    const ds: number[] = [];
    for (let m = c[best]; m; m &= m - 1) ds.push(low(m));
    for (const d of pick ? pick(c[best]) : ds) {
      const t = c.slice();
      t[best] = bit(d);
      settle(p, t);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(start ?? baseCandidates(p, p.givens.map((x, i) => (p.black[i] ? 0 : x))));
  return { count: nodes > budget && found < limit ? -1 : found, first };
}

export function satisfies(p: Runs, v: ArrayLike<number>): boolean {
  const N = p.size;
  for (let a = 0; a < N; a++) {
    let row = 0, col = 0;
    for (let b = 0; b < N; b++) {
      for (const [i, isRow] of [[a * N + b, true], [b * N + a, false]] as [number, boolean][]) {
        const d = p.black[i] ? p.givens[i] : v[i];
        if (!p.black[i] && !d) return false;
        if (!d) continue;
        const m = isRow ? row : col;
        if (m & bit(d)) return false;
        if (isRow) row |= bit(d); else col |= bit(d);
      }
    }
  }
  for (const run of p.runs) {
    const ds = run.map((k) => v[k]);
    if (Math.max(...ds) - Math.min(...ds) !== run.length - 1) return false;
  }
  return true;
}
