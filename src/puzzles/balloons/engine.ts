/**
 * Balloons: the grid is split into regions, with some black cells outside
 * them. Put one balloon and one weight in every region. A balloon floats: it
 * sits in the top row, or right under a black cell or another balloon. A
 * weight sinks: it sits in the bottom row, or right on a black cell or
 * another weight.
 *
 * Solution values: 0 empty, 1 balloon, 2 weight. Player values add 3 for a
 * cell marked empty.
 */
import type { Deduction, Technique } from '../kit';

export const BALLOON = 1, WEIGHT = 2, DOT = 3;

export interface BalloonsData {
  rows: number;
  cols: number;
  /** 1 for a black cell. */
  black: number[];
  /** Region number of each cell, -1 for black. */
  region: number[];
  /** Balloons (1) and weights (2) shown from the start; 0 elsewhere. */
  givens: number[];
}
export interface Balloons extends BalloonsData {
  regions: number[][];
  whites: number[];
  /** Cell above / below, or -1 at the edge; -2 when that cell is black. */
  up: number[];
  down: number[];
}

export function load(d: BalloonsData): Balloons {
  const R = d.rows, C = d.cols, N = R * C;
  const n = Math.max(-1, ...d.region) + 1;
  const regions: number[][] = Array.from({ length: n }, () => []);
  d.region.forEach((g, i) => { if (g >= 0) regions[g].push(i); });
  const whites = d.black.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
  const up = Array.from({ length: N }, (_, i) => (i < C ? -1 : d.black[i - C] ? -2 : i - C));
  const down = Array.from({ length: N }, (_, i) => (i >= N - C ? -1 : d.black[i + C] ? -2 : i + C));
  return { ...d, regions, whites, up, down };
}

