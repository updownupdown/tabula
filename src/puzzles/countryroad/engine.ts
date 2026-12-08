/**
 * Country Road: draw one closed loop through the centres of the cells. It
 * visits every region exactly once (in one stretch). A number in a region
 * says how many of its cells the loop passes through. Two cells side by side
 * in different regions can't both be left out.
 *
 * Edges join cell centres and follow Loop's numbering on a grid of
 * (rows − 1) × (cols − 1) faces, so dot v is cell v. Edge values: 0 unknown,
 * 1 line, 2 crossed out.
 */
import type { Deduction, Technique } from '../kit';
import { load as loopLoad, Loop } from '../loop/engine';

export interface CountryRoadData {
  rows: number;
  cols: number;
  /** Region of each cell. */
  region: number[];
  /** One per region: how many of its cells the loop visits, or -1. */
  nums: number[];
}
export interface CountryRoad extends Loop {
  data: CountryRoadData;
  R: number;
  C: number;
  region: number[];
  nums: number[];
  regions: number[][];
  /** Edges leaving each region (one end inside, one outside). */
  border: number[][];
  /** Pairs of side-by-side cells in different regions. */
  pairs: [number, number][];
}

export function load(d: CountryRoadData): CountryRoad {
  const g = loopLoad({ rows: d.rows - 1, cols: d.cols - 1, clues: new Array((d.rows - 1) * (d.cols - 1)).fill(-1) });
  const n = d.nums.length;
  const regions: number[][] = Array.from({ length: n }, () => []);
  d.region.forEach((k, i) => regions[k].push(i));
  const border: number[][] = Array.from({ length: n }, () => []);
  const pairs: [number, number][] = [];
  g.edgeVerts.forEach(([a, b], e) => {
    if (d.region[a] !== d.region[b]) { border[d.region[a]].push(e); border[d.region[b]].push(e); pairs.push([a, b]); }
  });
  return { ...g, data: d, R: d.rows, C: d.cols, region: d.region, nums: d.nums, regions, border, pairs };
}

