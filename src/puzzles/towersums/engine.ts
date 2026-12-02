/**
 * Tower Sums: fill an N×N grid with 1..N so no digit repeats in a row or
 * column. Each digit is a tower that tall. A number outside the grid is the
 * sum of the towers seen from there: a tower is seen if every tower in front
 * of it is shorter.
 *
 * The solver works on candidate bitmasks (bit d = digit d possible).
 */
import type { Deduction, Technique } from '../kit';

export interface TowerSumsData {
  size: number;
  givens: number[];
  /** Sums seen from each side, per column or row; -1 for no clue. */
  top: number[];
  bottom: number[];
  left: number[];
  right: number[];
}
export interface TowerSums extends TowerSumsData {
  /** Every line with a clue: cells in order from the viewer, and the sum. */
  clued: { cells: number[]; sum: number }[];
}

export function load(d: TowerSumsData): TowerSums {
  const N = d.size, clued: TowerSums['clued'] = [];
  for (let k = 0; k < N; k++) {
    const col = Array.from({ length: N }, (_, r) => r * N + k), row = Array.from({ length: N }, (_, c) => k * N + c);
    if (d.top[k] >= 0) clued.push({ cells: col, sum: d.top[k] });
    if (d.bottom[k] >= 0) clued.push({ cells: col.slice().reverse(), sum: d.bottom[k] });
    if (d.left[k] >= 0) clued.push({ cells: row, sum: d.left[k] });
    if (d.right[k] >= 0) clued.push({ cells: row.slice().reverse(), sum: d.right[k] });
  }
  return { ...d, clued };
}

/** The towers seen along a filled line, added up. */
export function towersumsSum(vals: number[]) {
  let s = 0, top = 0;
  for (const x of vals) if (x > top) { s += x; top = x; }
  return s;
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'A cell sees every other digit in its row and column, so only one digit is left for it.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A digit has just one cell left in a row or column where it can go.' },
  { id: 'in-front', name: 'The first tower', tier: 2, summary: 'The first tower is always seen, and so is the tallest. A sum equal to the tallest puts it in front; otherwise the first tower can be no taller than the sum minus the tallest.' },
  { id: 'line-fit', name: 'Fitting the line', tier: 3, summary: 'Try every way one row or column could be filled to match its sum. Anything that never turns up is ruled out.' },
  { id: 'pairs', name: 'Pairs', tier: 4, summary: 'Two cells in a line that can only hold the same two digits use them up, so no other cell there can have them.' },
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

function settle(p: TowerSums, c: Uint16Array) {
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

type Elim = { technique: string; cells: number[] };

function inFront(p: TowerSums, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const { cells, sum } of p.clued) {
    // The tallest in front hides the rest, so the sum is N. Otherwise the first d and N are both seen: d <= sum - N.
    const keep = sum === N ? bit(N) : ((1 << (Math.min(N - 1, sum - N) + 1)) - 2);
    const m = c[cells[0]] & keep;
    if (m !== c[cells[0]]) { c[cells[0]] = m; return { technique: 'in-front', cells }; }
  }
  return null;
}

function lineFit(p: TowerSums, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const { cells, sum } of p.clued) {
    const seen = new Uint16Array(N), cur = new Array(N).fill(0);
    let used = 0;
    const rec = (k: number) => {
      if (k === N) {
        if (towersumsSum(cur) === sum) for (let j = 0; j < N; j++) seen[j] |= bit(cur[j]);
        return;
      }
      for (let d = 1; d <= N; d++) {
        if (!(c[cells[k]] & bit(d)) || used & bit(d)) continue;
        used |= bit(d); cur[k] = d;
        rec(k + 1);
        used &= ~bit(d);
      }
    };
    rec(0);
    let changed = false;
    for (let j = 0; j < N; j++) if ((c[cells[j]] & seen[j]) !== c[cells[j]]) { c[cells[j]] &= seen[j]; changed = true; }
    if (changed) return { technique: 'line-fit', cells };
  }
  return null;
}

function nakedPairs(p: TowerSums, c: Uint16Array): Elim | null {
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

const ELIMS: [number, (p: TowerSums, c: Uint16Array) => Elim | null][] = [[2, inFront], [3, lineFit], [4, nakedPairs]];

function contradiction(p: TowerSums, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    let union = 0;
    for (const k of line) union |= c[k];
    if (pop(union) < p.size) return true;
  }
  return false;
}

function reduce(p: TowerSums, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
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

function baseCandidates(p: TowerSums, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = Uint16Array.from({ length: N * N }, (_, i) => (v[i] ? bit(v[i]) : all));
  settle(p, c);
  return c;
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; line?: number[] };
function placements(p: TowerSums, v: ArrayLike<number>, c: Uint16Array): Place[] {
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

function cross(N: number, i: number) {
  const r = Math.floor(i / N), col = i % N, out: number[] = [];
  for (let k = 0; k < N; k++) { out.push(r * N + k); if (k !== r) out.push(k * N + col); }
  return out;
}

function whatIf(p: TowerSums, v: ArrayLike<number>, c: Uint16Array): boolean {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= N; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      settle(p, t);
      reduce(p, t, 4, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: TowerSums, v: ArrayLike<number>): Deduction[] {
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
      return pl.map((x) => ({ technique: hardest && TIER[hardest] > 1 ? hardest : x.kind, set: [{ i: x.i, v: x.d }], focus: x.line ?? cross(N, x.i) }));
    }
  }
  return [];
}

export function grade(p: TowerSums): { tier: number; steps: number } {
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

export function countSolutions(p: TowerSums, limit = 2): number {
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

export function satisfies(p: TowerSums, v: ArrayLike<number>): boolean {
  for (const line of lines(p.size)) {
    const s = new Set(line.map((k) => v[k]));
    if (s.size !== p.size || s.has(0)) return false;
  }
  return p.clued.every(({ cells, sum }) => towersumsSum(cells.map((k) => v[k])) === sum);
}