export const TECHNIQUES: Technique[] = [
  { id: 'one-each', name: 'One of each', tier: 1, summary: 'A region already has its balloon (or weight), so nothing else there can be one. Or only one cell is left for it.' },
  { id: 'float', name: 'Float and sink', tier: 1, summary: 'A balloon needs a balloon, a black cell or the top edge above it; a weight needs a weight, a black cell or the bottom edge below it.' },
  { id: 'two-left', name: 'Two cells left', tier: 2, summary: 'Only two cells in a region can still hold anything, so one is the balloon and the other the weight.' },
  { id: 'stack', name: 'Stacks', tier: 2, summary: 'A balloon here would need a whole stack of balloons above it, and two of them would land in the same region.' },
  { id: 'region-try', name: 'Try a region', tier: 3, summary: 'Try every way to place a region’s balloon and weight, with the stacks they need. A cell that is empty in all of them is empty.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try something in a cell and follow the easier steps. If a region ends up without a place for its balloon or weight, it is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const E = 1, B = 2, W = 4, ALL = 7;
const pop = (m: number) => (m & 1) + ((m >> 1) & 1) + ((m >> 2) & 1);
type Elim = { technique: string; cells: number[] };

/** The cells a balloon at i needs above it (or a weight below it), stopping at black or the edge. */
function chain(p: Balloons, i: number, dir: 'up' | 'down'): number[] {
  const out: number[] = [];
  for (let j = p[dir][i]; j >= 0; j = p[dir][j]) out.push(j);
  return out;
}

function oneEach(p: Balloons, c: Uint8Array): Elim | null {
  for (const g of p.regions) for (const bit of [B, W]) {
    const fixed = g.filter((i) => c[i] === bit), can = g.filter((i) => c[i] & bit);
    if (fixed.length === 1) {
      const hit = can.filter((i) => c[i] !== bit);
      if (hit.length) { for (const i of hit) c[i] &= ~bit; return { technique: 'one-each', cells: g }; }
    }
    if (can.length === 1 && c[can[0]] !== bit) { c[can[0]] = bit; return { technique: 'one-each', cells: g }; }
  }
  for (const g of p.regions) {
    if (g.some((i) => c[i] === B) && g.some((i) => c[i] === W)) {
      const hit = g.filter((i) => c[i] !== B && c[i] !== W && c[i] !== E);
      if (hit.length) { for (const i of hit) c[i] = E; return { technique: 'one-each', cells: g }; }
    }
  }
  return null;
}

function float(p: Balloons, c: Uint8Array): Elim | null {
  for (const i of p.whites) {
    const u = p.up[i], d = p.down[i];
    if ((c[i] & B) && u >= 0 && !(c[u] & B)) { c[i] &= ~B; return { technique: 'float', cells: [i, u] }; }
    if ((c[i] & W) && d >= 0 && !(c[d] & W)) { c[i] &= ~W; return { technique: 'float', cells: [i, d] }; }
    if (c[i] === B && u >= 0 && c[u] !== B) { c[u] = B; return { technique: 'float', cells: [i, u] }; }
    if (c[i] === W && d >= 0 && c[d] !== W) { c[d] = W; return { technique: 'float', cells: [i, d] }; }
  }
  return null;
}

function twoLeft(p: Balloons, c: Uint8Array): Elim | null {
  for (const g of p.regions) {
    const live = g.filter((i) => c[i] & (B | W));
    if (live.length === 2 && live.some((i) => c[i] & E)) { for (const i of live) c[i] &= ~E; return { technique: 'two-left', cells: g }; }
  }
  return null;
}

/** A stack is impossible if two of its cells share a region (or one region already has its piece elsewhere). */
function stackOk(p: Balloons, c: Uint8Array, cells: number[], bit: number): boolean {
  const seen = new Set<number>();
  for (const j of cells) {
    if (!(c[j] & bit)) return false;
    const g = p.region[j];
    if (seen.has(g)) return false;
    seen.add(g);
    if (p.regions[g].some((k) => k !== j && c[k] === bit)) return false;
  }
  return true;
}

function stack(p: Balloons, c: Uint8Array): Elim | null {
  for (const i of p.whites) {
    if ((c[i] & B) && c[i] !== B) { const s = [i, ...chain(p, i, 'up')]; if (!stackOk(p, c, s, B)) { c[i] &= ~B; return { technique: 'stack', cells: s }; } }
    if ((c[i] & W) && c[i] !== W) { const s = [i, ...chain(p, i, 'down')]; if (!stackOk(p, c, s, W)) { c[i] &= ~W; return { technique: 'stack', cells: s }; } }
  }
  return null;
}

function regionTry(p: Balloons, c: Uint8Array): Elim | null {
  for (const g of p.regions) {
    if (g.every((i) => pop(c[i]) === 1)) continue;
    const allowed = new Map<number, number>(g.map((i) => [i, 0]));
    for (const b of g) {
      if (!(c[b] & B)) continue;
      const sb = [b, ...chain(p, b, 'up')];
      if (!stackOk(p, c, sb, B)) continue;
      for (const w of g) {
        if (w === b || !(c[w] & W)) continue;
        const sw = [w, ...chain(p, w, 'down')];
        if (!stackOk(p, c, sw, W)) continue;
        if (sb.some((j) => sw.includes(j))) continue;
        // Everything else in the region is empty.
        if (g.some((k) => k !== b && k !== w && !(c[k] & E))) continue;
        if (sb.some((j) => j !== b && p.region[j] === p.region[b]) || sw.some((j) => j !== w && p.region[j] === p.region[w])) continue;
        for (const k of g) allowed.set(k, allowed.get(k)! | (k === b ? B : k === w ? W : E));
      }
    }
    const hit = g.filter((k) => (c[k] & allowed.get(k)!) !== c[k]);
    if (hit.length) { for (const k of hit) c[k] &= allowed.get(k)!; return { technique: 'region-try', cells: g }; }
  }
  return null;
}

const ELIMS: [number, (p: Balloons, c: Uint8Array) => Elim | null][] = [
  [1, oneEach], [1, float], [2, twoLeft], [2, stack], [3, regionTry],
];

export function contradiction(p: Balloons, c: Uint8Array): boolean {
  for (const i of p.whites) if (!c[i]) return true;
  for (const g of p.regions) for (const bit of [B, W]) {
    if (!g.some((i) => c[i] & bit)) return true;
    if (g.filter((i) => c[i] === bit).length > 1) return true;
  }
  for (const i of p.whites) {
    if (c[i] === B && p.up[i] >= 0 && !(c[p.up[i]] & B)) return true;
    if (c[i] === W && p.down[i] >= 0 && !(c[p.down[i]] & W)) return true;
  }
  return false;
}

function reduce(p: Balloons, c: Uint8Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, c)) return;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

const toBit = (v: number) => (v === DOT ? E : v === BALLOON ? B : v === WEIGHT ? W : ALL);
const fromBit = (m: number) => (m === E ? DOT : m === B ? BALLOON : WEIGHT);
export function baseCandidates(p: Balloons, v: ArrayLike<number>): Uint8Array {
  return Uint8Array.from({ length: p.rows * p.cols }, (_, i) => (p.black[i] ? 0 : toBit(p.givens[i] || v[i])));
}

function whatIf(p: Balloons, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (const i of p.whites) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (const bit of [B, W, E]) {
      if (!(c[i] & bit)) continue;
      const t = c.slice();
      t[i] = bit;
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~bit; return true; }
    }
  }
  return false;
}

