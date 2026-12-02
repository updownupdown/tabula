/**
 * Tracks: lay one railway line from the entrance on the left edge to the
 * exit on the bottom edge. The line runs through cell centres, side to side,
 * never branching or crossing itself. Numbers outside say how many cells in
 * each row and column the line passes through. Some pieces are given.
 *
 * State: the first E values are edges between neighbouring cells (1 = track),
 * as in Links; then one value per cell, 2 = marked as having no track.
 */
import type { Deduction, Technique } from '../kit';

export interface TracksData {
  size: number;
  rows: number[];
  cols: number[];
  /** Row where the line enters from the left, column where it leaves at the bottom. */
  a: number;
  b: number;
  /** Given pieces: bit 1 N, 2 E, 4 S, 8 W for the cell's two ends, else 0. */
  given: number[];
}
export interface Tracks extends TracksData {
  edge: [number, number][];
  around: number[][];
  /** For each cell, its edge in each direction (N, E, S, W), or -1. */
  dirs: number[][];
  /** Cells the line enters and leaves through the border. */
  start: number;
  end: number;
}

export const NOTRACK = 2;
const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];

export function load(d: TracksData): Tracks {
  const N = d.size, edge: [number, number][] = [];
  for (let r = 0; r < N; r++) for (let c = 0; c + 1 < N; c++) edge.push([r * N + c, r * N + c + 1]);
  for (let r = 0; r + 1 < N; r++) for (let c = 0; c < N; c++) edge.push([r * N + c, (r + 1) * N + c]);
  const around: number[][] = Array.from({ length: N * N }, () => []);
  edge.forEach(([a, b], k) => { around[a].push(k); around[b].push(k); });
  const dirs = Array.from({ length: N * N }, (_, i) => DR.map((dr, k) => {
    const r = Math.floor(i / N) + dr, c = (i % N) + DC[k];
    if (r < 0 || c < 0 || r >= N || c >= N) return -1;
    const j = r * N + c;
    return around[i].find((e) => edge[e][0] === j || edge[e][1] === j)!;
  }));
  return { ...d, edge, around, dirs, start: d.a * N, end: (N - 1) * N + d.b };
}

/** Border stubs count as track ends for the entrance and exit cells. */
export const stubs = (p: Tracks, i: number) => (i === p.start ? 1 : 0) + (i === p.end ? 1 : 0);

export const TECHNIQUES: Technique[] = [
  { id: 'counts', name: 'Counting cells', tier: 1, summary: 'When a row or column already has as many track cells as its number, the rest of it is empty. When it needs every cell still open, they all carry track.' },
  { id: 'shape', name: 'Track pieces', tier: 1, summary: 'A track cell has exactly two ends. With only two ways out left, it uses both; with two ends placed, its other sides are closed. A cell with fewer than two ways out is empty.' },
  { id: 'no-loop', name: 'No loops', tier: 2, summary: 'The line is one path, so joining two cells already linked would close a loop.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a piece of track in one place and follow the easier steps. If a row, column or cell breaks, the track goes elsewhere.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const ON = 1, OFF = 2;
/** Solver state: edge values, and per cell 0 unknown, 1 track, 2 empty. */
interface S { e: Uint8Array; c: Uint8Array }
const TRACK = 1, EMPTY = 2;

function init(p: Tracks, v: ArrayLike<number>): S {
  const n = p.size * p.size, E = p.edge.length;
  const e = Uint8Array.from({ length: E }, (_, k) => (v[k] === ON ? ON : 0));
  const c = new Uint8Array(n);
  c[p.start] = TRACK;
  c[p.end] = TRACK;
  p.given.forEach((g, i) => {
    if (!g) return;
    c[i] = TRACK;
    for (let d = 0; d < 4; d++) {
      const k = p.dirs[i][d];
      if (k >= 0) e[k] = g & (1 << d) ? ON : OFF;
    }
  });
  return { e, c };
}

function bad(p: Tracks, s: S): boolean {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    let on = stubs(p, i), open = 0;
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open++; }
    if (on > 2) return true;
    if (s.c[i] === EMPTY && on) return true;
    if (s.c[i] === TRACK && on + open < 2) return true;
  }
  for (let k = 0; k < N; k++) {
    for (const [cells, want] of [[Array.from({ length: N }, (_, c) => k * N + c), p.rows[k]], [Array.from({ length: N }, (_, r) => r * N + k), p.cols[k]]] as const) {
      let t = 0, u = 0;
      for (const i of cells) { if (s.c[i] === TRACK) t++; else if (!s.c[i]) u++; }
      if (t > want || t + u < want) return true;
    }
  }
  return false;
}

