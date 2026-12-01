/**
 * Stars: place stars so every row, every column and every outlined region has
 * exactly k of them (1 on small boards, 2 on big ones). Stars never touch,
 * not even at a corner.
 *
 * Cell values while solving: 0 unknown, 1 star, 2 marked empty.
 */
import type { Deduction, Technique } from '../kit';

export interface StarsData { size: number; k: number; region: number[] }
export interface Stars extends StarsData {
  /** Rows, then columns, then regions: each a list of cells. */
  units: number[][];
  /** Units each cell belongs to (row, column, region). */
  unitsOf: number[][];
  /** The 8 cells around each cell. */
  ring: number[][];
}

export const STAR = 1, DOT = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'around', name: 'Around a star', tier: 1, summary: 'Stars never touch, so the eight cells around a star are all empty.' },
  { id: 'full', name: 'Full line', tier: 1, summary: 'A row, column or region with all its stars has no room for more: the rest of it is empty.' },
  { id: 'last-spots', name: 'Last spots', tier: 1, summary: 'When a row, column or region has exactly as many open cells as stars still to place, they are all stars.' },
  { id: 'would-block', name: 'Would block', tier: 2, summary: 'A star here would rule out every remaining spot in some row, column or region (or leave too few). So no star here.' },
  { id: 'confined', name: 'Confined', tier: 3, summary: 'When some regions can only put their stars inside the same number of rows (or columns), those rows are spoken for: everything else in them is empty. It works the other way round too.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a star in a cell and follow the easier steps. If that breaks a rule somewhere, the cell is empty.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: StarsData): Stars {
  const N = d.size;
  const units: number[][] = [];
  for (let r = 0; r < N; r++) units.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) units.push(Array.from({ length: N }, (_, r) => r * N + c));
  for (let g = 0; g < N; g++) units.push([]);
  for (let i = 0; i < N * N; i++) units[2 * N + d.region[i]].push(i);
  const unitsOf: number[][] = Array.from({ length: N * N }, (_, i) => [Math.floor(i / N), N + (i % N), 2 * N + d.region[i]]);
  const ring: number[][] = [];
  for (let i = 0; i < N * N; i++) {
    const r = Math.floor(i / N), c = i % N;
    const out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      if (!dr && !dc) continue;
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < N && cc < N) out.push(rr * N + cc);
    }
    ring.push(out);
  }
  return { ...d, units, unitsOf, ring };
}

type Step = Deduction;
const count = (v: ArrayLike<number>, cells: number[], x: number) => cells.reduce((a, i) => a + (v[i] === x ? 1 : 0), 0);

export function contradiction(p: Stars, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) if (v[i] === STAR && p.ring[i].some((j) => v[j] === STAR)) return true;
  for (const u of p.units) {
    const s = count(v, u, STAR), o = count(v, u, 0);
    if (s > p.k || s + o < p.k) return true;
  }
  return false;
}

function tier1(p: Stars, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== STAR) continue;
    const open = p.ring[i].filter((j) => v[j] === 0);
    if (open.length) return { technique: 'around', set: open.map((j) => ({ i: j, v: DOT })), focus: [i, ...open] };
  }
  for (const u of p.units) {
    const open = u.filter((i) => v[i] === 0);
    if (!open.length) continue;
    const s = count(v, u, STAR);
    if (s === p.k) return { technique: 'full', set: open.map((i) => ({ i, v: DOT })), focus: u };
  }
  for (const u of p.units) {
    const open = u.filter((i) => v[i] === 0);
    if (!open.length) continue;
    const need = p.k - count(v, u, STAR);
    if (need === open.length) {
      // Only safe as a single step if those cells don't touch each other.
      const i = open[0];
      return { technique: 'last-spots', set: [{ i, v: STAR }], focus: u };
    }
  }
  return null;
}

/**
 * Most stars that fit in these open cells with none touching (a quick upper
 * bound: greedy over cells in reading order is exact for a single line).
 */