export function deductions(p: Balloons, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  const c = baseCandidates(p, v), used = new Set<string>();
  const singles = () => p.whites.filter((i) => !v[i] && !p.givens[i] && pop(c[i]) === 1);
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 3), used);
    if (tier === 4) {
      let guard = 0;
      while (!singles().length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const s = singles();
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'one-each';
      return s.map((i) => ({ technique: hardest, set: [{ i, v: fromBit(c[i]) }], focus: p.regions[p.region[i]] }));
    }
  }
  return [];
}

export function grade(p: Balloons, maxTier = 4): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (p.whites.some((i) => !v[i])) {
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
  }
  return { tier, steps };
}

export function satisfies(p: Balloons, sol: ArrayLike<number>): boolean {
  for (const g of p.regions) {
    if (g.filter((i) => sol[i] === BALLOON).length !== 1 || g.filter((i) => sol[i] === WEIGHT).length !== 1) return false;
  }
  for (const i of p.whites) {
    if (sol[i] === BALLOON && p.up[i] >= 0 && sol[p.up[i]] !== BALLOON) return false;
    if (sol[i] === WEIGHT && p.down[i] >= 0 && sol[p.down[i]] !== WEIGHT) return false;
  }
  return true;
}

/** Solutions (0 empty, 1 balloon, 2 weight) up to limit; pick orders the bits tried. */
export function solve(p: Balloons, limit = 2, pick?: (bits: number[]) => number[], budget = 50000, skip?: ArrayLike<number>): { count: number; first?: number[] } {
  let found = 0, nodes = 0, first: number[] | undefined;
  const rec = (c: Uint8Array) => {
    if (found >= limit || nodes++ > budget) return;
    reduce(p, c, 2, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 9;
    for (const i of p.whites) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      const sol = Array.from(c, (m, i) => (p.black[i] ? 0 : m === B ? BALLOON : m === W ? WEIGHT : 0));
      if (satisfies(p, sol) && !(skip && sol.every((x, k) => x === skip[k]))) { found++; first ??= sol; }
      return;
    }
    const bits = [B, W, E].filter((b) => c[best] & b);
    for (const b of pick ? pick(bits) : bits) { const t = c.slice(); t[best] = b; rec(t); if (found >= limit) return; }
  };
  rec(baseCandidates(p, []));
  return { count: nodes > budget && found < limit ? -1 : found, first };
}
