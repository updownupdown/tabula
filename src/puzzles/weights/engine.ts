/**
 * Weights: shade some cells of a square grid. Each cell is worth its column
 * number (1 to N, left to right) to its row, and its row number (1 to N, top
 * to bottom) to its column. The number at the end of each row and column is
 * the total of its shaded cells.
 *
 * Cell values while solving: 0 unknown, 1 shaded, 2 empty.
 */
import type { Deduction, Technique } from '../kit';

export interface WeightsData { size: number; rows: number[]; cols: number[] }
export type Weights = WeightsData;

export const SHADED = 1, EMPTY = 2;
export const load = (d: WeightsData): Weights => d;

export const TECHNIQUES: Technique[] = [
  { id: 'line-done', name: 'Total reached', tier: 1, summary: 'The shaded cells already add up to the total, so the rest of the line stays empty.' },
  { id: 'line-all', name: 'Needs them all', tier: 1, summary: 'Every open cell together only just reaches the total, so all of them are shaded.' },
  { id: 'too-heavy', name: 'Too heavy', tier: 1, summary: 'A cell worth more than what the line still needs can’t be shaded.' },
  { id: 'only-sums', name: 'Only some sums fit', tier: 2, summary: 'List the ways the open cells can make up what the line still needs: a cell that is in every way is shaded, and one in none stays empty.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Lines as cells with their weights: rows first, then columns. */
export function lines(p: Weights): { cells: number[]; w: number[]; total: number }[] {
  const N = p.size, idx = Array.from({ length: N }, (_, k) => k);
  return [
    ...idx.map((r) => ({ cells: idx.map((c) => r * N + c), w: idx.map((c) => c + 1), total: p.rows[r] })),
    ...idx.map((c) => ({ cells: idx.map((r) => r * N + c), w: idx.map((r) => r + 1), total: p.cols[c] })),
  ];
}

export function lineSum(cells: number[], w: number[], v: ArrayLike<number>) {
  let have = 0, open = 0;
  cells.forEach((i, k) => { if (v[i] === SHADED) have += w[k]; else if (!v[i]) open += w[k]; });
  return { have, open };
}

export function contradiction(p: Weights, v: ArrayLike<number>): boolean {
  for (const ln of lines(p)) {
    const { have, open } = lineSum(ln.cells, ln.w, v);
    if (have > ln.total || have + open < ln.total) return true;
  }
  return false;
}

function tier1(p: Weights, v: ArrayLike<number>): Deduction | null {
  for (const ln of lines(p)) {
    const { have, open } = lineSum(ln.cells, ln.w, v);
    const openCells = ln.cells.map((i, k) => [i, ln.w[k]]).filter(([i]) => !v[i]);
    if (!openCells.length) continue;
    const need = ln.total - have;
    if (need === 0) return { technique: 'line-done', set: openCells.map(([i]) => ({ i, v: EMPTY })), focus: ln.cells };
    if (need === open) return { technique: 'line-all', set: openCells.map(([i]) => ({ i, v: SHADED })), focus: ln.cells };
    const heavy = openCells.filter(([, w]) => w > need);
    if (heavy.length) return { technique: 'too-heavy', set: heavy.map(([i]) => ({ i, v: EMPTY })), focus: ln.cells };
  }
  return null;
}

function tier2(p: Weights, v: ArrayLike<number>): Deduction | null {
  for (const ln of lines(p)) {
    const { have } = lineSum(ln.cells, ln.w, v);
    const open = ln.cells.map((i, k) => [i, ln.w[k]]).filter(([i]) => !v[i]);
    if (!open.length) continue;
    const need = ln.total - have;
    let all = (1 << open.length) - 1, any = 0;
    for (let m = 0; m < 1 << open.length; m++) {
      let s = 0;
      open.forEach(([, w], k) => { if (m & (1 << k)) s += w; });
      if (s === need) { all &= m; any |= m; }
    }
    const set = open.flatMap(([i], k) => ((all >> k) & 1 ? [{ i, v: SHADED }] : !((any >> k) & 1) ? [{ i, v: EMPTY }] : []));
    if (set.length) return { technique: 'only-sums', set, focus: ln.cells };
  }
  return null;
}

const STEPS: [number, (p: Weights, v: ArrayLike<number>) => Deduction | null][] = [[1, tier1], [2, tier2]];

function propagate(p: Weights, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 2000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Deduction | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Weights, v: ArrayLike<number>): Deduction | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const g of [SHADED, EMPTY]) {
      const t = Uint8Array.from(v);
      t[i] = g;
      if (!propagate(p, t, 2)) return { technique: 'what-if', set: [{ i, v: g === SHADED ? EMPTY : SHADED }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Weights, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Weights, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : EMPTY));
  return !contradiction(p, u);
}

export function grade(p: Weights): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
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

export function solutions(p: Weights, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!propagate(p, v, 2)) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const g of [SHADED, EMPTY]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (out.length >= limit) return; }
  };
  rec(new Uint8Array(p.size * p.size));
  return out;
}

export const countSolutions = (p: Weights, limit = 2) => solutions(p, limit).length;
