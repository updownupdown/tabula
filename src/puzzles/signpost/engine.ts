/**
 * Signpost: every cell of an N×N grid holds an arrow, except the last. Link
 * the cells into one chain numbered 1 to N², so that each cell's next cell
 * lies somewhere along its arrow. Some numbers are given, always including
 * the first and the last.
 *
 * State: v[i] = (index of i's next cell) + 1, or 0 for no link yet.
 */
import type { Deduction, Technique } from '../kit';

export interface SignpostData {
  size: number;
  /** Direction index 0..7 for each cell (see DIRS), -1 for the last cell. */
  dir: number[];
  /** Given numbers, 0 for none. */
  givens: number[];
}
export interface Signpost extends SignpostData {
  /** Cells along each cell's arrow, nearest first. */
  ahead: number[][];
}

/** Clockwise from up: N, NE, E, SE, S, SW, W, NW, as [dr, dc]. */
export const DIRS: [number, number][] = [[-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1], [-1, -1]];

export function load(d: SignpostData): Signpost {
  const N = d.size;
  const ahead = d.dir.map((k, i) => {
    if (k < 0) return [];
    const [dr, dc] = DIRS[k], out: number[] = [];
    for (let r = Math.floor(i / N) + dr, c = (i % N) + dc; r >= 0 && c >= 0 && r < N && c < N; r += dr, c += dc) out.push(r * N + c);
    return out;
  });
  return { ...d, ahead };
}