function shape(p: Tracks, s: S): boolean {
  let changed = false;
  for (let i = 0; i < s.c.length; i++) {
    let on = stubs(p, i);
    const open: number[] = [];
    for (const k of p.around[i]) { if (s.e[k] === ON) on++; else if (!s.e[k]) open.push(k); }
    if (on && s.c[i] !== TRACK) { s.c[i] = TRACK; changed = true; }
    if (s.c[i] === EMPTY && open.length) { for (const k of open) s.e[k] = OFF; changed = true; continue; }
    if (!s.c[i] && on + open.length < 2) { s.c[i] = EMPTY; for (const k of open) s.e[k] = OFF; changed = true; continue; }
    if (s.c[i] === TRACK && open.length) {
      if (on === 2) { for (const k of open) s.e[k] = OFF; changed = true; }
      else if (on + open.length === 2) { for (const k of open) s.e[k] = ON; changed = true; }
    }
  }
  return changed;
}

function counts(p: Tracks, s: S): boolean {
  const N = p.size;
  let changed = false;
  for (let k = 0; k < N; k++) {
    for (const [cells, want] of [[Array.from({ length: N }, (_, c) => k * N + c), p.rows[k]], [Array.from({ length: N }, (_, r) => r * N + k), p.cols[k]]] as const) {
      let t = 0;
      const u: number[] = [];
      for (const i of cells) { if (s.c[i] === TRACK) t++; else if (!s.c[i]) u.push(i); }
      if (!u.length) continue;
      if (t === want) { for (const i of u) s.c[i] = EMPTY; changed = true; }
      else if (t + u.length === want) { for (const i of u) s.c[i] = TRACK; changed = true; }
    }
  }
  return changed;
}

function noLoop(p: Tracks, s: S): boolean {
  const up = Int32Array.from({ length: s.c.length }, (_, i) => i);
  const find = (x: number): number => { while (up[x] !== x) { up[x] = up[up[x]]; x = up[x]; } return x; };
  s.e.forEach((x, k) => { if (x === ON) up[find(p.edge[k][0])] = find(p.edge[k][1]); });
  let changed = false;
  // Joining the entrance's piece to the exit's piece early would leave other track cut off.
  const total = p.rows.reduce((a, b) => a + b, 0);
  s.e.forEach((x, k) => {
    if (x) return;
    const [a, b] = p.edge[k], ra = find(a), rb = find(b);
    if (ra === rb) { s.e[k] = OFF; changed = true; return; }
    const ends = new Set([find(p.start), find(p.end)]);
    if (ends.has(ra) && ends.has(rb)) {
      let size = 0;
      for (let i = 0; i < s.c.length; i++) if (find(i) === ra || find(i) === rb) size++;
      if (size < total) { s.e[k] = OFF; changed = true; }
    }
  });
  return changed;
}

function reduce(p: Tracks, s: S, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (bad(p, s)) return false;
    if (shape(p, s)) { used.add('shape'); continue; }
    if (counts(p, s)) { used.add('counts'); continue; }
    if (maxTier >= 2 && noLoop(p, s)) { used.add('no-loop'); continue; }
    return !bad(p, s);
  }
  return !bad(p, s);
}

const clone = (s: S): S => ({ e: s.e.slice(), c: s.c.slice() });

function whatIf(p: Tracks, s: S): boolean {
  for (let k = 0; k < s.e.length; k++) {
    if (s.e[k]) continue;
    for (const x of [ON, OFF]) {
      const t = clone(s);
      t.e[k] = x;
      if (!reduce(p, t, 2, new Set())) { s.e[k] = x === ON ? OFF : ON; return true; }
    }
  }
  return false;
}

