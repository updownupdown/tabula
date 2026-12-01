/**
 * Loop: draw one closed loop along the grid lines. A number in a cell says how
 * many of its four sides the loop uses. The loop never crosses or branches.
 *
 * Edge numbering: horizontal edges first, (rows + 1) × cols of them, row by
 * row; then vertical edges, rows × (cols + 1). Edge values: 0 unknown, 1 line,
 * 2 crossed out.
 */
import type { Deduction, Technique } from '../kit';

export interface LoopData {
  rows: number;
  cols: number;
  /** One per cell: 0-3, or -1 for no clue. */
  clues: number[];
}

export interface Loop extends LoopData {
  nE: number;
  /** The four edges of each cell: top, bottom, left, right. */
  cellEdges: number[][];
  /** Edges meeting at each vertex ((rows + 1) × (cols + 1)). */
  vertEdges: number[][];
  /** The two vertices of each edge. */
  edgeVerts: [number, number][];
  /** Cells on either side of each edge (-1 outside). */
  edgeCells: [number, number][];
}

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Count the sides', tier: 1, summary: 'A cell that has all its lines gets crosses on its other sides; one that needs every side it has left gets lines. A 0 is crossed all round.' },
  { id: 'corners', name: 'Dead ends', tier: 1, summary: 'The loop passes through a dot with exactly two lines or none. A dot with one line and one way out must continue that way; a dot with two lines is closed to the rest.' },
  { id: 'patterns', name: 'Corner patterns', tier: 2, summary: 'Look at a cell together with its corners: a 3 in a corner, two 3s side by side, a 1 where the loop can’t turn. Each fixes sides you can’t see from the number alone.' },
  { id: 'one-loop', name: 'One loop only', tier: 3, summary: 'A line that would close a small loop while other lines are still loose can’t be drawn.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a side is a line and follow the easy steps. If a number breaks or the loop splits, it’s crossed out (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

export function load(d: LoopData): Loop {
  const { rows: R, cols: C } = d;
  const H = (R + 1) * C;
  const nE = H + R * (C + 1);
  const h = (r: number, c: number) => r * C + c;
  const v = (r: number, c: number) => H + r * (C + 1) + c;
  const V = (r: number, c: number) => r * (C + 1) + c;
  const cellEdges: number[][] = [];
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) cellEdges.push([h(r, c), h(r + 1, c), v(r, c), v(r, c + 1)]);
  const edgeVerts: [number, number][] = new Array(nE);
  const edgeCells: [number, number][] = new Array(nE);
  for (let r = 0; r <= R; r++) for (let c = 0; c < C; c++) {
    edgeVerts[h(r, c)] = [V(r, c), V(r, c + 1)];
    edgeCells[h(r, c)] = [r > 0 ? (r - 1) * C + c : -1, r < R ? r * C + c : -1];
  }
  for (let r = 0; r < R; r++) for (let c = 0; c <= C; c++) {
    edgeVerts[v(r, c)] = [V(r, c), V(r + 1, c)];
    edgeCells[v(r, c)] = [c > 0 ? r * C + c - 1 : -1, c < C ? r * C + c : -1];
  }
  const vertEdges: number[][] = Array.from({ length: (R + 1) * (C + 1) }, () => []);
  edgeVerts.forEach(([a, b], e) => { vertEdges[a].push(e); vertEdges[b].push(e); });
  return { ...d, nE, cellEdges, vertEdges, edgeVerts, edgeCells };
}

type S = Uint8Array;

