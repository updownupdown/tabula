/**
 * Islands: shade the sea. Each number sits on an island of exactly that many
 * cells, one number per island; islands never touch side by side. All the
 * sea is connected, and the sea never forms a 2×2 pool.
 *
 * Cell values while solving: 0 unknown, 1 sea, 2 land.
 */
import type { Deduction, Technique } from '../kit';

export interface IslandsData { rows: number; cols: number; clues: number[] }
export interface Islands extends IslandsData { nb: number[][]; seaTotal: number }

export const SEA = 1, LAND = 2;

export const TECHNIQUES: Technique[] = [
  { id: 'complete', name: 'Finished island', tier: 1, summary: 'An island with all its cells is closed: every cell around it is sea.' },
  { id: 'two-islands', name: 'Between two islands', tier: 1, summary: 'A cell touching two different numbered islands would join them, so it must be sea.' },
  { id: 'only-way', name: 'Only way out', tier: 2, summary: 'An island (or a stretch of sea) that still needs to grow but has just one free neighbour must grow into it.' },
  { id: 'no-pool', name: 'No pools', tier: 2, summary: 'Three sea cells in a 2×2 square: the fourth must be land.' },
  { id: 'out-of-reach', name: 'Out of reach', tier: 3, summary: 'No island can stretch far enough to reach this cell, so it is sea.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell as land (or sea) and follow the easier steps. If that breaks a rule, it’s the other one.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: IslandsData): Islands {
  const { rows, cols } = d;
  const nb: number[][] = [];
  for (let i = 0; i < rows * cols; i++) {
    const r = Math.floor(i / cols), c = i % cols;
    nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < rows && b < cols).map(([a, b]) => a * cols + b));
  }
  const seaTotal = rows * cols - d.clues.reduce((a, x) => a + x, 0);
  return { ...d, nb, seaTotal };
}

const isLand = (p: Islands, v: ArrayLike<number>, i: number) => v[i] === LAND || p.clues[i] > 0;

interface Comp { cells: number[]; clue: number; clues: number; open: number[] }

/** Connected groups of cells with value `kind` (land includes clue cells). */
function comps(p: Islands, v: ArrayLike<number>, kind: number): { list: Comp[]; of: Int32Array } {
  const N = p.rows * p.cols;
  const of = new Int32Array(N).fill(-1);
  const list: Comp[] = [];
  const is = (i: number) => (kind === LAND ? isLand(p, v, i) : v[i] === SEA);
  for (let s = 0; s < N; s++) {
    if (of[s] >= 0 || !is(s)) continue;
    const k = list.length;
    const cells: number[] = [];
    const open = new Set<number>();
    const st = [s];
    of[s] = k;
    while (st.length) {
      const i = st.pop()!;
      cells.push(i);
      for (const j of p.nb[i]) {
        if (is(j)) { if (of[j] < 0) { of[j] = k; st.push(j); } } else if (!v[j] && !p.clues[j]) open.add(j);
      }
    }
    const cl = cells.filter((i) => p.clues[i]);
    list.push({ cells, clue: cl.length === 1 ? p.clues[cl[0]] : 0, clues: cl.length, open: [...open] });
  }
  return { list, of };
}

type Step = Deduction;

function tier1(p: Islands, v: ArrayLike<number>): Step | null {
  const { list, of } = comps(p, v, LAND);
  for (const c of list) {
    if (c.clue && c.cells.length === c.clue && c.open.length) return { technique: 'complete', set: c.open.map((i) => ({ i, v: SEA })), focus: c.cells };
  }
  const N = p.rows * p.cols;
  for (let i = 0; i < N; i++) {
    if (v[i] || p.clues[i]) continue;
    const touching = new Set<number>();
    for (const j of p.nb[i]) if (of[j] >= 0 && list[of[j]].clues) touching.add(of[j]);
    if (touching.size >= 2) return { technique: 'two-islands', set: [{ i, v: SEA }], focus: [i, ...[...touching].flatMap((k) => list[k].cells)] };
  }
  return null;
}

function tier2(p: Islands, v: ArrayLike<number>): Step | null {
  const land = comps(p, v, LAND);
  for (const c of land.list) {
    const grow = c.clue ? c.cells.length < c.clue : c.clues === 0;
    if (grow && c.open.length === 1) return { technique: 'only-way', set: [{ i: c.open[0], v: LAND }], focus: c.cells };
  }
  const sea = comps(p, v, SEA);
  if (sea.list.length > 1 || (sea.list[0] && sea.list[0].cells.length < p.seaTotal)) {
    for (const c of sea.list) if (c.open.length === 1 && c.cells.length < p.seaTotal) return { technique: 'only-way', set: [{ i: c.open[0], v: SEA }], focus: c.cells };
  }
  const { rows, cols } = p;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    const seaN = q.filter((i) => v[i] === SEA).length;
    const un = q.filter((i) => !v[i] && !p.clues[i]);
    if (seaN === 3 && un.length === 1) return { technique: 'no-pool', set: [{ i: un[0], v: LAND }], focus: q };
  }
  return null;
}

