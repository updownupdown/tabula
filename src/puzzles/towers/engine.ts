/**
 * Towers: fill an N×N grid with towers of height 1..N, each height once per
 * row and column. A number outside the grid says how many towers you can
 * see from there, looking along the row or column: a taller tower hides
 * every shorter one behind it.
 *
 * The solver works on candidate bitmasks (bit d = height d possible) and
 * names each step after the technique a person would use.
 */
import type { Deduction, Technique } from '../kit';

export interface TowersData {
  size: number;
  /** Given heights, 0 for empty. */
  givens: number[];
  /** 4N clues, 0 for none: top (left to right), bottom (left to right), left (top to bottom), right (top to bottom). */
  clues: number[];
}
export type Towers = TowersData;

export const TECHNIQUES: Technique[] = [
  { id: 'last-digit', name: 'Last height', tier: 1, summary: 'A cell sees every other height in its row and column, so only one is left for it.' },
  { id: 'only-place', name: 'Only place', tier: 1, summary: 'A height has just one cell left in a row or column where it can go.' },
  { id: 'edge-clues', name: 'Reading the edge', tier: 2, summary: 'A 1 means the tallest tower stands right at the edge. A clue of N means the towers rise 1, 2, 3… A clue of 3 means the nearest tower can’t be one of the two tallest.' },
  { id: 'sightlines', name: 'Every way to see it', tier: 3, summary: 'Think through every order of towers that fits the row and its clues. A height that never shows up in a cell can be ruled out there.' },
  { id: 'pairs', name: 'Pairs', tier: 3, summary: 'Two cells in a row or column that can only hold the same two heights use them up, so no other cell there can have them.' },
  { id: 'hidden-pairs', name: 'Hidden pairs', tier: 4, summary: 'Two heights that can only go in the same two cells of a line claim those cells; nothing else fits there.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Try a height and follow the easier steps. If it leads to a clash, that height is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const bit = (d: number) => 1 << d;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);

export function lines(N: number): number[][] {
  const out: number[][] = [];
  for (let r = 0; r < N; r++) out.push(Array.from({ length: N }, (_, c) => r * N + c));
  for (let c = 0; c < N; c++) out.push(Array.from({ length: N }, (_, r) => r * N + c));
  return out;
}

/** Each row and column with its clue at the start and the end. */
export interface Sight { cells: number[]; a: number; b: number; ka: number; kb: number }
export function sights(p: Towers): Sight[] {
  const N = p.size, out: Sight[] = [];
  for (let r = 0; r < N; r++) out.push({ cells: Array.from({ length: N }, (_, c) => r * N + c), a: p.clues[2 * N + r], b: p.clues[3 * N + r], ka: 2 * N + r, kb: 3 * N + r });
  for (let c = 0; c < N; c++) out.push({ cells: Array.from({ length: N }, (_, r) => r * N + c), a: p.clues[c], b: p.clues[N + c], ka: c, kb: N + c });
  return out;
}

/** The cells a clue looks along, nearest first. */
export function clueCells(N: number, k: number): number[] {
  const side = Math.floor(k / N), j = k % N;
  return Array.from({ length: N }, (_, t) => {
    if (side === 0) return t * N + j;
    if (side === 1) return (N - 1 - t) * N + j;
    if (side === 2) return j * N + t;
    return j * N + (N - 1 - t);
  });
}

export function visible(hs: number[]): number {
  let max = 0, n = 0;
  for (const h of hs) if (h > max) { max = h; n++; }
  return n;
}

export function baseCandidates(p: Towers, v: ArrayLike<number>): Uint16Array {
  const N = p.size, all = (1 << (N + 1)) - 2;
  const c = new Uint16Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = v[i] ? bit(v[i]) : all;
  for (let i = 0; i < N * N; i++) {
    if (!v[i]) continue;
    const r = Math.floor(i / N), col = i % N;
    for (let k = 0; k < N; k++) {
      const a = r * N + k, b = k * N + col;
      if (a !== i) c[a] &= ~bit(v[i]);
      if (b !== i) c[b] &= ~bit(v[i]);
    }
  }
  return c;
}

type Elim = { technique: string; cells: number[] };

/** Limits a clue sets on the cells nearest it. */
function edgeClues(p: Towers, c: Uint16Array): Elim | null {
  const N = p.size;
  for (let k = 0; k < 4 * N; k++) {
    const clue = p.clues[k];
    if (!clue) continue;
    const cells = clueCells(N, k);
    let changed = false;
    cells.forEach((i, t) => {
      let m = c[i];
      if (clue === N) m &= bit(t + 1);
      else if (clue === 1 && t === 0) m &= bit(N);
      else for (let d = N - clue + 2 + t; d <= N; d++) m &= ~bit(d);
      if (m !== c[i]) { c[i] = m; changed = true; }
    });
    if (changed) return { technique: 'edge-clues', cells };
  }
  return null;
}

/**
 * Union of every arrangement of a line that fits its candidates and clues.
 * Returns null if nothing fits.
 */
function lineUnion(N: number, cells: number[], c: Uint16Array, a: number, b: number): Uint16Array | null {
  const out = new Uint16Array(N);
  const seq = new Array(N).fill(0);
  let any = false;
  const rec = (t: number, used: number, max: number, seen: number) => {
    if (a) {
      // Towers taller than the current max that are still to come bound what we can still see.
      let room = 0;
      for (let d = max + 1; d <= N; d++) if (!(used & bit(d))) room++;
      if (seen > a || seen + room < a) return;
    }
    if (t === N) {
      if (b && visible(seq.slice().reverse()) !== b) return;
      any = true;
      for (let k = 0; k < N; k++) out[k] |= bit(seq[k]);
      return;
    }
    let m = c[cells[t]] & ~used;
    while (m) {
      const d = low(m);
      m &= m - 1;
      seq[t] = d;
      rec(t + 1, used | bit(d), Math.max(max, d), seen + (d > max ? 1 : 0));
    }
  };
  rec(0, 0, 0, 0);
  return any ? out : null;
}

function sightlines(p: Towers, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const s of sights(p)) {
    if (!s.a && !s.b) continue;
    if (s.cells.every((i) => pop(c[i]) === 1)) continue;
    const u = lineUnion(N, s.cells, c, s.a, s.b);
    if (!u) { for (const i of s.cells) c[i] = 0; return { technique: 'sightlines', cells: s.cells }; }
    let changed = false;
    s.cells.forEach((i, t) => { const m = c[i] & u[t]; if (m !== c[i]) { c[i] = m; changed = true; } });
    if (changed) return { technique: 'sightlines', cells: s.cells };
  }
  return null;
}

function nakedPairs(p: Towers, c: Uint16Array): Elim | null {
  for (const line of lines(p.size)) {
    for (let x = 0; x < line.length; x++) {
      const m = c[line[x]];
      if (pop(m) !== 2) continue;
      for (let y = x + 1; y < line.length; y++) {
        if (c[line[y]] !== m) continue;
        let changed = false;
        for (const k of line) if (k !== line[x] && k !== line[y] && c[k] & m) { c[k] &= ~m; changed = true; }
        if (changed) return { technique: 'pairs', cells: line };
      }
    }
  }
  return null;
}

function hiddenPairs(p: Towers, c: Uint16Array): Elim | null {
  const N = p.size;
  for (const line of lines(N)) {
    for (let d1 = 1; d1 <= N; d1++) for (let d2 = d1 + 1; d2 <= N; d2++) {
      const s1 = line.filter((k) => c[k] & bit(d1)), s2 = line.filter((k) => c[k] & bit(d2));
      if (s1.length !== 2 || s2.length !== 2 || s1[0] !== s2[0] || s1[1] !== s2[1]) continue;
      const m = bit(d1) | bit(d2);
      let changed = false;
      for (const k of s1) if (c[k] & ~m) { c[k] &= m; changed = true; }
      if (changed) return { technique: 'hidden-pairs', cells: line };
    }
  }
  return null;
}

function settle(p: Towers, c: Uint16Array) {
  const N = p.size;
  let changed = true;
  while (changed) {
    changed = false;
    for (let i = 0; i < N * N; i++) {
      if (pop(c[i]) !== 1) continue;
      const r = Math.floor(i / N), col = i % N;
      for (let k = 0; k < N; k++) {
        for (const j of [r * N + k, k * N + col]) if (j !== i && c[j] & c[i]) { c[j] &= ~c[i]; changed = true; }
      }
    }
  }
}

const ELIMS: [number, (p: Towers, c: Uint16Array) => Elim | null][] = [
  [2, edgeClues], [3, nakedPairs], [3, sightlines], [4, hiddenPairs],
];

function contradiction(p: Towers, c: Uint16Array) {
  for (let i = 0; i < c.length; i++) if (!c[i]) return true;
  for (const line of lines(p.size)) {
    let union = 0;
    for (const k of line) union |= c[k];
    if (pop(union) < p.size) return true;
  }
  return false;
}

function reduce(p: Towers, c: Uint16Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 2000; guard++) {
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

type Place = { i: number; d: number; kind: 'last-digit' | 'only-place'; line?: number[] };
function placements(p: Towers, v: ArrayLike<number>, c: Uint16Array): Place[] {
  const N = p.size;
  const out: Place[] = [];
  const seen = new Set<number>();
  for (let i = 0; i < N * N; i++) if (!v[i] && pop(c[i]) === 1) { out.push({ i, d: low(c[i]), kind: 'last-digit' }); seen.add(i); }
  for (const line of lines(N)) {
    for (let d = 1; d <= N; d++) {
      if (line.some((k) => v[k] === d)) continue;
      const spots = line.filter((k) => !v[k] && c[k] & bit(d));
      if (spots.length === 1 && !seen.has(spots[0])) { out.push({ i: spots[0], d, kind: 'only-place', line }); seen.add(spots[0]); }
    }
  }
  return out;
}

function rowCol(N: number, i: number) {
  const r = Math.floor(i / N), col = i % N;
  const out: number[] = [];
  for (let k = 0; k < N; k++) { out.push(r * N + k); if (k !== r) out.push(k * N + col); }
  return out;
}

function whatIf(p: Towers, v: ArrayLike<number>, c: Uint16Array): boolean {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let d = 1; d <= N; d++) {
      if (!(c[i] & bit(d))) continue;
      const t = c.slice();
      t[i] = bit(d);
      for (let k = 0; k < 4; k++) { settle(p, t); reduce(p, t, 3, new Set()); }
      settle(p, t);
      if (contradiction(p, t)) { c[i] &= ~bit(d); return true; }
    }
  }
  return false;
}

