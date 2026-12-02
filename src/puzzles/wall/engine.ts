/**
 * Wall: shade cells to build one wall. Every shaded cell joins the rest side
 * by side, and no 2×2 block is fully shaded. A clue cell is never shaded; its
 * numbers give the lengths of the unbroken runs of shaded cells among the
 * eight cells around it (in any order). A 0 means none of them is shaded.
 *
 * Cell values: 0 unknown, 1 shaded, 2 empty (dot).
 */
import type { Deduction, Technique } from '../kit';

export const SHADED = 1, EMPTY = 2;

export interface WallData {
  size: number;
  /** Clue numbers for clue cells (largest first; [0] for a 0), null elsewhere. */
  clues: (number[] | null)[];
}
export interface Wall extends WallData {
  /** The eight cells around each cell, clockwise from top-left; -1 off the board. */
  ring: number[][];
  /** For each clue cell, the 8-bit patterns that fit its numbers and the board edge. */
  fits: Map<number, number[]>;
}

const RING = [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]];

/** Runs of set bits around an 8-cell ring, largest first. */
export function runs(mask: number): number[] {
  if (mask === 255) return [8];
  if (!mask) return [0];
  // Start just after an unset bit so no run wraps.
  let s = 0;
  while (mask & (1 << s)) s++;
  const out: number[] = [];
  let cur = 0;
  for (let k = 1; k <= 8; k++) {
    if (mask & (1 << ((s + k) % 8))) cur++;
    else if (cur) { out.push(cur); cur = 0; }
  }
  if (cur) out.push(cur);
  return out.sort((a, b) => b - a);
}
const KEY = Array.from({ length: 256 }, (_, m) => runs(m).join(','));

export function load(d: WallData): Wall {
  const N = d.size;
  const ring = Array.from({ length: N * N }, (_, i) => RING.map(([dr, dc]) => {
    const r = Math.floor(i / N) + dr, c = (i % N) + dc;
    return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
  }));
  const fits = new Map<number, number[]>();
  d.clues.forEach((cl, i) => {
    if (!cl) return;
    const want = cl.join(','), out: number[] = [];
    for (let m = 0; m < 256; m++) {
      if (KEY[m] !== want) continue;
      // Off the board, or on another clue, nothing can be shaded.
      if (ring[i].some((j, k) => m & (1 << k) && (j < 0 || d.clues[j]))) continue;
      out.push(m);
    }
    fits.set(i, out);
  });
  return { ...d, ring, fits };
}

