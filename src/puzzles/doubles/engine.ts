/**
 * Doubles (Norinori-like): shade exactly two cells in every outlined region.
 * Every shaded cell touches exactly one other shaded cell side by side, so
 * the shading is made of dominoes that never touch each other. A domino may
 * cross between two regions.
 *
 * Cell values: 0 unknown, 1 shaded, 2 empty (dot).
 */
import type { Deduction, Technique } from '../kit';

export const SHADED = 1, EMPTY = 2;

export interface DoublesData {
  size: number;
  /** Region id of every cell, 0..R-1. */
  region: number[];
}
export interface Doubles extends DoublesData {
  regions: number[][];
  nb: number[][];
}

export function load(d: DoublesData): Doubles {
  const N = d.size, R = Math.max(...d.region) + 1;
  const regions: number[][] = Array.from({ length: R }, () => []);
  d.region.forEach((g, i) => { if (g >= 0) regions[g].push(i); });
  const nb = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    if (r > 0) out.push(i - N);
    if (c < N - 1) out.push(i + 1);
    if (r < N - 1) out.push(i + N);
    if (c > 0) out.push(i - 1);
    return out;
  });
  return { ...d, regions, nb };
}

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Two per region', tier: 1, summary: 'A region with two shaded cells has no more. A region with only two cells left open shades both.' },
  { id: 'domino', name: 'Dominoes', tier: 1, summary: 'A finished domino has empty cells all round it. A shaded cell with only one way to grow takes it, and a cell next to two shaded cells, or with no open neighbour, stays empty.' },
  { id: 'fit', name: 'Fitting the pair', tier: 2, summary: 'List the ways a region could hold its two shaded cells without breaking a domino. A cell in none of them is empty; one in all of them is shaded.' },
  { id: 'region-try', name: 'Trying a region', tier: 3, summary: 'Try each way a region could hold its pair and follow the easy steps. A way that breaks something nearby is ruled out.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell shaded and follow the easier steps. If something breaks, the cell is empty instead (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

function bad(p: Doubles, v: Uint8Array): boolean {
  for (const cells of p.regions) {
    let sh = 0, open = 0;
    for (const i of cells) { if (v[i] === SHADED) sh++; else if (!v[i]) open++; }
    if (sh > 2 || sh + open < 2) return true;
  }
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== SHADED) continue;
    let sh = 0, open = 0;
    for (const j of p.nb[i]) { if (v[j] === SHADED) sh++; else if (!v[j]) open++; }
    if (sh > 1 || (!sh && !open)) return true;
  }
  return false;
}

function count(p: Doubles, v: Uint8Array): boolean {
  let changed = false;
  for (const cells of p.regions) {
    let sh = 0;
    const open: number[] = [];
    for (const i of cells) { if (v[i] === SHADED) sh++; else if (!v[i]) open.push(i); }
    if (!open.length) continue;
    if (sh === 2) { for (const i of open) v[i] = EMPTY; changed = true; }
    else if (sh + open.length === 2) { for (const i of open) v[i] = SHADED; changed = true; }
  }
  return changed;
}

function domino(p: Doubles, v: Uint8Array): boolean {
  let changed = false;
  for (let i = 0; i < v.length; i++) {
    if (v[i] === EMPTY) continue;
    // Counted without building lists: this runs for every cell many times over.
    let sh = 0, open = 0, firstOpen = -1, paired = false;
    for (const j of p.nb[i]) {
      if (v[j] === SHADED) { sh++; if (!paired) for (const k of p.nb[j]) if (k !== i && v[k] === SHADED) { paired = true; break; } }
      else if (!v[j]) { open++; if (firstOpen < 0) firstOpen = j; }
    }
    if (v[i] === SHADED) {
      if (sh === 1 && open) { for (const j of p.nb[i]) if (!v[j]) v[j] = EMPTY; changed = true; }
      else if (!sh && open === 1) { v[firstOpen] = SHADED; changed = true; }
    } else {
      // Next to a finished domino, next to two shaded cells, or nowhere to pair up.
      if (sh >= 2 || paired || (!sh && !open)) { v[i] = EMPTY; changed = true; }
    }
  }
  return changed;
}

/** A region's cells and their neighbours: the only shaded cells a guess in that region can upset. */
const NEAR = new WeakMap<Doubles, number[][]>();
function near(p: Doubles, g: number) {
  let all = NEAR.get(p);
  if (!all) {
    all = p.regions.map((cells) => [...new Set(cells.flatMap((i) => [i, ...p.nb[i]]))]);
    NEAR.set(p, all);
  }
  return all[g];
}

/** bad() for a board that was fine before region g was filled in: only cells near g can have changed. */
function badNear(p: Doubles, v: Uint8Array, g: number): boolean {
  for (const i of near(p, g)) {
    if (v[i] !== SHADED) continue;
    let sh = 0, open = 0;
    for (const j of p.nb[i]) { if (v[j] === SHADED) sh++; else if (!v[j]) open++; }
    if (sh > 1 || (!sh && !open)) return true;
  }
  return false;
}