/** Cells some numbered island could still grow into. */
function reachable(p: Islands, v: ArrayLike<number>): Uint8Array {
  const N = p.rows * p.cols;
  const { list, of } = comps(p, v, LAND);
  const ok = new Uint8Array(N);
  for (let k = 0; k < list.length; k++) {
    const c = list[k];
    for (const i of c.cells) ok[i] = 1;
    if (!c.clue || c.clues !== 1) continue;
    const left = c.clue - c.cells.length;
    if (left <= 0) continue;
    const dist = new Map<number, number>();
    let frontier = c.cells.slice();
    for (const i of frontier) dist.set(i, 0);
    for (let d = 1; d <= left; d++) {
      const next: number[] = [];
      for (const i of frontier) for (const j of p.nb[i]) {
        if (dist.has(j) || v[j] === SEA) continue;
        if (of[j] >= 0 && of[j] !== k && list[of[j]].clues) continue;
        // Stepping next to another numbered island would merge with it.
        if (p.nb[j].some((x) => of[x] >= 0 && of[x] !== k && list[of[x]].clues)) continue;
        dist.set(j, d);
        ok[j] = 1;
        next.push(j);
      }
      frontier = next;
    }
  }
  return ok;
}

function tier3(p: Islands, v: ArrayLike<number>): Step | null {
  const ok = reachable(p, v);
  const out: number[] = [];
  for (let i = 0; i < ok.length; i++) if (!ok[i] && !v[i] && !p.clues[i]) out.push(i);
  return out.length ? { technique: 'out-of-reach', set: out.slice(0, 6).map((i) => ({ i, v: SEA })), focus: out.slice(0, 6) } : null;
}

const STEPS: [number, (p: Islands, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3]];

export function contradiction(p: Islands, v: ArrayLike<number>): boolean {
  const { rows, cols } = p;
  for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
    const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
    if (q.every((i) => v[i] === SEA)) return true;
  }
  const land = comps(p, v, LAND);
  for (const c of land.list) {
    if (c.clues > 1) return true;
    if (c.clue && c.cells.length > c.clue) return true;
    if (c.clue && c.cells.length < c.clue && !c.open.length) return true;
    if (!c.clues && !c.open.length) return true;
  }
  // Sea must be able to join up through unknown cells.
  const N = rows * cols;
  const start = Array.from(v).findIndex((x) => x === SEA);
  if (start >= 0) {
    const seen = new Uint8Array(N);
    const st = [start];
    seen[start] = 1;
    while (st.length) { const i = st.pop()!; for (const j of p.nb[i]) if (!seen[j] && !isLand(p, v, j)) { seen[j] = 1; st.push(j); } }
    for (let i = 0; i < N; i++) if (v[i] === SEA && !seen[i]) return true;
  }
  let seaN = 0;
  for (let i = 0; i < N; i++) if (v[i] === SEA) seaN++;
  if (seaN > p.seaTotal) return true;
  return false;
}

function propagate(p: Islands, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 2000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Islands, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] || p.clues[i]) continue;
    for (const g of [SEA, LAND]) {
      const t = Uint8Array.from(v);
      t[i] = g;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: g === SEA ? LAND : SEA }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Islands, v: ArrayLike<number>): Deduction[] {
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

/** A full answer is right when no rule is broken and the sea is all one piece. */
export function isSolved(p: Islands, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x, i) => (p.clues[i] ? LAND : x === LAND ? LAND : SEA));
  if (contradiction(p, u)) return false;
  const land = comps(p, u, LAND);
  if (land.list.some((c) => c.clues !== 1 || c.cells.length !== c.clue)) return false;
  return comps(p, u, SEA).list.length <= 1;
}

const startState = (p: Islands) => Uint8Array.from(p.clues, (x) => (x ? LAND : 0));

export function grade(p: Islands): { tier: number; steps: number } {
  const v = startState(p);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.some((x, i) => !x && !p.clues[i])) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const s of ds[0].set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Islands, limit = 2): number {
  let found = 0, nodes = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit || ++nodes > 4000) return;
    if (!propagate(p, v, 3)) return;
    const i = v.findIndex((x, k) => !x && !p.clues[k]);
    if (i < 0) { if (isSolved(p, v)) found++; return; }
    for (const g of [SEA, LAND]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (found >= limit) return; }
  };
  rec(startState(p));
  return nodes > 4000 ? -1 : found;
}
