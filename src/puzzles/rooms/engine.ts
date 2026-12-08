/**
 * Rooms: the grid is split into rectangular rooms. Shade some cells so that
 * a number in a room says how many of its cells are shaded, shaded cells
 * never touch side by side, the white cells stay in one connected piece,
 * and no straight run of white cells passes through more than two rooms.
 *
 * Cell values while solving: 0 unknown, 1 shaded, 2 white.
 */
import type { Deduction, Technique } from '../kit';

/** room: room index per cell; clues: count per room, -1 for none. */
export interface RoomsData { rows: number; cols: number; room: number[]; clues: number[] }
export interface Rooms extends RoomsData {
  nb: number[][];
  cells: number[][];
}

export const SHADED = 1, WHITE = 2;

export function load(d: RoomsData): Rooms {
  const n = d.rows * d.cols;
  const nb: number[][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / d.cols), c = i % d.cols;
    nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < d.rows && b < d.cols).map(([a, b]) => a * d.cols + b));
  }
  const cells: number[][] = [];
  d.room.forEach((g, i) => { (cells[g] ??= []).push(i); });
  return { ...d, nb, cells };
}

export const TECHNIQUES: Technique[] = [
  { id: 'beside-shade', name: 'Beside a shade', tier: 1, summary: 'Shaded cells never touch side by side, so every cell next to a shaded one is white.' },
  { id: 'room-full', name: 'Room is full', tier: 1, summary: 'The room already has its number of shaded cells, so the rest of it is white.' },
  { id: 'room-needs-all', name: 'Room needs them all', tier: 1, summary: 'The room has exactly as many open cells as it still needs shaded, so all of them are shaded.' },
  { id: 'three-rooms', name: 'Three rooms in a row', tier: 2, summary: 'If this cell were white, a straight white run would pass through three rooms, so it is shaded.' },
  { id: 'room-pattern', name: 'Room patterns', tier: 2, summary: 'Every way to fit the room’s count without shaded cells touching agrees on this cell.' },
  { id: 'stay-connected', name: 'Stay connected', tier: 3, summary: 'Shading this cell would cut the white cells into two pieces, so it stays white.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

export function connected(p: Rooms, v: ArrayLike<number>, extra = -1): boolean {
  const n = p.rows * p.cols;
  let start = -1, total = 0;
  for (let i = 0; i < n; i++) if (v[i] !== SHADED && i !== extra) { total++; if (start < 0) start = i; }
  if (start < 0) return true;
  const seen = new Uint8Array(n), st = [start];
  seen[start] = 1;
  let cnt = 0;
  while (st.length) { const i = st.pop()!; cnt++; for (const j of p.nb[i]) if (!seen[j] && v[j] !== SHADED && j !== extra) { seen[j] = 1; st.push(j); } }
  return cnt === total;
}

/** Rooms crossed by the white run through cell x along one axis, if x were white. */
function runRooms(p: Rooms, v: ArrayLike<number>, x: number, horiz: boolean): { rooms: number; cells: number[] } {
  const C = p.cols, r = Math.floor(x / C), c = x % C;
  const step = horiz ? 1 : C;
  const inLine = (k: number) => (horiz ? k >= 0 && k < C : k >= 0 && k < p.rows);
  const cells = [x];
  for (const dir of [-1, 1]) {
    for (let k = 1; ; k++) {
      const pos = horiz ? c + dir * k : r + dir * k;
      if (!inLine(pos)) break;
      const y = x + dir * k * step;
      if (v[y] !== WHITE) break;
      cells.push(y);
    }
  }
  return { rooms: new Set(cells.map((y) => p.room[y])).size, cells };
}

/** runRooms(...).rooms > 2, without building lists: the solver asks this for every cell, very often. */
function crossesThree(p: Rooms, v: ArrayLike<number>, x: number, horiz: boolean): boolean {
  const C = p.cols, r = Math.floor(x / C), c = x % C;
  const step = horiz ? 1 : C, len = horiz ? C : p.rows, at = horiz ? c : r;
  const a = p.room[x];
  let b = -1;
  for (const dir of [-1, 1]) {
    for (let k = 1; ; k++) {
      const pos = at + dir * k;
      if (pos < 0 || pos >= len) break;
      const y = x + dir * k * step;
      if (v[y] !== WHITE) break;
      const g = p.room[y];
      if (g === a || g === b) continue;
      if (b < 0) b = g; else return true;
    }
  }
  return false;
}

/** Rooms are rectangles, so a run entering three rooms crosses two borders. */
export function contradiction(p: Rooms, v: ArrayLike<number>): boolean {
  for (let i = 0; i < v.length; i++) {
    if (v[i] === SHADED && p.nb[i].some((j) => v[j] === SHADED)) return true;
    if (v[i] === WHITE && (crossesThree(p, v, i, true) || crossesThree(p, v, i, false))) return true;
  }
  for (let g = 0; g < p.cells.length; g++) {
    const k = p.clues[g];
    if (k < 0) continue;
    const sh = p.cells[g].filter((x) => v[x] === SHADED).length, open = p.cells[g].filter((x) => v[x] === 0).length;
    if (sh > k || sh + open < k) return true;
  }
  return !connected(p, v);
}

function tier1(p: Rooms, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== SHADED) continue;
    const open = p.nb[i].filter((j) => v[j] === 0);
    if (open.length) return { technique: 'beside-shade', set: open.map((j) => ({ i: j, v: WHITE })), focus: [i, ...open] };
  }
  for (let g = 0; g < p.cells.length; g++) {
    const k = p.clues[g];
    if (k < 0) continue;
    const cs = p.cells[g];
    const sh = cs.filter((x) => v[x] === SHADED).length, open = cs.filter((x) => v[x] === 0);
    if (!open.length) continue;
    if (sh === k) return { technique: 'room-full', set: open.map((i) => ({ i, v: WHITE })), focus: cs };
    if (sh + open.length === k) return { technique: 'room-needs-all', set: open.map((i) => ({ i, v: SHADED })), focus: cs };
  }
  return null;
}

