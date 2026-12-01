/**
 * Fleet: a fleet of straight ships hides in the sea. Numbers outside the grid
 * count ship cells in each row and column. Ships never touch, not even at a
 * corner. Some cells are revealed: water, or a piece of ship whose shape
 * shows where the ship goes.
 *
 * Cells: 0 unknown, SHIP, WATER. Given codes: 1 water, 2 single, 3 middle,
 * 4..7 an end whose ship carries on down, left, up, right.
 */
import type { Deduction, Technique } from '../kit';

export const SHIP = 1, WATER = 2;
export const G_WATER = 1, G_SINGLE = 2, G_MID = 3;
/** Direction offsets for end codes 4..7: down, left, up, right. */
export const DIRS: [number, number][] = [[1, 0], [0, -1], [-1, 0], [0, 1]];

export interface FleetData { size: number; fleet: number[]; rows: number[]; cols: number[]; givens: number[] }
export type Fleet = FleetData;
export const load = (d: FleetData): Fleet => d;

export const TECHNIQUES: Technique[] = [
  { id: 'count', name: 'Counting', tier: 1, summary: 'A row or column already has all its ship cells, so the rest is water. Or it needs every cell left, so they are all ship.' },
  { id: 'around', name: 'Open water', tier: 1, summary: 'Ships never touch at a corner, so the four diagonal cells around any ship cell are water.' },
  { id: 'pieces', name: 'Reading the pieces', tier: 2, summary: 'A revealed end or middle shows which way its ship runs, and where water must be.' },
  { id: 'fleet', name: 'Fleet check', tier: 3, summary: 'Use the ships still to find: a ship already as long as the longest left is finished, and a cell no remaining ship can reach is water.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Suppose a cell is ship (or water) and follow the easier steps. If that breaks a rule, it must be the other.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Set1 = { i: number; v: number }[];
type Found = { technique: string; set: Set1; focus: number[] } | null;

/** The starting grid: givens filled in, then the player's marks. */
export function start(p: Fleet, v?: ArrayLike<number>): Uint8Array {
  const N = p.size, c = new Uint8Array(N * N);
  for (let i = 0; i < N * N; i++) c[i] = p.givens[i] ? (p.givens[i] === G_WATER ? WATER : SHIP) : v ? v[i] : 0;
  return c;
}

function lineCells(N: number, k: number): number[] {
  return k < N ? Array.from({ length: N }, (_, j) => k * N + j) : Array.from({ length: N }, (_, j) => j * N + (k - N));
}

function count(p: Fleet, c: Uint8Array): Found {
  const N = p.size;
  for (let k = 0; k < 2 * N; k++) {
    const cells = lineCells(N, k), need = k < N ? p.rows[k] : p.cols[k - N];
    const ships = cells.filter((i) => c[i] === SHIP).length, open = cells.filter((i) => !c[i]);
    if (!open.length) continue;
    if (ships === need) return { technique: 'count', set: open.map((i) => ({ i, v: WATER })), focus: cells };
    if (ships + open.length === need) return { technique: 'count', set: open.map((i) => ({ i, v: SHIP })), focus: cells };
  }
  return null;
}

function around(p: Fleet, c: Uint8Array): Found {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (c[i] !== SHIP) continue;
    const r = Math.floor(i / N), q = i % N, set: Set1 = [];
    for (const [dr, dc] of [[-1, -1], [-1, 1], [1, -1], [1, 1]]) {
      const rr = r + dr, cc = q + dc;
      if (rr >= 0 && cc >= 0 && rr < N && cc < N && !c[rr * N + cc]) set.push({ i: rr * N + cc, v: WATER });
    }
    if (set.length) return { technique: 'around', set, focus: [i] };
  }
  return null;
}

const at = (N: number, i: number, d: [number, number]) => {
  const r = Math.floor(i / N) + d[0], q = (i % N) + d[1];
  return r >= 0 && q >= 0 && r < N && q < N ? r * N + q : -1;
};

/** What each given ship piece says about its four neighbours (-1 = no claim). */
function pieceNeeds(p: Fleet, c: Uint8Array, i: number): number[] {
  const g = p.givens[i], N = p.size;
  const nb = DIRS.map((d) => at(N, i, d));
  const want = [0, 0, 0, 0];
  if (g === G_SINGLE) return [WATER, WATER, WATER, WATER];
  if (g >= 4) { const d = g - 4; return want.map((_, k) => (k === d ? SHIP : WATER)); }
  if (g === G_MID) {
    // Axis 0 = vertical (down/up, k 0 and 2), axis 1 = horizontal (k 1 and 3).
    const blocked = (k: number) => nb[k] < 0 || c[nb[k]] === WATER;
    const shipAt = (k: number) => nb[k] >= 0 && c[nb[k]] === SHIP;
    let axis = -1;
    if (blocked(0) || blocked(2) || shipAt(1) || shipAt(3)) axis = 1;
    if (blocked(1) || blocked(3) || shipAt(0) || shipAt(2)) axis = axis === 1 ? -2 : 0;
    if (axis < 0) return want;
    return want.map((_, k) => ((k % 2 === 0) === (axis === 0) ? SHIP : WATER));
  }
  return want;
}

function pieces(p: Fleet, c: Uint8Array): Found {
  const N = p.size;
  for (let i = 0; i < N * N; i++) {
    if (!p.givens[i] || p.givens[i] === G_WATER) continue;
    const need = pieceNeeds(p, c, i), set: Set1 = [];
    DIRS.forEach((d, k) => { const j = at(N, i, d); if (j >= 0 && need[k] && !c[j]) set.push({ i: j, v: need[k] }); });
    if (set.length) return { technique: 'pieces', set, focus: [i] };
  }
  return null;
}

type Run = { cells: number[]; done: boolean; horiz: boolean | null };
function runs(p: Fleet, c: Uint8Array): Run[] {
  const N = p.size, seen = new Uint8Array(N * N), out: Run[] = [];
  const isOpen = (j: number) => j >= 0 && c[j] !== WATER;
  for (let i = 0; i < N * N; i++) {
    if (c[i] !== SHIP || seen[i]) continue;
    const r = Math.floor(i / N), q = i % N;
    const right = q < N - 1 && c[i + 1] === SHIP, down = r < N - 1 && c[i + N] === SHIP;
    const cells = [i];
    let horiz: boolean | null = null;
    if (right) { horiz = true; let j = i + 1; while (j % N !== 0 && c[j] === SHIP) { cells.push(j); j++; } }
    else if (down) { horiz = false; let j = i + N; while (j < N * N && c[j] === SHIP) { cells.push(j); j += N; } }
    for (const j of cells) seen[j] = 1;
    const a = cells[0], b = cells[cells.length - 1];
    let done: boolean;
    if (horiz === true) done = !isOpen(q > 0 ? a - 1 : -1) && !isOpen((b % N) < N - 1 ? b + 1 : -1);
    else if (horiz === false) done = !isOpen(r > 0 ? a - N : -1) && !isOpen(Math.floor(b / N) < N - 1 ? b + N : -1);
    else done = DIRS.every((d) => !isOpen(at(N, i, d)));
    // A given end or middle on a short run means the ship isn't finished.
    if (done && cells.some((j) => p.givens[j] >= G_MID) && cells.length === 1) done = false;
    out.push({ cells, done, horiz });
  }
  return out;
}

/** Ship lengths still to find, or null if what is drawn breaks the fleet. */
function remaining(p: Fleet, rs: Run[]): number[] | null {
  const left = p.fleet.slice();
  for (const r of rs) {
    if (!r.done) continue;
    const k = left.indexOf(r.cells.length);
    if (k < 0) return null;
    left.splice(k, 1);
  }
  const max = Math.max(0, ...left);
  if (rs.some((r) => !r.done && r.cells.length > max)) return null;
  return left;
}

/** Can a ship of length L sit at cells (start s, step) given the board? */
function fits(p: Fleet, c: Uint8Array, s: number, L: number, horiz: boolean): number[] | null {
  const N = p.size, r = Math.floor(s / N), q = s % N;
  if (horiz ? q + L > N : r + L > N) return null;
  const cells = Array.from({ length: L }, (_, k) => (horiz ? s + k : s + k * N));
  for (const j of cells) if (c[j] === WATER) return null;
  const before = horiz ? (q > 0 ? s - 1 : -1) : r > 0 ? s - N : -1;
  const last = cells[L - 1];
  const after = horiz ? ((last % N) < N - 1 ? last + 1 : -1) : Math.floor(last / N) < N - 1 ? last + N : -1;
  if (before >= 0 && c[before] === SHIP) return null;
  if (after >= 0 && c[after] === SHIP) return null;
  for (const j of cells) for (const d of horiz ? [DIRS[0], DIRS[2]] : [DIRS[1], DIRS[3]]) { const k = at(N, j, d); if (k >= 0 && c[k] === SHIP) return null; }
  // Given pieces inside must agree with the shape.
  for (let k = 0; k < L; k++) {
    const g = p.givens[cells[k]];
    if (!g || g === G_WATER) continue;
    if (g === G_SINGLE && L !== 1) return null;
    if (g === G_MID && (k === 0 || k === L - 1)) return null;
    if (g >= 4) {
      const d = g - 4; // the way the ship carries on
      const ok = L > 1 && (horiz ? (k === 0 && d === 3) || (k === L - 1 && d === 1) : (k === 0 && d === 0) || (k === L - 1 && d === 2));
      if (!ok) return null;
    }
    if (L === 1 && g !== G_SINGLE) return null;
  }
  // Counts.
  const rowAdd = new Map<number, number>(), colAdd = new Map<number, number>();
  for (const j of cells) if (!c[j]) { rowAdd.set(Math.floor(j / N), (rowAdd.get(Math.floor(j / N)) ?? 0) + 1); colAdd.set(j % N, (colAdd.get(j % N) ?? 0) + 1); }
  for (const [rr, a] of rowAdd) if (lineShips(c, N, rr) + a > p.rows[rr]) return null;
  for (const [cc, a] of colAdd) if (lineShips(c, N, N + cc) + a > p.cols[cc]) return null;
  return cells;
}
function lineShips(c: Uint8Array, N: number, k: number) { let n = 0; for (const i of lineCells(N, k)) if (c[i] === SHIP) n++; return n; }

function fleetStep(p: Fleet, c: Uint8Array): Found {
  const N = p.size, rs = runs(p, c), left = remaining(p, rs);
  if (!left || !left.length) return null;
  const max = Math.max(...left);
  // A run as long as the longest ship left is finished: cap both ends.
  for (const r of rs) {
    if (r.done || r.cells.length !== max || r.horiz === null && max > 1) continue;
    const set: Set1 = [];
    const a = r.cells[0], b = r.cells[r.cells.length - 1];
    const ends = r.horiz === null ? DIRS.map((d) => at(N, a, d)) : r.horiz ? [at(N, a, DIRS[1]), at(N, b, DIRS[3])] : [at(N, a, DIRS[2]), at(N, b, DIRS[0])];
    for (const j of ends) if (j >= 0 && !c[j]) set.push({ i: j, v: WATER });
    if (set.length) return { technique: 'fleet', set, focus: r.cells };
  }
  // Placements of every remaining length.
  const lengths = [...new Set(left)];
  const reach = new Uint8Array(N * N);
  const big: number[][] = [];
  for (const L of lengths) for (let s = 0; s < N * N; s++) for (const h of L === 1 ? [true] : [true, false]) {
    const cells = fits(p, c, s, L, h);
    if (!cells) continue;
    for (const j of cells) reach[j] = 1;
    if (L === max) big.push(cells);
  }
  const water: Set1 = [];
  for (let i = 0; i < N * N; i++) if (!c[i] && !reach[i]) water.push({ i, v: WATER });
  if (water.length) return { technique: 'fleet', set: water, focus: water.map((x) => x.i) };
  if (left.filter((x) => x === max).length === 1 && big.length) {
    let common = big[0];
    for (const b of big) common = common.filter((j) => b.includes(j));
    const set = common.filter((j) => !c[j]).map((i) => ({ i, v: SHIP }));
    if (set.length) return { technique: 'fleet', set, focus: [...new Set(big.flat())] };
  }
  return null;
}

const STEPS: [number, (p: Fleet, c: Uint8Array) => Found][] = [[1, count], [1, around], [2, pieces], [3, fleetStep]];

function broken(p: Fleet, c: Uint8Array): boolean {
  const N = p.size;
  for (let k = 0; k < 2 * N; k++) {
    const cells = lineCells(N, k), need = k < N ? p.rows[k] : p.cols[k - N];
    const ships = cells.filter((i) => c[i] === SHIP).length, open = cells.filter((i) => !c[i]).length;
    if (ships > need || ships + open < need) return true;
  }
  for (let i = 0; i < N * N; i++) {
    if (c[i] !== SHIP) continue;
    for (const d of [[1, -1], [1, 1]] as [number, number][]) { const j = at(N, i, d); if (j >= 0 && c[j] === SHIP) return true; }
    if (p.givens[i] && p.givens[i] !== G_WATER) {
      const need = pieceNeeds(p, c, i);
      for (let k = 0; k < 4; k++) { const j = at(N, i, DIRS[k]); if (need[k] === SHIP && (j < 0 || c[j] === WATER)) return true; if (need[k] === WATER && j >= 0 && c[j] === SHIP) return true; }
    }
  }
  const left = remaining(p, runs(p, c));
  if (!left) return true;
  return false;
}

function apply(c: Uint8Array, f: NonNullable<Found>) { for (const s of f.set) c[s.i] = s.v; }

function propagate(p: Fleet, c: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 2000; guard++) {
    if (broken(p, c)) return false;
    let hit: Found = null;
    for (const [t, f] of STEPS) { if (t > maxTier) continue; hit = f(p, c); if (hit) break; }
    if (!hit) return true;
    apply(c, hit);
  }
  return true;
}