/** Tier 1 rules. Returns -1 on contradiction, else how many edges changed. */
function basic(p: Loop, s: S, used?: Set<string>): number {
  let n = 0;
  for (let k = 0; k < p.cellEdges.length; k++) {
    const clue = p.clues[k];
    if (clue < 0) continue;
    const es = p.cellEdges[k];
    let on = 0, open = 0;
    for (const e of es) { if (s[e] === 1) on++; else if (!s[e]) open++; }
    if (on > clue || on + open < clue) return -1;
    if (!open) continue;
    if (on === clue) { for (const e of es) if (!s[e]) { s[e] = 2; n++; } used?.add('count'); }
    else if (on + open === clue) { for (const e of es) if (!s[e]) { s[e] = 1; n++; } used?.add('count'); }
  }
  for (const es of p.vertEdges) {
    let on = 0, open = 0;
    for (const e of es) { if (s[e] === 1) on++; else if (!s[e]) open++; }
    if (on > 2 || (on === 1 && !open)) return -1;
    if (!open) continue;
    if (on === 2 || (on === 0 && open === 1)) { for (const e of es) if (!s[e]) { s[e] = 2; n++; } used?.add('corners'); }
    else if (on === 1 && open === 1) { for (const e of es) if (!s[e]) { s[e] = 1; n++; } used?.add('corners'); }
  }
  return n;
}

/**
 * Corner patterns, done generally: for each clued cell, list every way to
 * draw its four sides that keeps all four of its corner dots legal, and keep
 * what all of them agree on.
 */
function patterns(p: Loop, s: S): number {
  let n = 0;
  const { cols: C } = p;
  for (let k = 0; k < p.cellEdges.length; k++) {
    const clue = p.clues[k];
    if (clue < 0) continue;
    const es = p.cellEdges[k];
    if (es.every((e) => s[e])) continue;
    const r = Math.floor(k / C), c = k % C;
    const corners = [r * (C + 1) + c, r * (C + 1) + c + 1, (r + 1) * (C + 1) + c, (r + 1) * (C + 1) + c + 1];
    let mustOn = 0b1111, mustOff = 0b1111, any = false;
    for (let m = 0; m < 16; m++) {
      let bits = 0, okay = true;
      for (let j = 0; j < 4; j++) {
        const on = (m >> j) & 1;
        if (on) bits++;
        if ((s[es[j]] === 1 && !on) || (s[es[j]] === 2 && on)) { okay = false; break; }
      }
      if (!okay || bits !== clue) continue;
      // Each corner: lines from this cell plus fixed lines elsewhere, with room for the rest.
      for (const vtx of corners) {
        let on = 0, open = 0;
        for (const e of p.vertEdges[vtx]) {
          const j = es.indexOf(e);
          if (j >= 0) { if ((m >> j) & 1) on++; }
          else if (s[e] === 1) on++;
          else if (!s[e]) open++;
        }
        if (on > 2 || (on === 1 && !open)) { okay = false; break; }
      }
      if (!okay) continue;
      any = true;
      mustOn &= m;
      mustOff &= ~m;
    }
    if (!any) return -1;
    for (let j = 0; j < 4; j++) {
      if (s[es[j]]) continue;
      if ((mustOn >> j) & 1) { s[es[j]] = 1; n++; } else if ((mustOff >> j) & 1) { s[es[j]] = 2; n++; }
    }
  }
  return n;
}

