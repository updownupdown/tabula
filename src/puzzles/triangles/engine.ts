/**
 * Triangles: some cells are black, some of them numbered. Put a dark
 * half-square triangle in some of the white cells so that every white area
 * left over is a rectangle, upright or tilted 45°. A number counts the
 * triangles in the cells beside it (up, down, left, right).
 *
 * A white cell is 0 (no triangle) or 1–4: a triangle with its square corner
 * at the top left, top right, bottom right or bottom left. The rectangle rule
 * is local: round every grid point the white space must turn by exactly 90°,
 * run straight on (180°), or be all white.
 */
import type { Deduction, Technique } from '../kit';

export const TL = 1, TR = 2, BR = 3, BL = 4;
const OPP = [0, BR, BL, TL, TR];

export interface TrianglesData {
  rows: number;
  cols: number;
  /** 1 for a black cell. */
  black: number[];
  /** A number in a black cell, or -1. */
  nums: number[];
}
export interface Triangles extends TrianglesData {
  /** For each grid point (rows+1 × cols+1), the cells round it: NE, SE, SW, NW (-1 off the board). */
  around: number[][];
  /** Grid points touching each cell. */
  points: number[][];
  /** Orthogonal neighbours of each cell. */
  nbrs: number[][];
  whites: number[];
}

export function load(d: TrianglesData): Triangles {
  const R = d.rows, C = d.cols, around: number[][] = [], points: number[][] = Array.from({ length: R * C }, () => []);
  const at = (r: number, c: number) => (r < 0 || c < 0 || r >= R || c >= C ? -1 : r * C + c);
  for (let r = 0; r <= R; r++) for (let c = 0; c <= C; c++) {
    const q = [at(r - 1, c), at(r, c), at(r, c - 1), at(r - 1, c - 1)];
    around.push(q);
    for (const i of q) if (i >= 0) points[i].push(around.length - 1);
  }
  const nbrs = Array.from({ length: R * C }, (_, i) => {
    const r = Math.floor(i / C), c = i % C;
    return [at(r - 1, c), at(r + 1, c), at(r, c - 1), at(r, c + 1)].filter((j) => j >= 0);
  });
  const whites = d.black.map((b, i) => (b ? -1 : i)).filter((i) => i >= 0);
  return { ...d, around, points, nbrs, whites };
}

/**
 * Half-quadrants round a point, clockwise from north. Quadrant q (NE, SE, SW, NW)
 * touches its cell at corner X[q]; its two halves lean toward corners A[q], B[q].
 */
const X = [BL, TL, TR, BR], A = [TL, TR, BR, BL], B = [BR, BL, TL, TR];
/** Colours (1 white) of the two halves for a cell value; -1 for black. */
function halves(q: number, v: number): [number, number] {
  if (v < 0) return [0, 0];
  if (v === 0) return [1, 1];
  if (v === X[q]) return [0, 0];
  if (v === OPP[X[q]]) return [1, 1];
  return [v === A[q] ? 0 : 1, v === B[q] ? 0 : 1];
}