export const TECHNIQUES: Technique[] = [
  { id: 'fit', name: 'Fitting the clue', tier: 1, summary: 'Try every way the runs could sit around a clue. A cell that is shaded in all of them is shaded; one that is empty in all of them is empty.' },
  { id: 'no-pool', name: 'No 2×2', tier: 2, summary: 'Three shaded cells of a 2×2 block leave the fourth empty.' },
  { id: 'way-out', name: 'Keep it joined', tier: 3, summary: 'The wall is one piece. A part of it with only one cell left to grow through must grow through that cell, and an open cell that could never reach the wall stays empty.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell shaded and follow the easier steps. If something breaks, the cell is empty instead (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

function ringMask(p: Wall, v: Uint8Array, i: number, x: number) {
  let m = 0;
  p.ring[i].forEach((j, k) => { if (j >= 0 && v[j] === x) m |= 1 << k; });
  return m;
}

function fit(p: Wall, v: Uint8Array): boolean | null {
  let changed = false;
  for (const [i, ms] of p.fits) {
    const sh = ringMask(p, v, i, SHADED), em = ringMask(p, v, i, EMPTY);
    let all = 255, none = 255, any = false;
    for (const m of ms) {
      if ((m & sh) !== sh || m & em) continue;
      any = true;
      all &= m;
      none &= ~m;
    }
    if (!any) return null;
    p.ring[i].forEach((j, k) => {
      if (j < 0 || v[j]) return;
      if (all & (1 << k)) { v[j] = SHADED; changed = true; }
      else if (none & (1 << k)) { v[j] = EMPTY; changed = true; }
    });
  }
  return changed;
}

function pools(p: Wall, v: Uint8Array): boolean | null {
  const N = p.size;
  let changed = false;
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c + 1 < N; c++) {
    const q = [r * N + c, r * N + c + 1, (r + 1) * N + c, (r + 1) * N + c + 1];
    const sh = q.filter((i) => v[i] === SHADED).length, open = q.filter((i) => !v[i]);
    if (sh === 4) return null;
    if (sh === 3 && open.length === 1) { v[open[0]] = EMPTY; changed = true; }
  }
  return changed;
}

const nbs = (N: number, i: number) => {
  const r = Math.floor(i / N), c = i % N, out: number[] = [];
  if (r > 0) out.push(i - N);
  if (r < N - 1) out.push(i + N);
  if (c > 0) out.push(i - 1);
  if (c < N - 1) out.push(i + 1);
  return out;
};

function joined(p: Wall, v: Uint8Array): boolean | null {
  const N = p.size, n = N * N;
  const shaded = [...v.keys()].filter((i) => v[i] === SHADED);
  if (!shaded.length) return false;
  // Shaded groups, and the open cells each can grow through.
  const grp = new Int32Array(n).fill(-1);
  let g = 0;
  const outs: number[][] = [];
  for (const s of shaded) {
    if (grp[s] >= 0) continue;
    const stack = [s], out = new Set<number>();
    grp[s] = g;
    while (stack.length) {
      const i = stack.pop()!;
      for (const j of nbs(N, i)) {
        if (v[j] === SHADED && grp[j] < 0) { grp[j] = g; stack.push(j); }
        else if (!v[j]) out.add(j);
      }
    }
    outs.push([...out]);
    g++;
  }
  if (g > 1) {
    for (const o of outs) {
      if (!o.length) return null;
      if (o.length === 1) { v[o[0]] = SHADED; return true; }
    }
  }
  // Open cells cut off from every shaded cell can't be part of the wall.
  const reach = new Uint8Array(n), stack = [...shaded];
  for (const s of shaded) reach[s] = 1;
  while (stack.length) {
    const i = stack.pop()!;
    for (const j of nbs(N, i)) if (!reach[j] && v[j] !== EMPTY) { reach[j] = 1; stack.push(j); }
  }
  let changed = false;
  for (let i = 0; i < n; i++) if (!v[i] && !reach[i]) { v[i] = EMPTY; changed = true; }
  if (g > 1 && shaded.some((s) => !reach[s])) return null;
  return changed;
}

function reduce(p: Wall, v: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    const a = fit(p, v);
    if (a === null) return false;
    if (a) { used.add('fit'); continue; }
    if (maxTier >= 2) { const b = pools(p, v); if (b === null) return false; if (b) { used.add('no-pool'); continue; } }
    if (maxTier >= 3) { const c = joined(p, v); if (c === null) return false; if (c) { used.add('way-out'); continue; } }
    return true;
  }
  return true;
}

const clueAt = (p: Wall, i: number) => !!p.clues[i];

function start(p: Wall, state: ArrayLike<number>) {
  return Uint8Array.from({ length: p.size * p.size }, (_, i) => (clueAt(p, i) ? EMPTY : state[i] ?? 0));
}

function whatIf(p: Wall, v: Uint8Array): boolean {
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

export function deductions(p: Wall, state: ArrayLike<number>): Deduction[] {
  const base = start(p, state);
  if (!reduce(p, base.slice(), 3, new Set())) return [];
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
      const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'fit';
      return fresh.map((i) => ({ technique: tech, set: [{ i, v: v[i] }], focus: [i] }));
    }
  }
  return [];
}

export function grade(p: Wall): { tier: number; steps: number } {
  const v = start(p, []);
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

export function solutions(p: Wall, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!reduce(p, v, 3, new Set())) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[i] = x;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(start(p, []));
  return out;
}
export const countSolutions = (p: Wall, limit = 2) => solutions(p, limit).length;

export function isSolved(p: Wall, v: ArrayLike<number>): boolean {
  const N = p.size, n = N * N;
  for (const [i] of p.fits) {
    if (v[i] === SHADED) return false;
    if (KEY[ringMask(p, Uint8Array.from(v), i, SHADED)] !== p.clues[i]!.join(',')) return false;
  }
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c + 1 < N; c++) if ([r * N + c, r * N + c + 1, (r + 1) * N + c, (r + 1) * N + c + 1].every((i) => v[i] === SHADED)) return false;
  const shaded = [...Array(n).keys()].filter((i) => v[i] === SHADED);
  if (!shaded.length) return true;
  const seen = new Uint8Array(n), stack = [shaded[0]];
  seen[shaded[0]] = 1;
  let k = 0;
  while (stack.length) { const i = stack.pop()!; k++; for (const j of nbs(N, i)) if (v[j] === SHADED && !seen[j]) { seen[j] = 1; stack.push(j); } }
  return k === shaded.length;
}