/** Follow lines from a vertex; returns the vertex at the other end of the chain (or -1 if it closes). */
function chainEnd(p: Loop, s: S, start: number, firstEdge: number): { end: number; len: number } {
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

/** An open edge joining the two ends of one chain closes a loop: only allowed if it finishes the puzzle. */
function oneLoop(p: Loop, s: S): number {
  let n = 0;
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
  for (let e = 0; e < p.nE; e++) {
    if (s[e]) continue;
    const [a, b] = p.edgeVerts[e];
    const fromA = p.vertEdges[a].find((x) => s[x] === 1);
    if (fromA === undefined) continue;
    const { end, len } = chainEnd(p, s, a, fromA);
    if (end !== b) continue;
    // Closing here: legal only if this chain is every line and all clues end up satisfied.
    if (len < total) { s[e] = 2; n++; continue; }
    const t = s.slice();
    t[e] = 1;
    for (let k = 0; k < p.clues.length; k++) {
      if (p.clues[k] < 0) continue;
      if (p.cellEdges[k].filter((x) => t[x] === 1).length !== p.clues[k]) { s[e] = 2; n++; break; }
    }
  }
  return n;
}

function reduce(p: Loop, s: S, maxTier: number, used?: Set<string>): boolean {
  for (let guard = 0; guard < 1000; guard++) {
    const b = basic(p, s, used);
    if (b < 0) return false;
    if (b) continue;
    if (maxTier >= 2) {
      const q = patterns(p, s);
      if (q < 0) return false;
      if (q) { used?.add('patterns'); continue; }
    }
    if (maxTier >= 3) {
      const o = oneLoop(p, s);
      if (o) { used?.add('one-loop'); continue; }
    }
    return true;
  }
  return true;
}

function whatIf(p: Loop, s: S): boolean {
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

/** No closed sub-loop unless it's the whole answer. */
function consistent(p: Loop, s: S): boolean {
  const seen = new Uint8Array(p.nE);
  const total = s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
  for (let e = 0; e < p.nE; e++) {
    if (s[e] !== 1 || seen[e]) continue;
    const [a] = p.edgeVerts[e];
    const { end, len } = chainEnd(p, s, a, e);
    if (end === -1 && len < total) return false;
    // mark this chain
    let vtx = a, x = e;
    for (let g = 0; g < len; g++) {
      seen[x] = 1;
      const [u, w] = p.edgeVerts[x];
      vtx = u === vtx ? w : u;
      const nx = p.vertEdges[vtx].find((y) => y !== x && s[y] === 1);
      if (nx === undefined) break;
      x = nx;
    }
  }
  return true;
}

/** Edges that can be decided now, found with the easiest technique that gets there. */
export function deductions(p: Loop, v: ArrayLike<number>): Deduction[] {
  for (let tier = 1; tier <= 5; tier++) {
    const s = Uint8Array.from(v);
    const used = new Set<string>();
    if (!reduce(p, s, Math.min(tier, 3), used)) return [];
    if (tier === 5) {
      let guard = 0;
      while (!changed(s, v).length && guard++ < 200 && whatIf(p, s)) { used.add('what-if'); if (!reduce(p, s, 3, used)) return []; }
    }
    const ch = changed(s, v);
    if (ch.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'count';
      // Group by the cell (or dot) they belong to, so a hint points at one spot.
      const groups = new Map<number, number[]>();
      for (const e of ch) {
        const cell = p.edgeCells[e].find((x) => x >= 0)!;
        groups.set(cell, [...(groups.get(cell) ?? []), e]);
      }
      return [...groups.entries()].map(([cell, es]) => ({
        technique: hardest,
        set: es.map((e) => ({ i: e, v: s[e] })),
        focus: p.cellEdges[cell],
      }));
    }
  }
  return [];
}
const changed = (s: S, v: ArrayLike<number>) => { const out: number[] = []; for (let e = 0; e < s.length; e++) if (s[e] && !v[e]) out.push(e); return out; };

export function isSolved(p: Loop, lines: ArrayLike<number>): boolean {
  const s = Uint8Array.from(lines, (x) => (x === 1 ? 1 : 2));
  for (let k = 0; k < p.clues.length; k++) if (p.clues[k] >= 0 && p.cellEdges[k].filter((e) => s[e] === 1).length !== p.clues[k]) return false;
  for (const es of p.vertEdges) { const on = es.filter((e) => s[e] === 1).length; if (on !== 0 && on !== 2) return false; }
  const first = s.indexOf(1);
  if (first < 0) return false;
  const { end, len } = chainEnd(p, s, p.edgeVerts[first][0], first);
  return end === -1 && len === s.reduce((a, x) => a + (x === 1 ? 1 : 0), 0);
}

export function grade(p: Loop): { tier: number; steps: number } {
  const v = new Uint8Array(p.nE);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 500; guard++) {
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
export function countSolutions(p: Loop, limit = 2, budget = Infinity): number {
  let nodes = 0;
  let found = 0;
  const rec = (s: S) => {
    if (found >= limit) return;
    if (++nodes > budget) { found = limit + 1; return; }
    if (!reduce(p, s, 3) || !consistent(p, s)) return;
    const e = s.indexOf(0);
    if (e < 0) { if (isSolved(p, s)) found++; return; }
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