export const TECHNIQUES: Technique[] = [
  { id: 'dots', name: 'Dead ends', tier: 1, summary: 'The loop enters and leaves every cell it visits. A cell with two lines is closed to the rest; a line with only one way to go must go that way.' },
  { id: 'crossings', name: 'In and out once', tier: 1, summary: 'The loop crosses into each region once and out once, so exactly two lines cross its border. Once two do, the rest are crossed out.' },
  { id: 'neighbours', name: 'No empty neighbours', tier: 1, summary: 'A cell the loop skips forces its neighbours in other regions onto the loop.' },
  { id: 'count', name: 'Count the cells', tier: 1, summary: 'A region whose number is reached keeps the loop out of its other cells. One with just enough cells left uses them all.' },
  { id: 'one-loop', name: 'One loop only', tier: 2, summary: 'A line that would close a small loop while other lines or regions are left out can’t be drawn.' },
  { id: 'short-try', name: 'Quick check', tier: 3, summary: 'Suppose a line is there and follow the simple rules a few steps. If a cell or region breaks at once, it’s crossed out (and the other way round).' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Suppose a line is there and follow every rule as far as it goes. If the loop splits or a region breaks, it’s crossed out (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type S = Uint8Array;
const on = (p: CountryRoad, s: S, v: number) => p.vertEdges[v].filter((e) => s[e] === 1).length;
const open = (p: CountryRoad, s: S, v: number) => p.vertEdges[v].filter((e) => !s[e]).length;

function dots(p: CountryRoad, s: S): number {
  let n = 0;
  for (let v = 0; v < p.vertEdges.length; v++) {
    const es = p.vertEdges[v], a = on(p, s, v), o = open(p, s, v);
    if (a > 2 || (a === 1 && !o)) return -1;
    if (!o) continue;
    if (a === 2 || (a === 0 && o === 1)) { for (const e of es) if (!s[e]) { s[e] = 2; n++; } }
    else if (a === 1 && o === 1) { for (const e of es) if (!s[e]) { s[e] = 1; n++; } }
  }
  return n;
}

function crossings(p: CountryRoad, s: S): number {
  let n = 0;
  for (const b of p.border) {
    const a = b.filter((e) => s[e] === 1).length, o = b.filter((e) => !s[e]).length;
    if (a > 2 || a + o < 2) return -1;
    if (!o) continue;
    if (a === 2) { for (const e of b) if (!s[e]) { s[e] = 2; n++; } }
    else if (a + o === 2) { for (const e of b) if (!s[e]) { s[e] = 1; n++; } }
  }
  return n;
}

/** Cell left out: every edge crossed. */
const empty = (p: CountryRoad, s: S, v: number) => p.vertEdges[v].every((e) => s[e] === 2);
/** Make cell v visited: if only two edges are left, draw them. */
function mustVisit(p: CountryRoad, s: S, v: number): number {
  const a = on(p, s, v), o = open(p, s, v);
  if (a + o < 2) return -1;
  if (a < 2 && a + o === 2) { let n = 0; for (const e of p.vertEdges[v]) if (!s[e]) { s[e] = 1; n++; } return n; }
  return 0;
}
/** Leave cell v out: cross its open edges. */
function mustSkip(p: CountryRoad, s: S, v: number): number {
  if (on(p, s, v)) return -1;
  let n = 0;
  for (const e of p.vertEdges[v]) if (!s[e]) { s[e] = 2; n++; }
  return n;
}

function neighbours(p: CountryRoad, s: S): number {
  for (const [a, b] of p.pairs) {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!empty(p, s, x)) continue;
      const r = mustVisit(p, s, y);
      if (r) return r;
    }
  }
  return 0;
}

function count(p: CountryRoad, s: S): number {
  for (let k = 0; k < p.nums.length; k++) {
    const want = p.nums[k];
    if (want < 0) continue;
    const cells = p.regions[k];
    const visited = cells.filter((v) => on(p, s, v) > 0), maybe = cells.filter((v) => on(p, s, v) === 0 && on(p, s, v) + open(p, s, v) >= 2);
    if (visited.length > want || visited.length + maybe.length < want) return -1;
    if (visited.length === want) { for (const v of maybe) { const r = mustSkip(p, s, v); if (r) return r; } }
    else if (visited.length + maybe.length === want) { for (const v of maybe) { const r = mustVisit(p, s, v); if (r) return r; } }
  }
  return 0;
}

function chainEnd(p: CountryRoad, s: S, start: number, firstEdge: number): { end: number; len: number } {
  let vtx = start, e = firstEdge, len = 0;
  for (let guard = 0; guard < p.nE; guard++) {
    len++;
    const [a, b] = p.edgeVerts[e];
    vtx = a === vtx ? b : a;
    if (vtx === start) return { end: -1, len };
    const next = p.vertEdges[vtx].find((x) => x !== e && s[x] === 1);
    if (next === undefined) return { end: vtx, len };
    e = next;
  }
  return { end: -1, len };
}

function oneLoop(p: CountryRoad, s: S): number {
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
  let n = 0;
  for (let e = 0; e < p.nE; e++) {
    if (s[e]) continue;
    const [a, b] = p.edgeVerts[e];
    const fromA = p.vertEdges[a].find((x) => s[x] === 1);
    if (fromA === undefined) continue;
    const { end, len } = chainEnd(p, s, a, fromA);
    if (end !== b) continue;
    if (len < total) { s[e] = 2; n++; continue; }
    const t = Uint8Array.from(s, (x) => (x === 1 ? 1 : 2));
    t[e] = 1;
    if (!isSolved(p, t)) { s[e] = 2; n++; }
  }
  return n;
}

export function reduce(p: CountryRoad, s: S, maxTier: number, used?: Set<string>): boolean {
  for (let guard = 0; guard < 3000; guard++) {
    const a = dots(p, s);
    if (a < 0) return false;
    if (a) { used?.add('dots'); continue; }
    const b = crossings(p, s);
    if (b < 0) return false;
    if (b) { used?.add('crossings'); continue; }
    {
      const c = neighbours(p, s);
      if (c < 0) return false;
      if (c) { used?.add('neighbours'); continue; }
      const d = count(p, s);
      if (d < 0) return false;
      if (d) { used?.add('count'); continue; }
    }
    if (maxTier >= 2 && oneLoop(p, s)) { used?.add('one-loop'); continue; }
    return true;
  }
  return true;
}

/** No closed loop that leaves lines out; a finished loop must pass every check. */
function consistent(p: CountryRoad, s: S): boolean {
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
  for (let e = 0; e < p.nE; e++) {
    if (s[e] !== 1) continue;
    const { end, len } = chainEnd(p, s, p.edgeVerts[e][0], e);
    if (end === -1) return len === total && isSolved(p, Uint8Array.from(s, (x) => (x === 1 ? 1 : 2)));
    break;
  }
  return true;
}

function whatIf(p: CountryRoad, s: S, depth: number): boolean {
  for (let e = 0; e < p.nE; e++) {
    if (s[e]) continue;
    for (const guess of [1, 2]) {
      const t = s.slice();
      t[e] = guess;
      if (!reduce(p, t, depth) || !consistent(p, t)) { s[e] = 3 - guess; return true; }
    }
  }
  return false;
}

const changed = (s: S, v: ArrayLike<number>) => { const out: number[] = []; for (let e = 0; e < s.length; e++) if (s[e] && !v[e]) out.push(e); return out; };

export function deductions(p: CountryRoad, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  for (let tier = 1; tier <= maxTier; tier++) {
    const s = Uint8Array.from(v);
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(tier, 2), used)) return [];
    if (tier >= 3) {
      let guard = 0;
      // Quick check: the guess only follows the first-tier rules. What if: it follows everything.
      while (!changed(s, v).length && guard++ < 300 && whatIf(p, s, tier === 3 ? 1 : 2)) { used.add(tier === 3 ? 'short-try' : 'what-if'); if (!reduce(p, s, 2, used)) return []; }
    }
    const ch = changed(s, v);
    if (ch.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'dots';
      const groups = new Map<number, number[]>();
      for (const e of ch) { const d = p.edgeVerts[e][0]; groups.set(d, [...(groups.get(d) ?? []), e]); }
      return [...groups.values()].map((es) => ({ technique: hardest, set: es.map((e) => ({ i: e, v: s[e] })), focus: es }));
    }
  }
  return [];
}

