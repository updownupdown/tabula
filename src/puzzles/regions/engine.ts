/**
 * Regions: the grid is split into outlined regions of one to five cells. A
 * region of n cells holds each digit 1..n once. The same digit never touches
 * itself, not even at a corner.
 *
 * The solver works on candidate bitmasks (bit d = digit d possible).
 */
import type { Deduction, Technique } from '../kit';

export interface RegionsData { rows: number; cols: number; region: number[]; givens: number[] }
export interface Regions extends RegionsData {
  cells: number[][];
  /** The eight neighbours of each cell. */
  touch: number[][];
}

export function load(d: RegionsData): Regions {
  const n = d.rows * d.cols;
  const cells: number[][] = [];
  d.region.forEach((g, i) => { (cells[g] ??= []).push(i); });
  const touch = Array.from({ length: n }, (_, i) => {
    const r = Math.floor(i / d.cols), c = i % d.cols, out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < d.rows && cc < d.cols) out.push(rr * d.cols + cc);
    }
    return out;
  });
  return { ...d, cells, touch };
}

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last digit', tier: 1, summary: 'Its region and its eight neighbours rule out every digit but one.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A digit has just one cell left in its region where it can go.' },
  { id: 'touching', name: 'Touching all of them', tier: 2, summary: 'Wherever a digit goes in a region, it would touch a certain cell next door. So that cell can’t hold the digit.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells of a region that can only hold the same two digits use them up; no other cell there can have them.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a digit and follow the easier steps. If it leads to a clash, that digit is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

export function baseCandidates(p: Regions, v: ArrayLike<number>): Uint8Array {
  const n = p.rows * p.cols;
  const c = new Uint8Array(n);
  for (let i = 0; i < n; i++) {
    const size = p.cells[p.region[i]].length;
    c[i] = v[i] ? bit(v[i]) : ((1 << (size + 1)) - 2);
  }
  settle(p, c, v);
  return c;
}

/** Placed digits rule themselves out of their region and their neighbours. */
function settle(p: Regions, c: Uint8Array, v?: ArrayLike<number>) {
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < c.length; i++) {
      if (pop(c[i]) !== 1) continue;
      if (v && !v[i]) continue;
      for (const j of p.cells[p.region[i]]) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
      for (const j of p.touch[i]) if (c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
    }
  }
}

type Elim = { technique: string; cells: number[] } | null;

function touching(p: Regions, c: Uint8Array): Elim {
  for (const cells of p.cells) {
    for (let d = 1; d <= cells.length; d++) {
      const spots = cells.filter((i) => c[i] & bit(d));
      if (spots.length < 1 || (spots.length === 1 && pop(c[spots[0]]) === 1)) continue;
      // Cells outside the region touching every spot.
      let common: number[] | null = null;
      for (const s of spots) {
        const t = p.touch[s].filter((j) => !cells.includes(j));
        common = common ? common.filter((j) => t.includes(j)) : t;
      }
      for (const j of common ?? []) if (c[j] & bit(d)) { c[j] &= ~bit(d); return { technique: 'touching', cells: [...spots, j] }; }
    }
  }
  return null;
}

function pairs(p: Regions, c: Uint8Array): Elim {
  for (const cells of p.cells) {
    for (let x = 0; x < cells.length; x++) {
      const m = c[cells[x]];
      if (pop(m) !== 2) continue;
      for (let y = x + 1; y < cells.length; y++) {
        if (c[cells[y]] !== m) continue;
        let changed = false;
        for (const k of cells) if (k !== cells[x] && k !== cells[y] && c[k] & m) { c[k] &= ~m; changed = true; }
        // The pair also rules its digits out of cells touching both.
        for (const k of p.touch[cells[x]]) if (p.touch[cells[y]].includes(k) && !cells.includes(k) && c[k] & m) { c[k] &= ~m; changed = true; }
        if (changed) return { technique: 'pairs', cells };
      }
    }
  }
  return null;
}

/** Naked singles and hidden singles as candidate restrictions (used inside reduce). */
function singles(p: Regions, c: Uint8Array): boolean {
  let changed = false;
  for (const cells of p.cells) for (let d = 1; d <= cells.length; d++) {
    const spots = cells.filter((i) => c[i] & bit(d));
    if (spots.length === 1 && c[spots[0]] !== bit(d)) { c[spots[0]] = bit(d); changed = true; }
  }
  settle(p, c);
  return changed;
}

const ELIMS: [number, (p: Regions, c: Uint8Array) => Elim][] = [[2, touching], [3, pairs]];

function contradiction(p: Regions, c: Uint8Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const cells of p.cells) {
    let u = 0;
    for (const k of cells) u |= c[k];
    if (pop(u) < cells.length) return true;
  }
  return false;
}

function reduce(p: Regions, c: Uint8Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 3000; guard++) {
    let hit: Elim = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; focus: number[] };
function placements(p: Regions, v: ArrayLike<number>, c: Uint8Array): Place[] {
  const out: Place[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < c.length; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-digit', focus: [...p.cells[p.region[i]], ...p.touch[i]] }); seen.add(i); }
  for (const cells of p.cells) for (let d = 1; d <= cells.length; d++) {
    if (cells.some((k) => v[k] === d)) continue;
    const spots = cells.filter((k) => !v[k] && c[k] & bit(d));
    if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', focus: cells }); seen.add(spots[0]); }
  }
  return out;
}

function whatIf(p: Regions, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (let i = 0; i < c.length; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= 5; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      for (let k = 0; k < 6; k++) { settle(p, t); singles(p, t); reduce(p, t, 3, new Set()); }
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Regions, v: ArrayLike<number>): Deduction[] {
  const vv = Array.from({ length: p.rows * p.cols }, (_, i) => p.givens[i] || v[i]);
  const c = baseCandidates(p, vv);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) { reduce(p, c, Math.min(tier, 3), used); }
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, vv, c).length && guard++ < 200 && whatIf(p, vv, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const pl = placements(p, vv, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({ technique: hardest && TIER[hardest] > 1 ? hardest : x.kind, set: [{ i: x.i, v: x.d }], focus: x.focus }));
    }
  }
  return [];
}

export function grade(p: Regions): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 500) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Regions, limit = 2): number {
  let found = 0;
  const rec = (c: Uint8Array) => {
    if (found >= limit) return;
    for (let k = 0; k < 8; k++) { settle(p, c); if (!singles(p, c)) break; }
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < c.length; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { if (satisfies(p, Array.from(c, low))) found++; return; }
    for (let d = 1; d <= 5; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice(); t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  const c0 = new Uint8Array(p.rows * p.cols);
  for (let i = 0; i < c0.length; i++) { const size = p.cells[p.region[i]].length; c0[i] = p.givens[i] ? bit(p.givens[i]) : ((1 << (size + 1)) - 2); }
  rec(c0);
  return found;
}

export function satisfies(p: Regions, v: ArrayLike<number>): boolean {
  for (const cells of p.cells) {
    const s = new Set(cells.map((i) => v[i]));
    if (s.size !== cells.length) return false;
    for (const i of cells) if (v[i] < 1 || v[i] > cells.length) return false;
  }
  for (let i = 0; i < v.length; i++) for (const j of p.touch[i]) if (v[i] === v[j]) return false;
  return true;
}