/** Ways a region could hold its two shaded cells, as pairs of cells. The board is not bad (reduce checks first). */
function ways(p: Doubles, v: Uint8Array, g: number, deep: boolean): [number, number][] {
  const cells = p.regions[g].filter((i) => v[i] !== EMPTY);
  const out: [number, number][] = [];
  const must = cells.filter((i) => v[i] === SHADED);
  const t = new Uint8Array(v.length);
  for (let a = 0; a < cells.length; a++) for (let b = a + 1; b < cells.length; b++) {
    const x = cells[a], y = cells[b];
    if (must.some((m) => m !== x && m !== y)) continue;
    t.set(v);
    for (const i of cells) t[i] = i === x || i === y ? SHADED : EMPTY;
    // Region g now has exactly two shaded cells and the other regions are as they were.
    if (badNear(p, t, g)) continue;
    if (deep) { if (!reduce(p, t, 2, new Set())) continue; }
    else {
      // Each new shaded cell still needs exactly one partner it can have.
      let ok = true;
      for (const c of [x, y]) {
        const sh = p.nb[c].filter((j) => t[j] === SHADED);
        if (sh.length > 1 || sh.some((j) => p.nb[j].some((k) => k !== c && t[k] === SHADED))) ok = false;
      }
      if (!ok) continue;
    }
    out.push([x, y]);
  }
  return out;
}

function fit(p: Doubles, v: Uint8Array, deep: boolean): boolean | null {
  let changed = false;
  for (let g = 0; g < p.regions.length; g++) {
    if (!p.regions[g].some((i) => !v[i])) continue;
    const ws = ways(p, v, g, deep);
    if (!ws.length) return null;
    for (const i of p.regions[g]) {
      if (v[i]) continue;
      const n = ws.filter(([x, y]) => x === i || y === i).length;
      if (!n) { v[i] = EMPTY; changed = true; }
      else if (n === ws.length) { v[i] = SHADED; changed = true; }
    }
    if (changed) return true;
  }
  return changed;
}

function reduce(p: Doubles, v: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (bad(p, v)) return false;
    if (count(p, v)) { used.add('count'); continue; }
    if (domino(p, v)) { used.add('domino'); continue; }
    if (maxTier >= 2) { const f = fit(p, v, false); if (f === null) return false; if (f) { used.add('fit'); continue; } }
    if (maxTier >= 3) { const f = fit(p, v, true); if (f === null) return false; if (f) { used.add('region-try'); continue; } }
    return !bad(p, v);
  }
  return !bad(p, v);
}

function whatIf(p: Doubles, v: Uint8Array): boolean {
  for (let i = 0; i < v.length; i++) {
    if (v[i]) continue;
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[i] = x;
      if (!reduce(p, t, 3, new Set())) { v[i] = x === SHADED ? EMPTY : SHADED; return true; }
    }
  }
  return false;
}

export function deductions(p: Doubles, state: ArrayLike<number>): Deduction[] {
  const base = Uint8Array.from({ length: p.size * p.size }, (_, i) => state[i] ?? 0);
  if (!reduce(p, base.slice(), 2, new Set())) return [];
  const v = base.slice();
  for (const maxTier of [1, 2, 3, 5]) {
    const used = new Set<string>();
    if (!reduce(p, v, Math.min(maxTier, 3), used)) return [];
    if (maxTier === 5) {
      let guard = 0;
      while (![...v.keys()].some((i) => v[i] && !base[i]) && guard++ < 300 && whatIf(p, v)) { used.add('what-if'); reduce(p, v, 3, used); }
    }
    const fresh = [...v.keys()].filter((i) => v[i] && !base[i]);
    if (fresh.length) {
      const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'count';
      return fresh.map((i) => ({ technique: tech, set: [{ i, v: v[i] }], focus: [i] }));
    }
  }
  return [];
}

export function grade(p: Doubles, start?: Uint8Array): { tier: number; steps: number } {
  const v = start ? start.slice() : new Uint8Array(p.size * p.size);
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

/** The easiest tier that solves the puzzle outright (0 if none up to 3). Quicker than grade. */
export function quickTier(p: Doubles, start?: Uint8Array): number {
  for (const t of [1, 2, 3]) {
    const v = start ? start.slice() : new Uint8Array(p.size * p.size);
    if (!reduce(p, v, t, new Set())) return 0;
    if (v.every((x) => x)) return isSolved(p, v) ? t : 0;
  }
  return 0;
}

export function solutions(p: Doubles, limit = 2, start?: Uint8Array): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!reduce(p, v, 2, new Set())) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[i] = x;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(start ? start.slice() : new Uint8Array(p.size * p.size));
  return out;
}
export const countSolutions = (p: Doubles, limit = 2) => solutions(p, limit).length;

export function isSolved(p: Doubles, v: ArrayLike<number>): boolean {
  for (const cells of p.regions) if (cells.filter((i) => v[i] === SHADED).length !== 2) return false;
  for (let i = 0; i < p.size * p.size; i++) if (v[i] === SHADED && p.nb[i].filter((j) => v[j] === SHADED).length !== 1) return false;
  return true;
}
