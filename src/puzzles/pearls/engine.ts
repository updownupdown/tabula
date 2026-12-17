/**
 * Pearls: draw one closed loop through the centres of the cells, moving
 * straight between neighbours. It must pass through every pearl.
 *  - White pearl: the loop goes straight through, and turns in the cell just
 *    before or just after (or both).
 *  - Black pearl: the loop turns on it, and goes straight through the next
 *    cell on both sides.
 *
 * The board is a dot grid of size × size (dots = cell centres). Edge numbering
 * follows Loop: horizontal edges first, then vertical. Edge values: 0 unknown,
 * 1 line, 2 crossed out.
 */
import type { Deduction, Technique } from '../kit';
import { load as loopLoad, Loop } from '../loop/engine';

export const WHITE = 1, BLACK = 2;
export interface PearlsData { size: number; pearls: number[] }
export interface Pearls extends PearlsData, Loop {
  /** Edge from dot v going up, right, down, left (-1 off the board). */
  dir: number[][];
  /** Requirements for each pearl's possible shapes: [edge, value] lists. */
  shapes: [number, number][][][];
}

export function load(d: PearlsData): Pearls {
  const N = d.size, R = N - 1, C = N - 1;
  const g = loopLoad({ rows: R, cols: C, clues: new Array(R * C).fill(-1) });
  const H = (R + 1) * C;
  const edge = (r: number, c: number, k: number) => {
    if (r < 0 || c < 0 || r > R || c > C) return -1;
    if (k === 0) return r > 0 ? H + (r - 1) * (C + 1) + c : -1;
    if (k === 1) return c < C ? r * C + c : -1;
    if (k === 2) return r < R ? H + r * (C + 1) + c : -1;
    return c > 0 ? r * C + c - 1 : -1;
  };
  const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];
  const dir = Array.from({ length: N * N }, (_, v) => [0, 1, 2, 3].map((k) => edge(Math.floor(v / N), v % N, k)));
  const shapes: [number, number][][][] = d.pearls.map((t, v) => {
    if (!t) return [];
    const r = Math.floor(v / N), c = v % N;
    const out: [number, number][][] = [];
    if (t === WHITE) {
      for (const [a, b] of [[1, 3], [0, 2]]) {
        const base: [number, number][] = [[dir[v][a], 1], [dir[v][b], 1], [dir[v][(a + 1) % 4], 2], [dir[v][(b + 1) % 4], 2]];
        // Turn at one end: the line doesn't carry on straight past that neighbour.
        out.push([...base, [edge(r + DR[a], c + DC[a], a), 2]]);
        out.push([...base, [edge(r + DR[b], c + DC[b], b), 2]]);
      }
    } else {
      for (const a of [0, 2]) for (const b of [1, 3]) {
        const req: [number, number][] = [];
        for (const k of [0, 1, 2, 3]) req.push([dir[v][k], k === a || k === b ? 1 : 2]);
        req.push([edge(r + DR[a], c + DC[a], a), 1], [edge(r + DR[b], c + DC[b], b), 1]);
        out.push(req);
      }
    }
    return out;
  });
  return { ...d, ...g, dir, shapes };
}