function fit(p: Stars, cells: number[]): number {
  const taken = new Set<number>();
  let n = 0;
  for (const i of [...cells].sort((a, b) => a - b)) {
    if (p.ring[i].some((j) => taken.has(j))) continue;
    taken.add(i);
    n++;
  }
  return n;
}

function tier2(p: Stars, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    const gone = new Set([i, ...p.ring[i]]);
    for (let ui = 0; ui < p.units.length; ui++) {
      const u = p.units[ui];
      const mine = p.unitsOf[i].includes(ui);
      const s = count(v, u, STAR) + (mine ? 1 : 0);
      const left = u.filter((j) => v[j] === 0 && !gone.has(j));
      const need = p.k - s;
      if (need > 0 && (left.length < need || (p.k > 1 && fit(p, left) < need))) {
        return { technique: 'would-block', set: [{ i, v: DOT }], focus: [i, ...u.filter((j) => v[j] === 0)] };
      }
    }
  }
  return null;
}

/** Subsets of `xs` of size m. */
function* choose<T>(xs: T[], m: number, from = 0, acc: T[] = []): Generator<T[]> {
  if (acc.length === m) { yield acc; return; }
  for (let i = from; i < xs.length; i++) yield* choose(xs, m, i + 1, [...acc, xs[i]]);
}

function tier3(p: Stars, v: ArrayLike<number>): Step | null {
  const N = p.size;
  const lineOf = [(i: number) => Math.floor(i / N), (i: number) => i % N];
  const regions = Array.from({ length: N }, (_, g) => p.units[2 * N + g]);
  for (let m = 1; m <= Math.min(4, N - 1); m++) {
    for (const axis of [0, 1]) {
      const line = lineOf[axis];
      const lineUnit = (l: number) => p.units[axis * N + l];
      // m regions whose open cells all sit in m lines: those lines belong to them.
      const live = regions.filter((u) => u.some((i) => v[i] === 0));
      for (const set of choose(live, m)) {
        const lines = new Set<number>();
        for (const u of set) for (const i of u) if (v[i] === 0 || v[i] === STAR) lines.add(line(i));
        if (lines.size !== m) continue;
        const inSet = new Set(set.flat());
        const out: number[] = [];
        for (const l of lines) for (const i of lineUnit(l)) if (v[i] === 0 && !inSet.has(i)) out.push(i);
        if (out.length) return { technique: 'confined', set: out.map((i) => ({ i, v: DOT })), focus: [...inSet].filter((i) => v[i] !== DOT) };
      }
      // m lines whose open cells all sit in m regions: those regions belong to them.
      const liveLines = Array.from({ length: N }, (_, l) => l).filter((l) => lineUnit(l).some((i) => v[i] === 0));
      for (const ls of choose(liveLines, m)) {
        const regs = new Set<number>();
        for (const l of ls) for (const i of lineUnit(l)) if (v[i] === 0 || v[i] === STAR) regs.add(p.region[i]);
        if (regs.size !== m) continue;
        const inLines = new Set(ls.flatMap((l) => lineUnit(l)));
        const out: number[] = [];
        for (const g of regs) for (const i of regions[g]) if (v[i] === 0 && !inLines.has(i)) out.push(i);
        if (out.length) return { technique: 'confined', set: out.map((i) => ({ i, v: DOT })), focus: [...inLines].filter((i) => v[i] !== DOT) };
      }
    }
  }
  return null;
}

const STEPS: [number, (p: Stars, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3]];

function propagate(p: Stars, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 1000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Stars, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    const t = Uint8Array.from(v);
    t[i] = STAR;
    if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: DOT }], focus: [i] };
  }
  return null;
}

export function deductions(p: Stars, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Stars, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === STAR ? STAR : DOT));
  return !contradiction(p, u);
}

export function grade(p: Stars): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const s of ds[0].set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Stars, limit = 2): Uint8Array[] {
  const found: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (found.length >= limit) return;
    if (!propagate(p, v, 1)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) found.push(v); return; }
    for (const g of [STAR, DOT]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (found.length >= limit) return; }
  };
  rec(new Uint8Array(p.size * p.size));
  return found;
}

export const countSolutions = (p: Stars, limit = 2) => solutions(p, limit).length;