export function deductions(p: Tracks, v: ArrayLike<number>): Deduction[] {
  const E = p.edge.length;
  const s = init(p, v);
  if (!reduce(p, clone(s), 2, new Set())) return [];
  for (const maxTier of [1, 2, 5]) {
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(maxTier, 2), used)) return [];
    if (maxTier === 5) {
      let guard = 0;
      const fresh = () => s.e.some((x, k) => x === ON && v[k] !== ON && !givenEdge(p, k));
      while (!fresh() && guard++ < 300 && whatIf(p, s)) { used.add('what-if'); reduce(p, s, 2, used); }
    }
    const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'shape';
    const out: Deduction[] = [];
    s.e.forEach((x, k) => {
      if (x !== ON || v[k] === ON || givenEdge(p, k)) return;
      out.push({ technique: tech, set: [{ i: k, v: ON }], focus: p.edge[k].map((i) => E + i) });
    });
    if (out.length) return out;
  }
  return [];
}

/** Edges that are part of a given piece (always drawn, never placed). */
export function givenEdge(p: Tracks, k: number) {
  const [a, b] = p.edge[k];
  return (p.given[a] && p.dirs[a].indexOf(k) >= 0 && p.given[a] & (1 << p.dirs[a].indexOf(k))) || (p.given[b] && p.given[b] & (1 << p.dirs[b].indexOf(k))) ? true : false;
}

export function grade(p: Tracks): { tier: number; steps: number } {
  const v = new Uint8Array(p.edge.length + p.size * p.size);
  p.edge.forEach((_, k) => { if (givenEdge(p, k)) v[k] = ON; });
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (isSolved(p, v)) return { tier, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

export function solutions(p: Tracks, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (s: S) => {
    if (out.length >= limit) return;
    if (!reduce(p, s, 2, new Set())) return;
    let best = -1, bc = 9;
    for (let i = 0; i < s.c.length; i++) {
      if (s.c[i] === EMPTY) continue;
      let open = 0;
      for (const k of p.around[i]) if (!s.e[k]) open++;
      if (open && open < bc) { bc = open; best = i; }
    }
    if (best < 0) { const v = s.e.map((x) => (x === ON ? ON : 0)); if (isSolved(p, v)) out.push(v); return; }
    const k = p.around[best].find((ed) => !s.e[ed])!;
    for (const x of [ON, OFF]) {
      const t = clone(s);
      t.e[k] = x;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(init(p, []));
  return out;
}
export const countSolutions = (p: Tracks, limit = 2) => solutions(p, limit).length;

/** Cells the line passes through. */
export function trackCells(p: Tracks, v: ArrayLike<number>) {
  const out = new Uint8Array(p.size * p.size);
  out[p.start] = 1;
  out[p.end] = 1;
  p.edge.forEach(([a, b], k) => { if (v[k] === ON || givenEdge(p, k)) { out[a] = 1; out[b] = 1; } });
  p.given.forEach((g, i) => { if (g) out[i] = 1; });
  return out;
}

/** One unbroken line from the entrance to the exit, matching every number. */
export function isSolved(p: Tracks, v: ArrayLike<number>): boolean {
  const N = p.size, on = (k: number) => v[k] === ON || givenEdge(p, k);
  const cells = trackCells(p, v);
  for (let k = 0; k < N; k++) {
    let r = 0, c = 0;
    for (let j = 0; j < N; j++) { r += cells[k * N + j]; c += cells[j * N + k]; }
    if (r !== p.rows[k] || c !== p.cols[k]) return false;
  }
  for (let i = 0; i < N * N; i++) {
    if (!cells[i]) continue;
    const deg = stubs(p, i) + p.around[i].filter(on).length;
    if (deg !== 2) return false;
  }
  // Walk from the entrance; every track cell must be on the way to the exit.
  let prev = -1, cur = p.start, seen = 1;
  for (let guard = 0; guard < N * N && cur !== p.end; guard++) {
    const k = p.around[cur].find((e) => on(e) && p.edge[e][0] !== prev && p.edge[e][1] !== prev);
    if (k === undefined) return false;
    const nx = p.edge[k][0] === cur ? p.edge[k][1] : p.edge[k][0];
    prev = cur; cur = nx; seen++;
  }
  return cur === p.end && seen === cells.reduce((a, b) => a + b, 0);
}