function whatIf(p: Fleet, c: Uint8Array): Found {
  for (let i = 0; i < c.length; i++) {
    if (c[i]) continue;
    for (const v of [SHIP, WATER]) {
      const t = c.slice(); t[i] = v;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: v === SHIP ? WATER : SHIP }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Fleet, v: ArrayLike<number>): Deduction[] {
  const c = start(p, v);
  for (const [, f] of STEPS) {
    const hit = f(p, c);
    if (hit) return [{ technique: hit.technique, set: hit.set, focus: hit.focus }];
  }
  const w = whatIf(p, c);
  return w ? [{ technique: w.technique, set: w.set, focus: w.focus }] : [];
}

export function grade(p: Fleet): { tier: number; steps: number } {
  const c = start(p);
  let tier = 1, steps = 0;
  while (c.some((x) => !x)) {
    let hit: Found = null;
    for (const [, f] of STEPS) { hit = f(p, c); if (hit) break; }
    if (!hit) hit = whatIf(p, c);
    if (!hit) return { tier: 0, steps };
    tier = Math.max(tier, TIER[hit.technique]);
    apply(c, hit);
    steps++;
    if (steps > 600) return { tier: 0, steps };
  }
  return broken(p, c) || !complete(p, c) ? { tier: 0, steps } : { tier, steps };
}

/** Every ship is finished and the lengths match the fleet. */
function complete(p: Fleet, c: Uint8Array): boolean {
  const rs = runs(p, c);
  if (rs.some((r) => !r.done)) return false;
  const a = rs.map((r) => r.cells.length).sort(), b = p.fleet.slice().sort();
  return a.length === b.length && a.every((x, k) => x === b[k]);
}

export function countSolutions(p: Fleet, limit = 2, out?: Uint8Array[]): number {
  let found = 0;
  const rec = (c: Uint8Array) => {
    if (found >= limit) return;
    if (!propagate(p, c, 3)) return;
    const i = c.indexOf(0);
    if (i < 0) { if (complete(p, c)) { found++; out?.push(c.slice()); } return; }
    for (const v of [SHIP, WATER]) { const t = c.slice(); t[i] = v; rec(t); if (found >= limit) return; }
  };
  rec(start(p));
  return found;
}

/** The shape of each ship cell in a finished grid, as a given code. */
export function shapeOf(N: number, ship: ArrayLike<number>, i: number): number {
  const has = DIRS.map((d) => { const j = at(N, i, d); return j >= 0 && ship[j] === SHIP; });
  const n = has.filter(Boolean).length;
  if (n === 0) return G_SINGLE;
  if (n === 2) return G_MID;
  return 4 + has.indexOf(true);
}
