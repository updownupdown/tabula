/**
 * Dots: fill an N×N grid with 1..N so no digit repeats in a row or column.
 * Every pair of neighbours carries the truth about itself: a white dot means
 * the two digits are consecutive, a black dot means one is double the other,
 * and no dot means neither. (1 and 2 are both, and always get a black dot.)
 *
 * The solver works on candidate bitmasks (bit d = digit d possible).
 */
import type { Deduction, Technique } from '../kit';

export interface DotsData {
  size: number;
  /** Given digits, 0 for empty. */
  givens: number[];
  /** One per neighbour pair, across-pairs row by row then down-pairs: 0 none, 1 white, 2 black. */
  dots: number[];
}
export interface Dots extends DotsData {
  /** The two cells of each neighbour pair, in the order of dots. */
  ends: [number, number][];
}

export const WHITE = 1, BLACK = 2;

export function load(d: DotsData): Dots {
  const N = d.size, ends: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c + 1 < N; c++) ends.push([r * N + c, r * N + c + 1]);
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c < N; c++) ends.push([r * N + c, (r + 1) * N + c]);
  return { ...d, ends };
}

/** The dot two digits would show. */
export function dotFor(x: number, y: number) {
  if (x === 2 * y || y === 2 * x) return BLACK;
  if (Math.abs(x - y) === 1) return WHITE;
  return 0;
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell sees every other digit in its row and column, so only one digit is left for it.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A digit has just one cell left in a row or column where it can go.' },
  { id: 'read-dots', name: 'Read the dots', tier: 2, summary: 'A dot limits both cells: beside a white dot, a cell needs a neighbour one away; beside a black dot, one double or half. A 5 can never touch a black dot.' },
  { id: 'no-dot', name: 'No dot', tier: 3, summary: 'No dot means the two cells are neither consecutive nor double. If a cell’s neighbour could only be 3 or 4, the cell can’t be 2, 3, 4, 5, 6 or 8.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells in a row or column that can only hold the same two digits use them up, so no other cell there can have them.' },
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

function baseCandidates(p: Dots, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = v[i] ? bit(v[i]) : all;
  settle(p, c);
  return c;
}

function settle(p: Dots, c: Uint16Array) {
  const N = p.size;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < N * N; i++) {
      if (pop(c[i]) !== 1) continue;
      const r = Math.floor(i / N), col = i % N;
      for (let k = 0; k < N; k++) for (const j of [r * N + k, k * N + col]) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

/** Digits of mask a that have a partner in mask b under dot kind k. */
function support(a: number, b: number, k: number, N: number) {
  let out = 0;
  for (let x = 1; x <= N; x++) {
    if (!(a & bit(x))) continue;
    for (let y = 1; y <= N; y++) if (b & bit(y) && x !== y && dotFor(x, y) === k) { out |= bit(x); break; }
  }
  return out;
}

type Elim = { technique: string; cells: number[] };

function edgeElim(p: Dots, c: Uint16Array, withDot: boolean, id: string): Elim | null {
  const N = p.size;
  for (let e = 0; e < p.ends.length; e++) {
    if ((p.dots[e] > 0) !== withDot) continue;
    const [a, b] = p.ends[e];
    const na = support(c[a], c[b], p.dots[e], N), nb = support(c[b], c[a], p.dots[e], N);
    if (na !== c[a] || nb !== c[b]) { c[a] = na; c[b] = nb; return { technique: id, cells: [a, b] }; }
  }
  return null;
}

function nakedPairs(p: Dots, c: Uint16Array): Elim | null {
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

function hiddenPairs(p: Dots, c: Uint16Array): Elim | null {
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

const ELIMS: [number, (p: Dots, c: Uint16Array) => Elim | null][] = [
  [2, (p, c) => edgeElim(p, c, true, 'read-dots')],
  [3, (p, c) => edgeElim(p, c, false, 'no-dot')],
  [3, nakedPairs],
  [4, hiddenPairs],
];

function contradiction(p: Dots, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    let union = 0;
    for (const k of line) union |= c[k];
    if (pop(union) < p.size) return true;
  }
  return false;
}

function reduce(p: Dots, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); settle(p, c); break; }
    }
    if (!hit) return;
  }
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; line?: number[] };
function placements(p: Dots, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size, out: Place[] = [], seen = new Set<number>();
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
  const r = Math.floor(i / N), col = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { out.push(r * N + k); if (k !== r) out.push(k * N + col); }
  return out;
}

function whatIf(p: Dots, v: ArrayLike<number>, c: Uint16Array): boolean {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= N; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      settle(p, t);
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Dots, v: ArrayLike<number>): Deduction[] {
  const N = p.size;
  const c = baseCandidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) reduce(p, c, Math.min(tier, 4), used);
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < N * N * N && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({
        technique: hardest && TIER[hardest] > 1 ? hardest : x.kind,
        set: [{ i: x.i, v: x.d }],
        focus: [...new Set([...(x.line ?? rowCol(N, x.i))])],
      }));
    }
  }
  return [];
}

export function grade(p: Dots): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 400) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Dots, limit = 2): number {
  const N = p.size;
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    reduce(p, c, 3, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < N * N; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (satisfies(p, Array.from(c, low))) found++; return; }
    for (let d = 1; d <= N; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      settle(p, t);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(baseCandidates(p, p.givens));
  return found;
}

export function satisfies(p: Dots, v: ArrayLike<number>): boolean {
  for (const line of lines(p.size)) {
    const s = new Set(line.map((k) => v[k]));
    if (s.size !== p.size || s.has(0)) return false;
  }
  return p.ends.every(([a, b], e) => dotFor(v[a], v[b]) === p.dots[e]);
}
