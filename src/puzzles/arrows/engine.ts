/**
 * Arrows: an N×N grid of numbers is ringed by 4N edge cells (no corners).
 * Each edge cell holds one arrow pointing into the grid: straight across or
 * along one of the two diagonals. Every number counts how many arrows point
 * at its cell, from any distance.
 *
 * Arrow values: 0 unknown, 1 left diagonal, 2 straight, 3 right diagonal
 * (as seen from the edge cell, looking in). The solver keeps a mask of the
 * directions still possible for each arrow.
 */
import type { Deduction, Technique } from '../kit';

export interface ArrowsData { size: number; n: number[] }
export interface Arrows extends ArrowsData {
  /** For each arrow and each direction (1..3), the grid cells its ray crosses. */
  rays: number[][][];
  /** For each grid cell, the [arrow, direction] pairs that would hit it. */
  hits: [number, number][][];
}

const bit = (d: number) => 1 << d;
const ALL = bit(1) | bit(2) | bit(3);
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

/**
 * Edge cells, clockwise from the top-left: top (left to right), right (top to
 * bottom), bottom (right to left), left (bottom to top). Each has its own
 * position just outside the grid and its inward direction.
 */
export function edges(N: number) {
  const out: { r: number; c: number; dr: number; dc: number }[] = [];
  for (let c = 0; c < N; c++) out.push({ r: -1, c, dr: 1, dc: 0 });
  for (let r = 0; r < N; r++) out.push({ r, c: N, dr: 0, dc: -1 });
  for (let c = N - 1; c >= 0; c--) out.push({ r: N, c, dr: -1, dc: 0 });
  for (let r = N - 1; r >= 0; r--) out.push({ r, c: -1, dr: 0, dc: 1 });
  return out;
}

/** Row and column steps for each direction, computed plainly. */
export function delta(e: { dr: number; dc: number }, d: number): [number, number] {
  if (d === 2) return [e.dr, e.dc];
  // Perpendicular to the inward direction; which side is "left" for a viewer at the edge looking in.
  const left: [number, number] = [-e.dc, e.dr];
  const s = d === 1 ? 1 : -1;
  return [e.dr + s * left[0], e.dc + s * left[1]];
}

export function load(d: ArrowsData): Arrows {
  const N = d.size;
  const es = edges(N);
  const hits: [number, number][][] = Array.from({ length: N * N }, () => []);
  const rays = es.map((e, a) => [[], ...[1, 2, 3].map((dir) => {
    const [sr, sc] = delta(e, dir), cells: number[] = [];
    for (let r = e.r + sr, c = e.c + sc; r >= 0 && c >= 0 && r < N && c < N; r += sr, c += sc) { cells.push(r * N + c); hits[r * N + c].push([a, dir]); }
    return cells;
  })]);
  return { ...d, rays, hits };
}