/** Every way to finish a room's count with no two shaded cells touching. */
function roomPatterns(p: Rooms, v: ArrayLike<number>, g: number): number[][] | null {
  const k = p.clues[g], cs = p.cells[g];
  const open = cs.filter((x) => v[x] === 0);
  const need = k - cs.filter((x) => v[x] === SHADED).length;
  if (open.length > 16) return null;
  const out: number[][] = [];
  const pick: number[] = [];
  const rec = (from: number) => {
    if (out.length > 400) return;
    if (pick.length === need) { out.push(pick.slice()); return; }
    for (let a = from; a < open.length; a++) {
      const x = open[a];
      if (p.nb[x].some((y) => v[y] === SHADED || pick.includes(y))) continue;
      pick.push(x);
      rec(a + 1);
      pick.pop();
    }
  };
  rec(0);
  return out.length > 400 ? null : out;
}

function tier2(p: Rooms, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const horiz of [true, false]) {
      const run = runRooms(p, v, i, horiz);
      if (run.rooms > 2) return { technique: 'three-rooms', set: [{ i, v: SHADED }], focus: run.cells };
    }
  }
  for (let g = 0; g < p.cells.length; g++) {
    if (p.clues[g] < 0) continue;
    const open = p.cells[g].filter((x) => v[x] === 0);
    if (!open.length) continue;
    const pats = roomPatterns(p, v, g);
    if (!pats || !pats.length) continue;
    const set: { i: number; v: number }[] = [];
    for (const x of open) {
      const k = pats.filter((pt) => pt.includes(x)).length;
      if (k === pats.length) set.push({ i: x, v: SHADED });
      else if (k === 0) set.push({ i: x, v: WHITE });
    }
    if (set.length) return { technique: 'room-pattern', set, focus: p.cells[g] };
  }
  return null;
}

function tier3(p: Rooms, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    if (!connected(p, v, i)) return { technique: 'stay-connected', set: [{ i, v: WHITE }], focus: [i, ...p.nb[i]] };
  }
  return null;
}

const STEPS: [number, (p: Rooms, v: ArrayLike<number>) => Step | null][] = [[1, tier1], [2, tier2], [3, tier3]];

function propagate(p: Rooms, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 3000; guard++) {
    if (contradiction(p, v)) return false;
    let hit: Step | null = null;
    for (const [t, f] of STEPS) if (t <= maxTier && (hit = f(p, v))) break;
    if (!hit) return true;
    for (const s of hit.set) v[s.i] = s.v;
  }
  return true;
}

function whatIf(p: Rooms, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [SHADED, WHITE]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 3)) return { technique: 'what-if', set: [{ i, v: guess === SHADED ? WHITE : SHADED }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Rooms, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  for (const [, f] of STEPS) { const s = f(p, v); if (s) return [s]; }
  const w = whatIf(p, v);
  return w ? [w] : [];
}

export function isSolved(p: Rooms, v: ArrayLike<number>): boolean {
  const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : WHITE));
  if (contradiction(p, u)) return false;
  return p.clues.every((k, g) => k < 0 || p.cells[g].filter((x) => u[x] === SHADED).length === k);
}

export function grade(p: Rooms): { tier: number; steps: number } {
  const v = new Uint8Array(p.rows * p.cols);
  let tier = 1, steps = 0;
  for (let guard = 0; guard < 2000; guard++) {
    if (!v.includes(0)) return isSolved(p, v) ? { tier, steps } : { tier: 0, steps };
    const ds = deductions(p, v);
    if (!ds.length) return { tier: 0, steps };
    tier = Math.max(tier, TIER[ds[0].technique]);
    for (const d of ds) for (const s of d.set) v[s.i] = s.v;
    steps++;
  }
  return { tier: 0, steps };
}

/** Up to `limit` solutions; `rnd` randomises the search to sample one. */
export function solutions(p: Rooms, limit = 2, rnd?: () => number): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!propagate(p, v, 2)) return;
    let i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    if (rnd) { const open = []; for (let j = 0; j < v.length; j++) if (!v[j]) open.push(j); i = open[Math.floor(rnd() * open.length)]; }
    const order = rnd && rnd() < 0.35 ? [SHADED, WHITE] : [WHITE, SHADED];
    for (const g of rnd ? order : [SHADED, WHITE]) { const t = Uint8Array.from(v); t[i] = g; rec(t); if (out.length >= limit) return; }
  };
  rec(new Uint8Array(p.rows * p.cols));
  return out;
}

export const countSolutions = (p: Rooms, limit = 2) => solutions(p, limit).length;