export const TECHNIQUES: Technique[] = [
  { id: 'next-number', name: 'Next number', tier: 1, summary: 'The cell numbered one more than this one lies along its arrow, so that is where the chain goes.' },
  { id: 'only-next', name: 'Only one ahead', tier: 1, summary: 'Of the cells along this arrow, only one is still free to come next.' },
  { id: 'only-from', name: 'Only one behind', tier: 1, summary: 'Only one arrow can still point into this cell, so that is the cell before it.' },
  { id: 'numbers-fit', name: 'Numbers fit', tier: 2, summary: 'Joining two pieces of chain would give a cell a number that is already used elsewhere, or run past the ends, so they can’t join.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a link and follow the easier steps. If that breaks the chain, the link is wrong.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Working state: links and candidate next cells. */
type W = { next: Int16Array; prev: Int16Array; cand: Set<number>[] };

function start(p: Signpost, v: ArrayLike<number>): W | null {
  const n = p.size * p.size;
  const next = new Int16Array(n).fill(-1), prev = new Int16Array(n).fill(-1);
  for (let i = 0; i < n; i++) if (v[i]) {
    const j = v[i] - 1;
    if (prev[j] >= 0) return null;
    next[i] = j; prev[j] = i;
  }
  const first = p.givens.indexOf(1);
  const cand = p.ahead.map((a, i) => new Set(next[i] >= 0 ? [next[i]] : a.filter((j) => prev[j] < 0 && j !== first)));
  return { next, prev, cand };
}

/** Walk a chain to its head and tail; null if it loops. */
function ends(w: W, i: number) {
  let h = i, t = i, guard = 0;
  while (w.prev[h] >= 0) { h = w.prev[h]; if (++guard > 400 || h === i) return null; }
  while (w.next[t] >= 0) { t = w.next[t]; if (++guard > 800) return null; }
  return { h, t };
}

/** Numbers along the chain through i, from the givens in it: offset of i from its head, and the head's number (0 if unknown). */
function chainInfo(p: Signpost, w: W, i: number) {
  const e = ends(w, i);
  if (!e) return null;
  const cells: number[] = [];
  for (let k = e.h; k >= 0; k = w.next[k]) cells.push(k);
  let headNum = 0, bad = false;
  cells.forEach((k, j) => {
    if (!p.givens[k]) return;
    const h = p.givens[k] - j;
    if (headNum && headNum !== h) bad = true;
    headNum = h;
  });
  return { cells, headNum, bad };
}

/** Would linking i → j give a consistent numbering? */
function fits(p: Signpost, w: W, i: number, j: number, used: Map<number, number>): boolean {
  const A = chainInfo(p, w, i), B = chainInfo(p, w, j);
  if (!A || !B) return false;
  if (A.cells.includes(j)) return false; // would loop
  const cells = [...A.cells, ...B.cells];
  let head = A.headNum || (B.headNum ? B.headNum - A.cells.length : 0);
  if (A.headNum && B.headNum && B.headNum !== A.headNum + A.cells.length) return false;
  if (!head) return cells.length <= p.size * p.size;
  if (head < 1 || head + cells.length - 1 > p.size * p.size) return false;
  // No number in the joined chain may already belong to a cell outside it.
  for (let k = 0; k < cells.length; k++) { const owner = used.get(head + k); if (owner !== undefined && !cells.includes(owner)) return false; }
  head = 0;
  return true;
}

/** Numbers already pinned to cells (given, or along a chain from a given). */
function pinned(p: Signpost, w: W) {
  const used = new Map<number, number>();
  const seen = new Set<number>();
  for (let i = 0; i < w.next.length; i++) {
    if (seen.has(i)) continue;
    const c = chainInfo(p, w, i);
    if (!c) continue;
    c.cells.forEach((k) => seen.add(k));
    if (c.headNum) c.cells.forEach((k, j) => used.set(c.headNum + j, k));
  }
  return used;
}

function link(w: W, i: number, j: number) {
  w.next[i] = j; w.prev[j] = i;
  w.cand[i] = new Set([j]);
  for (let k = 0; k < w.cand.length; k++) if (k !== i) w.cand[k].delete(j);
}

export function contradiction(p: Signpost, w: W): boolean {
  const n = p.size * p.size, last = p.givens.indexOf(n), first = p.givens.indexOf(1);
  for (let i = 0; i < n; i++) {
    if (i !== last && w.next[i] < 0 && !w.cand[i].size) return true;
    if (!ends(w, i)) return true;
    const c = chainInfo(p, w, i);
    if (!c || c.bad) return true;
  }
  // Every cell but the first needs someone able to point at it.
  const into = new Set<number>();
  w.cand.forEach((s) => s.forEach((j) => into.add(j)));
  for (let j = 0; j < n; j++) if (j !== first && w.prev[j] < 0 && !into.has(j)) return true;
  return false;
}

type Step = { technique: string; i: number; j: number; focus: number[] } | { technique: string; elim: true };

function tier1(p: Signpost, w: W): Step | null {
  const n = p.size * p.size;
  const used = pinned(p, w);
  for (let i = 0; i < n; i++) {
    if (w.next[i] >= 0) continue;
    const c = chainInfo(p, w, i);
    if (!c?.headNum) continue;
    const k = c.headNum + c.cells.indexOf(i);
    const j = used.get(k + 1);
    if (j !== undefined && w.cand[i].has(j) && w.prev[j] < 0) return { technique: 'next-number', i, j, focus: [i, j] };
  }
  for (let i = 0; i < n; i++) {
    if (w.next[i] >= 0 || w.cand[i].size !== 1) continue;
    const j = [...w.cand[i]][0];
    return { technique: 'only-next', i, j, focus: [i, ...p.ahead[i]] };
  }
  const from: number[][] = Array.from({ length: n }, () => []);
  w.cand.forEach((s, i) => { if (w.next[i] < 0) s.forEach((j) => from[j].push(i)); });
  const first = p.givens.indexOf(1);
  for (let j = 0; j < n; j++) {
    if (j === first || w.prev[j] >= 0 || from[j].length !== 1) continue;
    return { technique: 'only-from', i: from[j][0], j, focus: [from[j][0], j] };
  }
  return null;
}

function tier2(p: Signpost, w: W): Step | null {
  const used = pinned(p, w);
  let changed = false;
  for (let i = 0; i < w.cand.length; i++) {
    if (w.next[i] >= 0) continue;
    for (const j of [...w.cand[i]]) if (!fits(p, w, i, j, used)) { w.cand[i].delete(j); changed = true; }
  }
  return changed ? { technique: 'numbers-fit', elim: true } : null;
}

function propagate(p: Signpost, w: W, maxTier: number, used?: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (contradiction(p, w)) return false;
    const s = tier1(p, w) ?? (maxTier >= 2 ? tier2(p, w) : null);
    if (!s) return true;
    used?.add(s.technique);
    if ('i' in s) link(w, s.i, s.j);
  }
  return true;
}

const clone = (w: W): W => ({ next: w.next.slice(), prev: w.prev.slice(), cand: w.cand.map((s) => new Set(s)) });

export function deductions(p: Signpost, v: ArrayLike<number>): Deduction[] {
  const w = start(p, v);
  if (!w || contradiction(p, w)) return [];
  const s1 = tier1(p, w);
  if (s1 && 'i' in s1) return [{ technique: s1.technique, set: [{ i: s1.i, v: s1.j + 1 }], focus: s1.focus }];
  const used = new Set<string>();
  // Eliminations first, then the first link they lead to.
  for (let guard = 0; guard < 200; guard++) {
    const e = tier2(p, w);
    if (e) { used.add(e.technique); const s = tier1(p, w); if (s && 'i' in s) return [{ technique: 'numbers-fit', set: [{ i: s.i, v: s.j + 1 }], focus: s.focus }]; continue; }
    break;
  }
  // What if: try each candidate link; one that fails is crossed out.
  for (let guard = 0; guard < 400; guard++) {
    let hit = false;
    for (let i = 0; i < w.cand.length && !hit; i++) {
      if (w.next[i] >= 0 || w.cand[i].size < 2) continue;
      for (const j of w.cand[i]) {
        const t = clone(w);
        link(t, i, j);
        if (!propagate(p, t, 2)) { w.cand[i].delete(j); hit = true; break; }
      }
    }
    if (!hit) return [];
    propagate(p, w, 2);
    for (let i = 0; i < w.cand.length; i++) {
      if (v[i] || w.next[i] < 0) continue;
      return [{ technique: 'what-if', set: [{ i, v: w.next[i] + 1 }], focus: [i, w.next[i]] }];
    }
  }
  return [];
}

export function grade(p: Signpost): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 200; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Signpost, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const n = p.size * p.size, last = p.givens.indexOf(n);
  const rec = (w: W) => {
    if (out.length >= limit) return;
    if (!propagate(p, w, 2)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < n; i++) if (i !== last && w.next[i] < 0 && w.cand[i].size < bc) { bc = w.cand[i].size; best = i; }
    if (best < 0) {
      const v = Uint8Array.from(w.next, (j) => j + 1);
      if (isSolved(p, v)) out.push(v);
      return;
    }
    for (const j of w.cand[best]) {
      const t = clone(w);
      link(t, best, j);
      rec(t);
      if (out.length >= limit) return;
    }
  };
  const w = start(p, []);
  if (w) rec(w);
  return out;
}

export const countSolutions = (p: Signpost, limit = 2) => solutions(p, limit).length;

/** Each cell's number from 1, following the links from the first cell; 0 if the chain is broken. */
export function numbering(p: Signpost, v: ArrayLike<number>) {
  const n = p.size * p.size, out = new Array(n).fill(0);
  let i = p.givens.indexOf(1), k = 1;
  while (i >= 0 && k <= n && !out[i]) { out[i] = k++; i = v[i] ? v[i] - 1 : -1; }
  return out;
}

export function isSolved(p: Signpost, v: ArrayLike<number>): boolean {
  const n = p.size * p.size, num = numbering(p, v);
  if (num.some((x) => !x)) return false;
  for (let i = 0; i < n; i++) {
    if (p.givens[i] && p.givens[i] !== num[i]) return false;
    if (num[i] < n && !p.ahead[i].includes(v[i] - 1)) return false;
  }
  return true;
}