export const TECHNIQUES: Technique[] = [
  { id: 'must-miss', name: 'Already enough', tier: 1, summary: 'A number already has as many arrows as it counts, so no other arrow can point at it.' },
  { id: 'must-hit', name: 'Every one counts', tier: 1, summary: 'Only as many arrows as the number could still point at it, so all of them must.' },
  { id: 'nowhere', name: 'Into the grid', tier: 1, summary: 'An arrow has to cross at least one cell. Directions that leave the grid at once, or only cross 0s, are out.' },
  { id: 'clash', name: 'Would clash', tier: 2, summary: 'Pointing an arrow one way would give a number too many arrows, or leave a number too few that could still reach it. So it points elsewhere.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Pointing an arrow one way fills up a number, which pushes another arrow away, and then a number can no longer be met: a chain of at most two simple steps.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine an arrow pointing one way and follow the easier steps. If a number breaks, it points elsewhere.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Arrows certainly hitting a cell, and arrows that might. */
function tally(p: Arrows, c: Uint8Array, i: number) {
  let sure = 0, maybe = 0;
  const seen = new Map<number, number>();
  for (const [a, d] of p.hits[i]) seen.set(a, (seen.get(a) ?? 0) | bit(d));
  for (const [a, m] of seen) {
    if (!(c[a] & m)) continue;
    if (!(c[a] & ~m)) sure++; else maybe++;
  }
  return { sure, maybe, seen };
}

export function contradiction(p: Arrows, c: Uint8Array): boolean {
  if (c.some((m) => !m)) return true;
  for (let i = 0; i < p.n.length; i++) {
    const { sure, maybe } = tally(p, c, i);
    if (sure > p.n[i] || sure + maybe < p.n[i]) return true;
  }
  return false;
}

type Elim = { technique: string; cells: number[]; arrows: number[] };

function nowhere(p: Arrows, c: Uint8Array): Elim | null {
  for (let a = 0; a < c.length; a++) for (let d = 1; d <= 3; d++) {
    if (!(c[a] & bit(d))) continue;
    const ray = p.rays[a][d];
    if (!ray.length || ray.some((i) => p.n[i] === 0)) { c[a] &= ~bit(d); return { technique: 'nowhere', cells: ray, arrows: [a] }; }
  }
  return null;
}

function counts(p: Arrows, c: Uint8Array): Elim | null {
  for (let i = 0; i < p.n.length; i++) {
    const { sure, maybe, seen } = tally(p, c, i);
    if (!maybe) continue;
    if (sure === p.n[i]) {
      const hit: number[] = [];
      for (const [a, m] of seen) if (c[a] & m && c[a] & ~m) { c[a] &= ~m; hit.push(a); }
      return { technique: 'must-miss', cells: [i], arrows: hit };
    }
    if (sure + maybe === p.n[i]) {
      const hit: number[] = [];
      for (const [a, m] of seen) if (c[a] & m && c[a] & ~m) { c[a] &= m; hit.push(a); }
      return { technique: 'must-hit', cells: [i], arrows: hit };
    }
  }
  return null;
}

/** Rule out a direction that leads to a clash within `depth` simple steps. */
function lookahead(p: Arrows, c: Uint8Array, depth: number, technique: string): Elim | null {
  for (let a = 0; a < c.length; a++) {
    if (pop(c[a]) < 2) continue;
    for (let d = 1; d <= 3; d++) {
      if (!(c[a] & bit(d))) continue;
      const t = c.slice();
      t[a] = bit(d);
      let bad = contradiction(p, t);
      for (let k = 0; k < depth && !bad; k++) {
        const hit = nowhere(p, t) ?? counts(p, t);
        if (!hit) break;
        bad = contradiction(p, t);
      }
      if (bad) { c[a] &= ~bit(d); return { technique, cells: p.rays[a][d], arrows: [a] }; }
    }
  }
  return null;
}
const clash = (p: Arrows, c: Uint8Array) => lookahead(p, c, 0, 'clash');
const shortChain = (p: Arrows, c: Uint8Array) => lookahead(p, c, 2, 'short-chain');

const ELIMS: [number, (p: Arrows, c: Uint8Array) => Elim | null][] = [[1, nowhere], [1, counts], [2, clash], [4, shortChain]];

function reduce(p: Arrows, c: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 3000; guard++) {
    if (contradiction(p, c)) return false;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) if (t <= maxTier && (hit = f(p, c))) { used.add(hit.technique); break; }
    if (!hit) return true;
  }
  return true;
}

const masks = (p: Arrows, v: ArrayLike<number>) => Uint8Array.from({ length: 4 * p.size }, (_, a) => (v[a] ? bit(v[a]) : ALL));

function whatIf(p: Arrows, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (let a = 0; a < c.length; a++) {
    if (v[a] || pop(c[a]) < 2) continue;
    for (let d = 1; d <= 3; d++) {
      if (!(c[a] & bit(d))) continue;
      const t = c.slice();
      t[a] = bit(d);
      if (!reduce(p, t, 1, new Set())) { c[a] &= ~bit(d); return true; }
    }
  }
  return false;
}

export function deductions(p: Arrows, v: ArrayLike<number>): Deduction[] {
  const c = masks(p, v);
  if (contradiction(p, c)) return [];
  const used = new Set<string>();
  for (const maxTier of [1, 2, 4, 5]) {
    reduce(p, c, Math.min(maxTier, 4), used);
    if (maxTier === 5) {
      let guard = 0;
      while (!Array.from(c).some((m, a) => !v[a] && pop(m) === 1) && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'nowhere';
    const out: Deduction[] = [];
    for (let a = 0; a < c.length; a++) {
      if (v[a] || pop(c[a]) !== 1) continue;
      const d = low(c[a]);
      // Focus: the arrow (its index) and the cells it will cross, shifted past the arrows.
      out.push({ technique: tech, set: [{ i: a, v: d }], focus: [a, ...p.rays[a][d].map((k) => c.length + k)] });
    }
    if (out.length) return out;
  }
  return [];
}

export function grade(p: Arrows): { tier: number; steps: number } {
  const v = new Uint8Array(4 * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 400; guard++) {
    if (v.every((x) => x)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Arrows, limit = 2): number {
  let found = 0;
  const rec = (c: Uint8Array) => {
    if (found >= limit) return;
    if (!reduce(p, c, 1, new Set())) return;
    let best = -1, bc = 9;
    for (let a = 0; a < c.length; a++) { const n = pop(c[a]); if (n > 1 && n < bc) { bc = n; best = a; } }
    if (best < 0) { if (isSolved(p, Array.from(c, low))) found++; return; }
    for (let d = 1; d <= 3; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(masks(p, []));
  return found;
}

/** How many arrows point at each cell. */
export function hitCounts(p: Arrows, v: ArrayLike<number>) {
  const out = new Array(p.size * p.size).fill(0);
  for (let a = 0; a < 4 * p.size; a++) if (v[a]) for (const i of p.rays[a][v[a]]) out[i]++;
  return out;
}

export function isSolved(p: Arrows, v: ArrayLike<number>): boolean {
  for (let a = 0; a < 4 * p.size; a++) if (!v[a]) return false;
  return hitCounts(p, v).every((x, i) => x === p.n[i]);
}