export function isSolved(p: CountryRoad, lines: ArrayLike<number>): boolean {
  const s = Uint8Array.from(lines, (x) => (x === 1 ? 1 : 2));
  for (let v = 0; v < p.vertEdges.length; v++) { const a = on(p, s, v); if (a !== 0 && a !== 2) return false; }
  for (const b of p.border) if (b.filter((e) => s[e] === 1).length !== 2) return false;
  for (let k = 0; k < p.nums.length; k++) if (p.nums[k] >= 0 && p.regions[k].filter((v) => on(p, s, v)).length !== p.nums[k]) return false;
  for (const [a, b] of p.pairs) if (!on(p, s, a) && !on(p, s, b)) return false;
  const first = s.indexOf(1);
  if (first < 0) return false;
  const { end, len } = chainEnd(p, s, p.edgeVerts[first][0], first);
  return end === -1 && len === s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
}

export function grade(p: CountryRoad, maxTier = 4): { tier: number; steps: number } {
  const v = new Uint8Array(p.nE);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 800; guard++) {
    if (v.every((x) => x)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Returns -1 when the search runs past its node budget. */
export function countSolutions(p: CountryRoad, limit = 2, budget = Infinity, out?: Uint8Array[]): number {
  let nodes = 0, found = 0;
  const rec = (s: S) => {
    if (found >= limit) return;
    if (++nodes > budget) { found = limit + 1; return; }
    if (!reduce(p, s, 2) || !consistent(p, s)) return;
    let e = -1;
    for (let v = 0; v < p.vertEdges.length && e < 0; v++) if (on(p, s, v) === 1) e = p.vertEdges[v].find((x) => !s[x]) ?? -1;
    if (e < 0) e = s.indexOf(0);
    if (e < 0) { if (isSolved(p, s)) { found++; out?.push(s.slice()); } return; }
    for (const g of [1, 2]) {
      const t = s.slice();
      t[e] = g;
      rec(t);
      if (found >= limit) return;
    }
  };
  rec(new Uint8Array(p.nE));
  return found > limit ? -1 : found;
}