export const TECHNIQUES: Technique[] = [
  { id: 'dots', name: 'Dead ends', tier: 1, summary: 'The loop enters and leaves every dot it visits. A dot with two lines is closed to the rest; a line with only one way to go must go that way.' },
  { id: 'pearls', name: 'Pearl shapes', tier: 1, summary: 'A pearl can only sit in a few ways. A black pearl next to the edge must turn away from it; a white pearl by the edge runs along it.' },
  { id: 'one-loop', name: 'One loop only', tier: 2, summary: 'A line that would close a small loop while other lines or pearls are left out can’t be drawn. Dots walled off from every line and pearl stay empty.' },
  { id: 'look-ahead', name: 'Look one step on', tier: 3, summary: 'Try each way a pearl can sit and follow the simple steps. A way that breaks a rule is out; whatever every surviving way agrees on is certain.' },
  { id: 'short-chain', name: 'Short chain', tier: 4, summary: 'Suppose a line is there (or not) and take two easy steps. If a pearl already breaks or the loop already splits, it goes the other way. A short chain you can follow in your head.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a line is there and follow the easier steps. If a pearl breaks or the loop splits, it’s crossed out (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type S = Uint8Array;

function dots(p: Pearls, s: S): number {
  let n = 0;
  for (let v = 0; v < p.vertEdges.length; v++) {
    const es = p.vertEdges[v];
    let on = 0, open = 0;
    for (const e of es) { if (s[e] === 1) on++; else if (!s[e]) open++; }
    if (on > 2 || (on === 1 && !open) || (p.pearls[v] && on + open < 2)) return -1;
    if (!open) continue;
    if (on === 2 || (on === 0 && open === 1 && !p.pearls[v])) { for (const e of es) if (!s[e]) { s[e] = 2; n++; } }
    else if ((on === 1 && open === 1) || (p.pearls[v] && on + open === 2)) { for (const e of es) if (!s[e]) { s[e] = 1; n++; } }
  }
  return n;
}

const fits = (s: S, req: [number, number][]) => req.every(([e, v]) => (e < 0 ? v === 2 : !s[e] || s[e] === v));

/** Place this shape and follow the simple rules: does anything break? */
function legalAround(p: Pearls, s: S, req: [number, number][]): boolean {
  const t = s.slice();
  for (const [e, v] of req) if (e >= 0) t[e] = v;
  for (let guard = 0; guard < 200; guard++) {
    const a = dots(p, t);
    if (a < 0) return false;
    if (a) continue;
    const b = pearlStep(p, t, false);
    if (b < 0) return false;
    if (!b) break;
  }
  return consistent(p, t);
}

/** Keep what every still-possible shape of a pearl agrees on. */
function pearlStep(p: Pearls, s: S, deep: boolean): number {
  let n = 0;
  for (let v = 0; v < p.shapes.length; v++) {
    const sh = p.shapes[v];
    if (!sh.length) continue;
    const ok = sh.filter((q) => fits(s, q) && (!deep || legalAround(p, s, q)));
    if (!ok.length) return -1;
    const agreed = new Map<number, number>();
    ok[0].forEach(([e, val]) => { if (e >= 0) agreed.set(e, val); });
    for (const q of ok.slice(1)) {
      const m = new Map(q.filter(([e]) => e >= 0));
      for (const [e, val] of agreed) if (m.get(e) !== val) agreed.delete(e);
    }
    for (const [e, val] of agreed) if (!s[e]) { s[e] = val; n++; }
  }
  return n;
}

function chainEnd(p: Pearls, s: S, start: number, firstEdge: number): { end: number; len: number } {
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

/** Dots cut off from every line and pearl can't be on the loop: cross their sides. */
function cutOff(p: Pearls, s: S): number {
  const V = p.vertEdges.length, comp = new Int32Array(V).fill(-1);
  const live: boolean[] = [];
  let k = 0;
  for (let v0 = 0; v0 < V; v0++) {
    if (comp[v0] >= 0) continue;
    let alive = false;
    const stack = [v0];
    comp[v0] = k;
    while (stack.length) {
      const v = stack.pop()!;
      if (p.pearls[v]) alive = true;
      for (const e of p.vertEdges[v]) {
        if (s[e] === 2) continue;
        if (s[e] === 1) alive = true;
        const [a, b] = p.edgeVerts[e], w = a === v ? b : a;
        if (comp[w] < 0) { comp[w] = k; stack.push(w); }
      }
    }
    live.push(alive);
    k++;
  }
  if (!live.some(Boolean)) return 0;
  let n = 0;
  for (let e = 0; e < p.nE; e++) if (!s[e] && !live[comp[p.edgeVerts[e][0]]]) { s[e] = 2; n++; }
  return n;
}

function oneLoop(p: Pearls, s: S): number {
  let n = cutOff(p, s);
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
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

export function reduce(p: Pearls, s: S, maxTier: number, used?: Set<string>, limit = 2000): boolean {
  for (let guard = 0; guard < limit; guard++) {
    const a = dots(p, s);
    if (a < 0) return false;
    if (a) { used?.add('dots'); continue; }
    const b = pearlStep(p, s, false);
    if (b < 0) return false;
    if (b) { used?.add('pearls'); continue; }
    if (maxTier >= 2 && oneLoop(p, s)) { used?.add('one-loop'); continue; }
    if (maxTier >= 3) {
      const c = pearlStep(p, s, true);
      if (c < 0) return false;
      if (c) { used?.add('look-ahead'); continue; }
    }
    return true;
  }
  return true;
}

function consistent(p: Pearls, s: S): boolean {
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
  for (let e = 0; e < p.nE; e++) {
    if (s[e] !== 1) continue;
    const { end, len } = chainEnd(p, s, p.edgeVerts[e][0], e);
    if (end === -1) {
      if (len < total) return false;
      // A closed loop holding every line: every pearl must be on it.
      for (let v = 0; v < p.pearls.length; v++) if (p.pearls[v] && !p.vertEdges[v].some((x) => s[x] === 1)) return false;
      return true;
    }
  }
  return true;
}

function shortChain(p: Pearls, s: S): boolean {
  for (let e = 0; e < p.nE; e++) {
    if (s[e]) continue;
    for (const guess of [1, 2]) {
      const t = s.slice();
      t[e] = guess;
      if (!reduce(p, t, 3, undefined, 2) || !consistent(p, t)) { s[e] = 3 - guess; return true; }
    }
  }
  return false;
}

function whatIf(p: Pearls, s: S): boolean {
  for (let e = 0; e < p.nE; e++) {
    if (s[e]) continue;
    for (const guess of [1, 2]) {
      const t = s.slice();
      t[e] = guess;
      if (!reduce(p, t, 3) || !consistent(p, t)) { s[e] = 3 - guess; return true; }
    }
  }
  return false;
}

const changed = (s: S, v: ArrayLike<number>) => { const out: number[] = []; for (let e = 0; e < s.length; e++) if (s[e] && !v[e]) out.push(e); return out; };

export function deductions(p: Pearls, v: ArrayLike<number>): Deduction[] {
  for (let tier = 1; tier <= 5; tier++) {
    const s = Uint8Array.from(v);
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(tier, 3), used)) return [];
    if (tier === 4) {
      let guard = 0;
      while (!changed(s, v).length && guard++ < 200 && shortChain(p, s)) { used.add('short-chain'); if (!reduce(p, s, 3, used)) return []; }
    }
    if (tier === 5) {
      let guard = 0;
      while (!changed(s, v).length && guard++ < 200 && whatIf(p, s)) { used.add('what-if'); if (!reduce(p, s, 3, used)) return []; }
    }
    const ch = changed(s, v);
    if (ch.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'dots';
      // One hint per dot, so it points at one spot.
      const groups = new Map<number, number[]>();
      for (const e of ch) { const d = p.edgeVerts[e][0]; groups.set(d, [...(groups.get(d) ?? []), e]); }
      return [...groups.values()].map((es) => ({ technique: hardest, set: es.map((e) => ({ i: e, v: s[e] })), focus: es }));
    }
  }
  return [];
}

export function isSolved(p: Pearls, lines: ArrayLike<number>): boolean {
  const s = Uint8Array.from(lines, (x) => (x === 1 ? 1 : 2));
  for (const es of p.vertEdges) { const on = es.filter((e) => s[e] === 1).length; if (on !== 0 && on !== 2) return false; }
  for (let v = 0; v < p.shapes.length; v++) if (p.shapes[v].length && !p.shapes[v].some((q) => q.every(([e, val]) => (e < 0 ? val === 2 : s[e] === val)))) return false;
  const first = s.indexOf(1);
  if (first < 0) return false;
  const { end, len } = chainEnd(p, s, p.edgeVerts[first][0], first);
  return end === -1 && len === s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
}

export function grade(p: Pearls): { tier: number; steps: number } {
  const v = new Uint8Array(p.nE);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 600; guard++) {
    if (v.every((x) => x)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const x of d.set) v[x.i] = x.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Returns -1 when the search runs past its node budget. */
export function countSolutions(p: Pearls, limit = 2, budget = Infinity, out?: Uint8Array[]): number {
  let nodes = 0, found = 0;
  const rec = (s: S) => {
    if (found >= limit) return;
    if (++nodes > budget) { found = limit + 1; return; }
    if (!reduce(p, s, 3) || !consistent(p, s)) return;
    // Branch next to a line end when there is one: it keeps the search tight.
    let e = -1;
    for (let v = 0; v < p.vertEdges.length && e < 0; v++) {
      const es = p.vertEdges[v];
      if (es.filter((x) => s[x] === 1).length === 1) e = es.find((x) => !s[x]) ?? -1;
    }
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

/**
 * Dots whose drawn lines already break a simple local rule, judged from the
 * lines alone (never the answer): a dot with three or more lines, a white
 * pearl that turns or runs straight on both sides, a black pearl that goes
 * straight or whose leg turns or stops at the board's edge one step out.
 */
export function brokenDots(p: Pearls, s: S): Set<number> {
  const N = p.size, out = new Set<number>();
  const step = [-N, 1, N, -1];
  const line = (e: number) => e >= 0 && s[e] === 1;
  for (let v = 0; v < p.dir.length; v++) {
    const on = [0, 1, 2, 3].filter((k) => line(p.dir[v][k]));
    if (on.length > 2) { out.add(v); continue; }
    const t = p.pearls[v];
    if (!t || !on.length) continue;
    const has = (k: number) => on.includes(k);
    if (t === WHITE) {
      if (on.some((k) => has((k + 1) % 4))) out.add(v);
      else if (on.some((k) => p.dir[v][(k + 2) % 4] < 0)) out.add(v);
      else if (on.length === 2 && on.every((k) => line(p.dir[v + step[k]][k]))) out.add(v);
    } else {
      if (on.some((k) => has((k + 2) % 4))) out.add(v);
      else if (on.some((k) => {
        const u = v + step[k];
        return p.dir[u][k] < 0 || line(p.dir[u][(k + 1) % 4]) || line(p.dir[u][(k + 3) % 4]);
      })) out.add(v);
    }
  }
  return out;
}