/** Every placement available now, found with the easiest technique that gets there. */
export function deductions(p: Towers, v: ArrayLike<number>): Deduction[] {
  const N = p.size;
  const c = baseCandidates(p, v);
  const used = new Set<string>();
  for (let tier = 1; tier <= 5; tier++) {
    if (tier >= 2) { reduce(p, c, Math.min(tier, 4), used); settle(p, c); reduce(p, c, Math.min(tier, 4), used); }
    if (tier === 5) {
      let guard = 0;
      while (!placements(p, v, c).length && guard++ < N * N * N && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 4, used); }
    }
    const pl = placements(p, v, c);
    if (pl.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0];
      return pl.map((x) => ({
        technique: hardest && TIER[hardest] > 1 ? hardest : x.kind,
        set: [{ i: x.i, v: x.d }],
        focus: x.line ?? rowCol(N, x.i),
      }));
    }
  }
  return [];
}

export function grade(p: Towers): { tier: number; steps: number } {
  const v = p.givens.slice();
  let tier = 1, steps = 0;
  while (v.some((x) => !x)) {
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
    if (steps > 400) return { tier: 0, steps };
  }
  return { tier, steps };
}

export function countSolutions(p: Towers, limit = 2): number {
  const N = p.size;
  let found = 0;
  const rec = (c: Uint16Array) => {
    if (found >= limit) return;
    for (let k = 0; k < 3; k++) { settle(p, c); if (!edgeClues(p, c) && !sightlines(p, c)) break; }
    settle(p, c);
    if (contradiction(p, c)) return;
    let best = -1, bc = 99;
    for (let i = 0; i < N * N; i++) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) {
      const v = Array.from(c, low);
      if (satisfies(p, v)) found++;
      return;
    }
    for (let d = 1; d <= N; d++) {
      if (!(c[best] & bit(d))) continue;
      const t = c.slice();
      t[best] = bit(d);
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(baseCandidates(p, p.givens));
  return found;
}

export function clueOf(N: number, v: ArrayLike<number>, k: number) {
  return visible(clueCells(N, k).map((i) => v[i]));
}

export function satisfies(p: Towers, v: ArrayLike<number>): boolean {
  const N = p.size;
  for (const line of lines(N)) {
    const s = new Set(line.map((k) => v[k]));
    if (s.size !== N || s.has(0)) return false;
  }
  for (let k = 0; k < 4 * N; k++) if (p.clues[k] && clueOf(N, v, k) !== p.clues[k]) return false;
  return true;
}
