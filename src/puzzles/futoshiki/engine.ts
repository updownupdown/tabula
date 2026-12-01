/**
 * Futoshiki: fill an N×N grid with 1..N so no digit repeats in a row or
 * column, and every inequality sign between neighbours holds.
 *
 * The solver works on candidate bitmasks (bit d = digit d possible) and
 * names each step after the technique a person would use.
 */
import type { Deduction, Technique } from '../kit';

export interface FutoshikiData {
  size: number;
  /** Given digits, 0 for empty. */
  givens: number[];
  /** [a, b]: the digit in cell a is less than the digit in cell b. Cells are orthogonal neighbours. */
  lt: [number, number][];
}
export type Futoshiki = FutoshikiData;

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell sees every other digit in its row and column, so only one digit is left for it.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A digit has just one cell left in a row or column where it can go.' },
  { id: 'sign-limits', name: 'Sign limits', tier: 2, summary: 'A cell that is smaller than a neighbour can’t be the biggest digit, and the bigger cell can’t be 1. Follow the signs to push the limits further.' },
  { id: 'chains', name: 'Sign chains', tier: 3, summary: 'Signs that run in a chain fix how far each cell can be from the ends: three cells in a rising chain need at least three different digits.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells in a row or column that can only hold the same two digits use them up, so no other cell there can have them.' },
  { id: 'hidden-pairs', name: 'Hidden pairs', tier: 4, summary: 'Two digits that can only go in the same two cells of a line claim those cells; nothing else fits there.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easy steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const high = (m: number) => 31 - Math.clz32(m);

export function lines(N: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < N; r++) out.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) out.push(Array.from({ length: N }, (_, r) => r * N + c));
  return out;
}

/** Candidates from placed digits only (row and column eliminations). */
export function baseCandidates(p: Futoshiki, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = ((1 << (N + 1)) - 2);
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = v[i] ? bit(v[i]) : all;
  for (let i = 0; i < N * N; i++) {
    if (!v[i]) continue;
    const r = Math.floor(i / N), col = i % N;
    for (let k = 0; k < N; k++) {
      const a = r * N + k, b = k * N + col;
      if (a !== i) c[a] &= ~bit(v[i]);
      if (b !== i) c[b] &= ~bit(v[i]);
    }
  }
  return c;
}

type Elim = { technique: string; cells: number[] };

/** One pass of an elimination technique. Returns what it used, or null if nothing changed. */
function signLimits(p: Futoshiki, c: Uint16Array): Elim | null {
  for (const [a, b] of p.lt) {
    if (!c[a] || !c[b]) continue;
    const maxB = high(c[b]), minA = low(c[a]);
    const na = c[a] & ((1 << maxB) - 1);
    const nb = c[b] & ~((1 << (minA + 1)) - 1);
    if (na !== c[a] || nb !== c[b]) { c[a] = na; c[b] = nb; return { technique: 'sign-limits', cells: [a, b] }; }
  }
  return null;
}

/** Longest rising chain through each cell bounds its digit from both ends. */
function chains(p: Futoshiki, c: Uint16Array): Elim | null {
  const N = p.size;
  const below = new Map<number, number[]>(), above = new Map<number, number[]>();
  for (const [a, b] of p.lt) { (above.get(a) ?? above.set(a, []).get(a)!).push(b); (below.get(b) ?? below.set(b, []).get(b)!).push(a); }
  const depthDown = new Map<number, number>(), depthUp = new Map<number, number>();
  const down = (i: number): number => depthDown.get(i) ?? (depthDown.set(i, 1 + Math.max(0, ...(below.get(i) ?? []).map(down))), depthDown.get(i)!);
  const up = (i: number): number => depthUp.get(i) ?? (depthUp.set(i, 1 + Math.max(0, ...(above.get(i) ?? []).map(up))), depthUp.get(i)!);
  for (let i = 0; i < N * N; i++) {
    const lo = down(i), hi = N + 1 - up(i);
    if (lo <= 2 && hi >= N - 1) continue; // sign limits already covers one step
    let m = c[i];
    for (let d = 1; d <= N; d++) if (d < lo || d > hi) m &= ~bit(d);
    if (m !== c[i]) { c[i] = m; return { technique: 'chains', cells: [i, ...(below.get(i) ?? []), ...(above.get(i) ?? [])] }; }
  }
  return null;
}

function nakedPairs(p: Futoshiki, c: Uint16Array): Elim | null {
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

function hiddenPairs(p: Futoshiki, c: Uint16Array): Elim | null {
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

/** Row/column consistency after placements: remove a placed digit from its lines. */
function settle(p: Futoshiki, c: Uint16Array) {
  const N = p.size;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < N * N; i++) {
      if (pop(c[i]) !== 1) continue;
      const r = Math.floor(i / N), col = i % N;
      for (let k = 0; k < N; k++) {
        for (const j of [r * N + k, k * N + col]) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
      }
    }
  }
}

const ELIMS: [number, (p: Futoshiki, c: Uint16Array) => Elim | null][] = [
  [2, signLimits], [3, chains], [3, nakedPairs], [4, hiddenPairs],
];

function contradiction(p: Futoshiki, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    let union = 0;
    for (const k of line) union |= c[k];
    if (pop(union) < p.size) return true;
  }
  return false;
}

/** Apply eliminations of tier <= maxTier until nothing changes. Returns the hardest technique used. */
function reduce(p: Futoshiki, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (;;) {
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

function placements(p: Futoshiki, v: ArrayLike<number>, c: Uint16Array): { i: number; d: number; kind: 'last-digit' | 'only-place'; line?: number[] }[] {
  const N = p.size;
  const out: { i: number; d: number; kind: 'last-digit' | 'only-place'; line?: number[] }[] = [];
  const seen = new Set<number>();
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

/** Trial: assume each candidate and propagate with tier <= 3; a contradiction eliminates it. */
function whatIf(p: Futoshiki, v: ArrayLike<number>, c: Uint16Array): number[] | null {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= N; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      settle(p, t);
      reduce(p, t, 3, new Set());
      settle(p, t);
      if (contradiction(p, t)) { c[i] &= ~bit(d); return [i]; }
    }
  }
  return null;
}

/**
 * Every placement available now, found with the easiest technique that gets
 * there. Values in v are taken as given (wrong entries are found by Check).
 */
export function deductions(p: Futoshiki, v: ArrayLike<number>): Deduction[] {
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
        focus: [...new Set([...(x.line ?? rowCol(N, x.i)), ...p.lt.filter(([a, b]) => a === x.i || b === x.i).flat()])],
      }));
    }
  }
  return [];
}

/** Solve from the givens like a person would. Returns the hardest tier needed, or 0 if stuck. */
export function grade(p: Futoshiki): { tier: number; steps: number } {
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

/** Count solutions up to limit with candidate propagation and branching. */
export function countSolutions(p: Futoshiki, limit = 2): number {
  const N = p.size;
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    settle(p, c);
    for (let k = 0; k < 6; k++) if (!signLimits(p, c)) break;
    settle(p, c);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < N * N; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      // all fixed: verify signs
      for (const [a, b] of p.lt) if (low(c[a]) >= low(c[b])) return;
      found++;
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
  const c = baseCandidates(p, p.givens);
  rec(c);
  return found;
}

export function satisfies(p: Futoshiki, v: ArrayLike<number>): boolean {
  const N = p.size;
  for (const line of lines(N)) {
    const s = new Set(line.map((k) => v[k]));
    if (s.size !== N || s.has(0)) return false;
  }
  return p.lt.every(([a, b]) => v[a] < v[b]);
}