/** Is this arrangement of four cell values round a point allowed? (-1 black or off the board.) */
export function pointOk(vals: number[]): boolean {
  const s: number[] = [];
  for (let q = 0; q < 4; q++) s.push(...halves(q, vals[q]));
  if (s.every((x) => x)) return true;
  const start = s.indexOf(0);
  let run = 0;
  for (let k = 1; k <= 8; k++) {
    if (s[(start + k) % 8]) run++;
    else { if (run && run !== 2 && run !== 4) return false; run = 0; }
  }
  return true;
}
// All 5^4 arrangements, with -1 as a sixth value, precomputed.
export const OK = new Uint8Array(6 ** 4);
for (let k = 0; k < 6 ** 4; k++) {
  const vals = [0, 1, 2, 3].map((q) => Math.floor(k / 6 ** q) % 6 - 1);
  OK[k] = pointOk(vals) ? 1 : 0;
}
export const key = (vals: number[]) => (vals[0] + 1) + (vals[1] + 1) * 6 + (vals[2] + 1) * 36 + (vals[3] + 1) * 216;

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Counting', tier: 1, summary: 'A number already has all its triangles, so its other neighbours stay white. Or it needs every free neighbour, so they all get triangles.' },
  { id: 'corner', name: 'Corners', tier: 1, summary: 'Three of the cells round a corner are settled, and only one thing fits the fourth without leaving a white area that isn’t a rectangle.' },
  { id: 'point', name: 'Round a point', tier: 2, summary: 'Look at all four cells round a grid point. Anything that can’t fit with any choice for the other three is ruled out.' },
  { id: 'number-shape', name: 'Number and shape', tier: 3, summary: 'Try every way a number’s triangles could go. Anything that never fits the shapes round it is ruled out.' },
  { id: 'what-if', name: 'What if', tier: 4, summary: 'Try something in a cell and follow the easier steps. If a white area can no longer be a rectangle, it is ruled out.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

const ALLV = 0b11111;
const pop = (m: number) => { let c = 0; while (m) { m &= m - 1; c++; } return c; };
const low = (m: number) => 31 - Math.clz32(m & -m);
const isTri = 0b11110;

type Elim = { technique: string; cells: number[] };

/** Prune values at the cells round point k that no choice of the others supports. */
function pointPrune(p: Triangles, c: Uint8Array, k: number, onlyIfThreeSet: boolean): boolean {
  const q = p.around[k];
  const doms = q.map((i) => (i < 0 || p.black[i] ? -1 : c[i]));
  const open = doms.filter((d) => d >= 0 && pop(d) > 1).length;
  if (onlyIfThreeSet && open !== 1) return false;
  if (open === 0) return false;
  const sup = [0, 0, 0, 0], vals = [0, 0, 0, 0];
  const opts = doms.map((d) => (d < 0 ? [-1] : [0, 1, 2, 3, 4].filter((v) => d & (1 << v))));
  for (const a of opts[0]) for (const b of opts[1]) for (const e of opts[2]) for (const f of opts[3]) {
    vals[0] = a; vals[1] = b; vals[2] = e; vals[3] = f;
    if (!OK[key(vals)]) continue;
    for (let n = 0; n < 4; n++) if (vals[n] >= 0) sup[n] |= 1 << vals[n];
  }
  let changed = false;
  q.forEach((i, n) => { if (doms[n] >= 0 && (c[i] & sup[n]) !== c[i]) { c[i] &= sup[n]; changed = true; } });
  return changed;
}

/** Can the cells round point k still be filled acceptably? */
function pointSat(p: Triangles, c: Uint8Array, k: number): boolean {
  const opts = p.around[k].map((i) => (i < 0 || p.black[i] ? [-1] : [0, 1, 2, 3, 4].filter((v) => c[i] & (1 << v))));
  const vals = [0, 0, 0, 0];
  for (const a of opts[0]) for (const b of opts[1]) for (const e of opts[2]) for (const f of opts[3]) {
    vals[0] = a; vals[1] = b; vals[2] = e; vals[3] = f;
    if (OK[key(vals)]) return true;
  }
  return false;
}

function count(p: Triangles, c: Uint8Array): Elim | null {
  for (let i = 0; i < c.length; i++) {
    const n = p.nums[i];
    if (n < 0) continue;
    const ws = p.nbrs[i].filter((j) => !p.black[j]);
    const sure = ws.filter((j) => !(c[j] & 1)).length, maybe = ws.filter((j) => c[j] & isTri).length;
    let changed = false;
    if (sure === n) for (const j of ws) if (c[j] & 1 && c[j] & isTri) { c[j] = 1; changed = true; }
    if (maybe === n) for (const j of ws) if (c[j] & 1 && c[j] & isTri) { c[j] &= isTri; changed = true; }
    if (changed) return { technique: 'count', cells: [i, ...ws] };
  }
  return null;
}

function corners(p: Triangles, c: Uint8Array, full: boolean): Elim | null {
  for (let k = 0; k < p.around.length; k++) if (pointPrune(p, c, k, !full)) return { technique: full ? 'point' : 'corner', cells: p.around[k].filter((i) => i >= 0) };
  return null;
}

/** All fillings of a number's free neighbours that match it and every point round them. */
function numberShape(p: Triangles, c: Uint8Array): Elim | null {
  for (let i = 0; i < c.length; i++) {
    const n = p.nums[i];
    if (n < 0) continue;
    const ws = p.nbrs[i].filter((j) => !p.black[j] && pop(c[j]) > 1);
    if (!ws.length) continue;
    const pts = [...new Set(ws.flatMap((j) => p.points[j]))];
    const ok = new Array(ws.length).fill(0), pick = new Array(ws.length).fill(0);
    const base = p.nbrs[i].filter((j) => !p.black[j] && pop(c[j]) === 1 && !(c[j] & 1)).length;
    const rec = (x: number) => {
      if (x === ws.length) {
        if (base + pick.filter((v) => v > 0).length !== n) return;
        // Every point must still be satisfiable with the other cells' choices.
        const t = c.slice();
        ws.forEach((j, y) => (t[j] = 1 << pick[y]));
        for (const k of pts) if (!pointSat(p, t, k)) return;
        pick.forEach((v, y) => (ok[y] |= 1 << v));
        return;
      }
      for (let m = c[ws[x]]; m; m &= m - 1) { pick[x] = low(m); rec(x + 1); }
    };
    rec(0);
    let changed = false;
    ws.forEach((j, y) => { if ((c[j] & ok[y]) !== c[j]) { c[j] &= ok[y]; changed = true; } });
    if (changed) return { technique: 'number-shape', cells: [i, ...ws] };
  }
  return null;
}

const ELIMS: [number, (p: Triangles, c: Uint8Array) => Elim | null][] = [
  [1, count], [1, (p, c) => corners(p, c, false)], [2, (p, c) => corners(p, c, true)], [3, numberShape],
];

export function contradiction(p: Triangles, c: Uint8Array): boolean {
  for (const i of p.whites) if (!c[i]) return true;
  for (let i = 0; i < c.length; i++) {
    const n = p.nums[i];
    if (n < 0) continue;
    const ws = p.nbrs[i].filter((j) => !p.black[j]);
    if (ws.filter((j) => !(c[j] & 1)).length > n || ws.filter((j) => c[j] & isTri).length < n) return true;
  }
  for (const q of p.around) {
    const vals = q.map((i) => (i < 0 || p.black[i] ? -1 : pop(c[i]) === 1 ? low(c[i]) : -2));
    if (vals.includes(-2)) continue;
    if (!OK[key(vals)]) return true;
  }
  return false;
}

function reduce(p: Triangles, c: Uint8Array, maxTier: number, used: Set<string>) {
  for (let guard = 0; guard < 5000; guard++) {
    if (contradiction(p, c)) return;
    let hit: Elim | null = null;
    for (const [t, f] of ELIMS) {
      if (t > maxTier) continue;
      hit = f(p, c);
      if (hit) { used.add(hit.technique); break; }
    }
    if (!hit) return;
  }
}

/** Player values: 0 unknown, 1–4 triangle, 5 marked white. */
export const DOT = 5;
export function baseCandidates(p: Triangles, v: ArrayLike<number>): Uint8Array {
  return Uint8Array.from({ length: p.rows * p.cols }, (_, i) => (p.black[i] ? 0 : v[i] === DOT ? 1 : v[i] ? 1 << v[i] : ALLV));
}

function whatIf(p: Triangles, v: ArrayLike<number>, c: Uint8Array): boolean {
  for (const i of p.whites) {
    if (v[i] || pop(c[i]) < 2) continue;
    for (let m = c[i]; m; m &= m - 1) {
      const d = low(m), t = c.slice();
      t[i] = 1 << d;
      reduce(p, t, 3, new Set());
      if (contradiction(p, t)) { c[i] &= ~(1 << d); return true; }
    }
  }
  return false;
}

/** Player value for a settled cell. */
const asV = (m: number) => (m === 1 ? DOT : low(m));

export function deductions(p: Triangles, v: ArrayLike<number>, maxTier = 4): Deduction[] {
  const c = baseCandidates(p, v), used = new Set<string>();
  const singles = () => p.whites.filter((i) => !v[i] && pop(c[i]) === 1);
  for (let tier = 1; tier <= maxTier; tier++) {
    reduce(p, c, Math.min(tier, 3), used);
    if (tier === 4) {
      let guard = 0;
      while (!singles().length && guard++ < 200 && whatIf(p, v, c)) { used.add('what-if'); reduce(p, c, 3, used); }
    }
    const s = singles();
    if (s.length) {
      const hardest = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'corner';
      return s.map((i) => ({ technique: hardest, set: [{ i, v: asV(c[i]) }], focus: [i, ...p.nbrs[i]] }));
    }
  }
  return [];
}

export function grade(p: Triangles, maxTier = 4): { tier: number; steps: number } {
  const v = new Array(p.rows * p.cols).fill(0);
  let tier = 1, steps = 0;
  while (p.whites.some((i) => !v[i])) {
    const ds = deductions(p, v, maxTier);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) if (!v[s.i]) { v[s.i] = s.v; steps++; }
  }
  return { tier, steps };
}

