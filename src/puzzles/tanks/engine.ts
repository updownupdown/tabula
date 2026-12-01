/**
 * Tanks: the grid is split into tanks. Fill some cells with water so that the
 * numbers outside the grid count the water cells in each row and column.
 * Water settles: inside a tank, every row is either full of water or dry, and
 * a wet row has only wet rows below it in that tank.
 *
 * Cell values while solving: 0 unknown, 1 water, 2 dry.
 * The solver keeps, for each tank, the water levels that still fit. Level L
 * means every cell of the tank in row L or lower (further down) is wet.
 */
import type { Deduction, Technique } from '../kit';

export interface TanksData { rows: number; cols: number; region: number[]; rowClues: number[]; colClues: number[] }
export interface Tanks extends TanksData { cells: number[][]; top: number[]; bottom: number[] }

export const WATER = 1, DRY = 2;

export function load(d: TanksData): Tanks {
  const cells: number[][] = [];
  d.region.forEach((g, i) => { (cells[g] ??= []).push(i); });
  const top = cells.map((cs) => Math.min(...cs.map((i) => Math.floor(i / d.cols))));
  const bottom = cells.map((cs) => Math.max(...cs.map((i) => Math.floor(i / d.cols))));
  return { ...d, cells, top, bottom };
}

export const TECHNIQUES: Technique[] = [
  { id: 'water-settles', name: 'Water settles', tier: 1, summary: 'Water fills a tank from the bottom up in level rows: below a wet cell is wet, and level with or above a dry cell is dry.' },
  { id: 'line-full', name: 'Line is full', tier: 1, summary: 'The row or column already has its count of water, so the rest of it is dry.' },
  { id: 'line-needs-all', name: 'Line needs them all', tier: 1, summary: 'The row or column has exactly as many open cells as it still needs wet, so all of them are wet.' },
  { id: 'line-sums', name: 'Adding up a line', tier: 2, summary: 'Only some water levels in the tanks crossing this line can add up to its count, which settles these cells.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

const rowOf = (p: Tanks, i: number) => Math.floor(i / p.cols);

/** Levels (top..bottom+1) still possible for each tank given the grid. */
export function levels(p: Tanks, v: ArrayLike<number>): number[][] {
  return p.cells.map((cs, g) => {
    const out: number[] = [];
    for (let L = p.top[g]; L <= p.bottom[g] + 1; L++) {
      if (cs.every((i) => (v[i] === WATER ? rowOf(p, i) >= L : v[i] === DRY ? rowOf(p, i) < L : true))) out.push(L);
    }
    return out;
  });
}

/** Lines as cell lists: rows first, then columns, with their clues. */
function lines(p: Tanks): { cells: number[]; clue: number; name: string }[] {
  const out: { cells: number[]; clue: number; name: string }[] = [];
  for (let r = 0; r < p.rows; r++) out.push({ cells: Array.from({ length: p.cols }, (_, c) => r * p.cols + c), clue: p.rowClues[r], name: 'row' });
  for (let c = 0; c < p.cols; c++) out.push({ cells: Array.from({ length: p.rows }, (_, r) => r * p.cols + c), clue: p.colClues[c], name: 'col' });
  return out;
}

export function contradiction(p: Tanks, v: ArrayLike<number>): boolean {
  if (levels(p, v).some((ls) => !ls.length)) return true;
  for (const ln of lines(p)) {
    if (ln.clue < 0) continue;
    const w = ln.cells.filter((i) => v[i] === WATER).length, open = ln.cells.filter((i) => v[i] === 0).length;
    if (w > ln.clue || w + open < ln.clue) return true;
  }
  return false;
}

/** Cells every remaining level agrees on. */
function settle(p: Tanks, v: ArrayLike<number>, lv: number[][], tanks: number[]): { i: number; v: number }[] {
  const set: { i: number; v: number }[] = [];
  for (const g of tanks) {
    const ls = lv[g];
    if (!ls.length) continue;
    for (const i of p.cells[g]) {
      if (v[i] !== 0) continue;
      const r = rowOf(p, i);
      if (ls.every((L) => r >= L)) set.push({ i, v: WATER });
      else if (ls.every((L) => r < L)) set.push({ i, v: DRY });
    }
  }
  return set;
}

function tier1(p: Tanks, v: ArrayLike<number>): Step | null {
  const lv = levels(p, v);
  for (let g = 0; g < p.cells.length; g++) {
    const set = settle(p, v, lv, [g]);
    if (set.length) return { technique: 'water-settles', set, focus: p.cells[g] };
  }
  for (const ln of lines(p)) {
    if (ln.clue < 0) continue;
    const w = ln.cells.filter((i) => v[i] === WATER).length, open = ln.cells.filter((i) => v[i] === 0);
    if (!open.length) continue;
    if (w === ln.clue) return { technique: 'line-full', set: open.map((i) => ({ i, v: DRY })), focus: ln.cells };
    if (w + open.length === ln.clue) return { technique: 'line-needs-all', set: open.map((i) => ({ i, v: WATER })), focus: ln.cells };
  }
  return null;
}

function tier2(p: Tanks, v: ArrayLike<number>): Step | null {
  const lv = levels(p, v);
  for (const ln of lines(p)) {
    if (ln.clue < 0) continue;
    const inLine = new Set(ln.cells);
    const tanks = [...new Set(ln.cells.map((i) => p.region[i]))];
    // What each level of each tank puts into this line.
    const contrib = tanks.map((g) => lv[g].map((L) => p.cells[g].filter((i) => inLine.has(i) && rowOf(p, i) >= L).length));
    // reach[k] = sums the tanks after k can still make.
    const reach: Set<number>[] = new Array(tanks.length + 1);
    reach[tanks.length] = new Set([0]);
    for (let k = tanks.length - 1; k >= 0; k--) {
      const s = new Set<number>();
      for (const a of new Set(contrib[k])) for (const b of reach[k + 1]) s.add(a + b);
      reach[k] = s;
    }
    // Walk forward, keeping only levels some completion can match.
    let before = new Set([0]);
    const keep: number[][] = tanks.map(() => []);
    for (let k = 0; k < tanks.length; k++) {
      const next = new Set<number>();
      lv[tanks[k]].forEach((L, j) => {
        const c = contrib[k][j];
        let ok = false;
        for (const b of before) if (reach[k + 1].has(ln.clue - b - c)) { ok = true; next.add(b + c); }
        if (ok) keep[k].push(L);
      });
      // Only sums that can still finish carry forward.
      before = new Set([...next].filter((x) => [...reach[k + 1]].some((y) => x + y === ln.clue)));
    }
    const lv2 = lv.slice();
    tanks.forEach((g, k) => { lv2[g] = keep[k]; });
    const set = settle(p, v, lv2, tanks);
    if (set.length) return { technique: 'line-sums', set, focus: ln.cells };
  }
  return null;
}

const STEPS: [number, (p: Tanks, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2]];

function propagate(p: Tanks, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 3000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Tanks, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [WATER, DRY]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 2)) return { technique: 'what-if', set: [{ i, v: guess === WATER ? DRY : WATER }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Tanks, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Tanks, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === WATER ? WATER : DRY));
  if (levels(p, u).some((ls) => !ls.length)) return false;
  return lines(p).every((ln) => ln.clue < 0 || ln.cells.filter((i) => u[i] === WATER).length === ln.clue);
}

export function grade(p: Tanks): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Tanks, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!propagate(p, v, 1)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const g of [WATER, DRY]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (out.length >= limit) return; }
  };
  rec(new Uint8Array(p.rows * p.cols));
  return out;
}

export const countSolutions = (p: Tanks, limit = 2) => solutions(p, limit).length;
