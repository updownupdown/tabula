/**
 * Mosaic: shade cells to reveal a picture. A number counts the shaded cells
 * in the 3×3 block around it, itself included.
 *
 * Cell values: 0 unknown, 1 shaded, 2 left empty (marked with a dot).
 */
import type { Deduction, Technique } from '../kit';

export const SHADED = 1, EMPTY = 2;

export interface MosaicData { size: number; clues: number[] }
export interface Mosaic extends MosaicData {
  /** The 3×3 block of cells around each cell. */
  area: number[][];
  /** Cells holding a clue. */
  clued: number[];
}

export function load(d: MosaicData): Mosaic {
  const N = d.size;
  const area = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    for (let rr = r - 1; rr <= r + 1; rr++) for (let cc = c - 1; cc <= c + 1; cc++) if (rr >= 0 && cc >= 0 && rr < N && cc < N) out.push(rr * N + cc);
    return out;
  });
  return { ...d, area, clued: d.clues.flatMap((x, i) => (x >= 0 ? [i] : [])) };
}

export const TECHNIQUES: Technique[] = [
  { id: 'all-or-none', name: 'All or nothing', tier: 1, summary: 'A 0 leaves its whole block empty. A number as big as its block, like a 9 in the middle or a 4 in a corner, shades all of it.' },
  { id: 'count-done', name: 'Count reached', tier: 1, summary: 'Once a number has all its shaded cells, the rest of its block is empty. If it needs every cell left, they are all shaded.' },
  { id: 'overlap', name: 'Overlapping blocks', tier: 3, summary: 'Two numbers share part of their blocks. How many shaded cells the shared part can hold tells you about the parts that only one of them covers.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell shaded and follow the easier steps. If a number breaks, the cell is empty instead (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Elim = { technique: string; clues: number[]; cells: number[] };

function tally(p: Mosaic, v: Uint8Array, k: number) {
  let shaded = 0;
  const open: number[] = [];
  for (const i of p.area[k]) { if (v[i] === SHADED) shaded++; else if (!v[i]) open.push(i); }
  return { need: p.clues[k] - shaded, open };
}

export function contradiction(p: Mosaic, v: Uint8Array): boolean {
  for (const k of p.clued) {
    const { need, open } = tally(p, v, k);
    if (need < 0 || need > open.length) return true;
  }
  return false;
}

function single(p: Mosaic, v: Uint8Array): Elim | null {
  for (const k of p.clued) {
    const { need, open } = tally(p, v, k);
    if (!open.length) continue;
    if (need === 0 || need === open.length) {
      for (const i of open) v[i] = need ? SHADED : EMPTY;
      const fresh = open.length === p.area[k].length;
      return { technique: fresh ? 'all-or-none' : 'count-done', clues: [k], cells: open };
    }
  }
  return null;
}

function overlap(p: Mosaic, v: Uint8Array): Elim | null {
  const N = p.size;
  for (const a of p.clued) {
    const A = tally(p, v, a);
    if (!A.open.length) continue;
    const ra = Math.floor(a / N), ca = a % N;
    for (const b of p.clued) {
      if (b === a || Math.abs(Math.floor(b / N) - ra) > 2 || Math.abs((b % N) - ca) > 2) continue;
      const B = tally(p, v, b);
      const inB = new Set(B.open);
      const common = A.open.filter((i) => inB.has(i));
      if (!common.length) continue;
      const onlyA = A.open.filter((i) => !inB.has(i)), inA = new Set(A.open), onlyB = B.open.filter((i) => !inA.has(i));
      // x = shaded cells in the shared part.
      const lo = Math.max(0, A.need - onlyA.length, B.need - onlyB.length), hi = Math.min(common.length, A.need, B.need);
      if (lo > hi) return null;
      const set: [number[], number][] = [];
      if (onlyA.length && A.need - hi === onlyA.length) set.push([onlyA, SHADED]);
      if (onlyA.length && A.need - lo === 0) set.push([onlyA, EMPTY]);
      if (onlyB.length && B.need - hi === onlyB.length) set.push([onlyB, SHADED]);
      if (onlyB.length && B.need - lo === 0) set.push([onlyB, EMPTY]);
      if (lo === common.length) set.push([common, SHADED]);
      if (hi === 0) set.push([common, EMPTY]);
      if (set.length) {
        const cells: number[] = [];
        for (const [cs, x] of set) for (const i of cs) { v[i] = x; cells.push(i); }
        return { technique: 'overlap', clues: [a, b], cells };
      }
    }
  }
  return null;
}

function reduce(p: Mosaic, v: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, v)) return false;
    const hit = single(p, v) ?? (maxTier >= 3 ? overlap(p, v) : null);
    if (!hit) return true;
    used.add(hit.technique);
  }
  return !contradiction(p, v);
}

/** Cells next to some clue that are still open. */
const frontier = (p: Mosaic, v: Uint8Array) => {
  const out = new Set<number>();
  for (const k of p.clued) for (const i of p.area[k]) if (!v[i]) out.add(i);
  return [...out];
};

function whatIf(p: Mosaic, v: Uint8Array): boolean {
  for (const i of frontier(p, v)) {
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[i] = x;
      if (!reduce(p, t, 3, new Set())) { v[i] = x === SHADED ? EMPTY : SHADED; return true; }
    }
  }
  return false;
}

export function deductions(p: Mosaic, state: ArrayLike<number>): Deduction[] {
  const base = Uint8Array.from(state);
  if (contradiction(p, base)) return [];
  // The first step found, at the lowest tier that finds one.
  for (const maxTier of [1, 3]) {
    const v = base.slice();
    const hit = single(p, v) ?? (maxTier >= 3 ? overlap(p, v) : null);
    if (hit) return hit.cells.map((i) => ({ technique: hit.technique, set: [{ i, v: v[i] }], focus: [...new Set(hit.clues.flatMap((k) => p.area[k]))] }));
  }
  const v = base.slice();
  if (whatIf(p, v)) {
    const i = [...v.keys()].find((k) => v[k] && !base[k])!;
    return [{ technique: 'what-if', set: [{ i, v: v[i] }], focus: [i] }];
  }
  return [];
}

export function grade(p: Mosaic): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (v.every((x) => x)) return contradiction(p, v) ? { tier: 0, steps } : { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function countSolutions(p: Mosaic, limit = 2): number {
  const n = p.size * p.size;
  let found = 0;
  const rec = (v: Uint8Array) => {
    if (found >= limit) return;
    if (!reduce(p, v, 3, new Set())) return;
    const open = frontier(p, v);
    if (!open.length) {
      // Cells no clue can see could go either way.
      const free = v.filter((x) => !x).length;
      found += free ? 2 : 1;
      return;
    }
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[open[0]] = x;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(new Uint8Array(n));
  return Math.min(found, limit);
}

/** Shaded exactly where every number says. */
export function isSolved(p: Mosaic, v: ArrayLike<number>): boolean {
  return p.clued.every((k) => p.area[k].filter((i) => v[i] === SHADED).length === p.clues[k]);
}