/** Solutions (cell values, 0 white) up to limit; pick orders the values tried. */
export function solve(p: Triangles, limit = 2, pick?: (vals: number[]) => number[], budget = 50000): { count: number; first?: number[] } {
  let found = 0, nodes = 0, first: number[] | undefined;
  const rec = (c: Uint8Array) => {
    if (found >= limit || nodes++ > budget) return;
    reduce(p, c, 2, new Set());
    if (contradiction(p, c)) return;
    let best = -1, bc = 9;
    for (const i of p.whites) { const n = pop(c[i]); if (n > 1 && n < bc) { bc = n; best = i; } }
    if (best < 0) { const sol = Array.from(c, (m, i) => (p.black[i] ? 0 : low(m))); if (satisfies(p, sol)) { found++; first ??= sol; } return; }
    const vals = [0, 1, 2, 3, 4].filter((x) => c[best] & (1 << x));
    for (const x of pick ? pick(vals) : vals) { const t = c.slice(); t[best] = 1 << x; rec(t); if (found >= limit) return; }
  };
  rec(baseCandidates(p, []));
  return { count: nodes > budget && found < limit ? -1 : found, first };
}

export function satisfies(p: Triangles, v: ArrayLike<number>): boolean {
  for (const q of p.around) if (!OK[key(q.map((i) => (i < 0 || p.black[i] ? -1 : v[i] === DOT ? 0 : v[i])))]) return false;
  for (let i = 0; i < v.length; i++) {
    if (p.nums[i] < 0) continue;
    if (p.nbrs[i].filter((j) => !p.black[j] && v[j] >= 1 && v[j] <= 4).length !== p.nums[i]) return false;
  }
  return true;
}

/** Grid points where the white space bends the wrong way (for showing a broken shape). */
export function badPoints(p: Triangles, v: ArrayLike<number>): number[] {
  const out: number[] = [];
  p.around.forEach((q, k) => {
    // Only judge points whose cells are all decided (a triangle, a dot, or black).
    if (q.some((i) => i >= 0 && !p.black[i] && !v[i])) return;
    if (!OK[key(q.map((i) => (i < 0 || p.black[i] ? -1 : v[i] === DOT ? 0 : v[i])))]) out.push(k);
  });
  return out;
}
