/**
 * Statues (Statue Park-like): place every piece of a given set on the grid as
 * shaded cells. Pieces may be turned and flipped, and never touch each other
 * side by side (corners are fine). Black circles are covered by pieces; white
 * circles are not. All unshaded cells join up side by side.
 *
 * Cell values: 0 unknown, 1 shaded, 2 empty (dot).
 */
import type { Deduction, Technique } from '../kit';

export const SHADED = 1, EMPTY = 2;

/** The piece shapes, as [row, col] cells. */
export const SHAPES: Record<string, [number, number][]> = {
  D: [[0, 0], [0, 1]],
  I3: [[0, 0], [0, 1], [0, 2]],
  L3: [[0, 0], [1, 0], [1, 1]],
  I: [[0, 0], [0, 1], [0, 2], [0, 3]],
  O: [[0, 0], [0, 1], [1, 0], [1, 1]],
  T: [[0, 0], [0, 1], [0, 2], [1, 1]],
  S: [[0, 1], [0, 2], [1, 0], [1, 1]],
  L: [[0, 0], [1, 0], [2, 0], [2, 1]],
  P: [[0, 0], [0, 1], [1, 0], [1, 1], [2, 0]],
};

export interface StatuesData {
  size: number;
  pieces: string[];
  black: number[];
  white: number[];
}
export interface Statues extends StatuesData {
  nb: number[][];
  /** For each piece, every placement on the board: its cells and the cells around it. */
  places: Place[][];
  /** Canonical shape key of each piece. */
  keys: string[];
  circle: Uint8Array;
}

/** All turns and flips of a shape, normalised to start at (0, 0), without repeats. */
export function orientations(shape: [number, number][]): [number, number][][] {
  const out = new Map<string, [number, number][]>();
  let cur = shape;
  for (let f = 0; f < 2; f++) {
    for (let r = 0; r < 4; r++) {
      cur = cur.map(([a, b]) => [b, -a]);
      const mr = Math.min(...cur.map((x) => x[0])), mc = Math.min(...cur.map((x) => x[1]));
      const norm = cur.map(([a, b]) => [a - mr, b - mc] as [number, number]).sort((x, y) => x[0] - y[0] || x[1] - y[1]);
      out.set(JSON.stringify(norm), norm);
    }
    cur = cur.map(([a, b]) => [a, -b]);
  }
  return [...out.values()];
}
/** A key shared by every turn and flip of a shape. */
const KEYS = new Map<string, string>();
export function shapeKey(cells: [number, number][]) {
  // The solver asks this for the same few shapes over and over: remember answers by the shape's own position-free form.
  const mr = Math.min(...cells.map((x) => x[0])), mc = Math.min(...cells.map((x) => x[1]));
  const at = JSON.stringify(cells.map(([a, b]) => [a - mr, b - mc]).sort((x, y) => x[0] - y[0] || x[1] - y[1]));
  let k = KEYS.get(at);
  if (k === undefined) { k = orientations(cells).map((o) => JSON.stringify(o)).sort()[0]; KEYS.set(at, k); }
  return k;
}

/** A piece at one spot: its cells, the cells round it, and its cells as a lookup (has[i] is 1 for its cells). */
export interface Place { cells: number[]; ring: number[]; has: Uint8Array }

export function load(d: StatuesData): Statues {
  const N = d.size;
  const nb = Array.from({ length: N * N }, (_, i) => {
    const r = Math.floor(i / N), c = i % N, out: number[] = [];
    if (r > 0) out.push(i - N);
    if (c < N - 1) out.push(i + 1);
    if (r < N - 1) out.push(i + N);
    if (c > 0) out.push(i - 1);
    return out;
  });
  const places = d.pieces.map((id) => {
    const out: Place[] = [];
    for (const o of orientations(SHAPES[id])) {
      const h = Math.max(...o.map((x) => x[0])) + 1, w = Math.max(...o.map((x) => x[1])) + 1;
      for (let r = 0; r + h <= N; r++) for (let c = 0; c + w <= N; c++) {
        const cells = o.map(([a, b]) => (r + a) * N + c + b);
        const set = new Set(cells), ring = new Set<number>();
        for (const i of cells) for (const j of nb[i]) if (!set.has(j)) ring.add(j);
        const has = new Uint8Array(N * N);
        for (const i of cells) has[i] = 1;
        out.push({ cells, ring: [...ring], has });
      }
    }
    return out;
  });
  const circle = new Uint8Array(N * N);
  for (const i of d.black) circle[i] = SHADED;
  for (const i of d.white) circle[i] = EMPTY;
  return { ...d, nb, places, keys: d.pieces.map((id) => shapeKey(SHAPES[id])), circle };
}

export const TECHNIQUES: Technique[] = [
  { id: 'circles', name: 'Circles', tier: 1, summary: 'A black circle is always shaded and a white one never is.' },
  { id: 'room', name: 'Room for a piece', tier: 1, summary: 'A cell that no remaining piece could cover, without touching another piece, stays empty. A finished piece has empty cells all round it.' },
  { id: 'which-piece', name: 'Which piece?', tier: 2, summary: 'List every way the remaining pieces could cover a shaded group or a piece could fit at all. Cells in every one are shaded; cells next to the group in none of them are empty.' },
  { id: 'way-out', name: 'Keep it joined', tier: 3, summary: 'The unshaded cells form one piece. A cell whose shading would cut them in two stays empty.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine a cell shaded and follow the easier steps. If something breaks, the cell is empty instead (and the other way round).' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

/** Groups of shaded cells, and which pieces are already finished. */
function groups(p: Statues, v: Uint8Array) {
  const n = v.length, gid = new Int32Array(n).fill(-1), list: number[][] = [];
  for (let i = 0; i < n; i++) {
    if (v[i] !== SHADED || gid[i] >= 0) continue;
    const g = list.length, cells = [i], st = [i];
    gid[i] = g;
    while (st.length) { const x = st.pop()!; for (const y of p.nb[x]) if (v[y] === SHADED && gid[y] < 0) { gid[y] = g; cells.push(y); st.push(y); } }
    list.push(cells);
  }
  return { gid, list };
}

const GROUP_KEYS = new Map<string, string>();
/** shapeKey of a group of cells, remembered by the cells themselves. */
function keyOf(N: number, cells: number[]) {
  const at = N + ':' + cells.slice().sort((a, b) => a - b).join(',');
  let k = GROUP_KEYS.get(at);
  if (k === undefined) {
    k = shapeKey(cells.map((i) => [Math.floor(i / N), i % N]));
    if (GROUP_KEYS.size > 50000) GROUP_KEYS.clear();
    GROUP_KEYS.set(at, k);
  }
  return k;
}

interface View { ok: boolean; free: number[]; groups: number[][]; gid: Int32Array; closed: boolean[] }

/** Which pieces are still to place, given the finished (closed) groups. */
function view(p: Statues, v: Uint8Array): View {
  const N = p.size;
  const { gid, list } = groups(p, v);
  const free = p.pieces.map((_, k) => k);
  const closed = list.map((cells) => cells.every((i) => p.nb[i].every((j) => v[j] === SHADED || v[j] === EMPTY)));
  let ok = true;
  list.forEach((cells, g) => {
    if (!closed[g]) { if (cells.length > 5) ok = false; return; }
    const key = keyOf(N, cells);
    const k = free.findIndex((f) => p.keys[f] === key);
    if (k < 0) ok = false; else free.splice(k, 1);
  });
  return { ok, free, groups: list, gid, closed };
}

/** A placement fits if it avoids empty cells and touches no shaded cell outside itself. Plain loops: this is the solver's innermost test. */
function fits(v: Uint8Array, pl: Place) {
  for (const i of pl.cells) if (v[i] === EMPTY) return false;
  for (const j of pl.ring) if (v[j] === SHADED) return false;
  return true;
}
/** The placement covers every one of these cells. */
function covers(pl: Place, cells: number[]) {
  for (const i of cells) if (!pl.has[i]) return false;
  return true;
}

function bad(p: Statues, v: Uint8Array): boolean {
  for (let i = 0; i < v.length; i++) if (p.circle[i] && v[i] && v[i] !== p.circle[i]) return true;
  const w = view(p, v);
  if (!w.ok) return true;
  for (const k of w.free) if (!p.places[k].some((pl) => fits(v, pl))) return true;
  // Every open group must fit inside some placement of a remaining piece.
  for (let g = 0; g < w.groups.length; g++) {
    if (w.closed[g]) continue;
    const cells = w.groups[g];
    if (!w.free.some((k) => p.places[k].some((pl) => fits(v, pl) && covers(pl, cells)))) return true;
  }
  return false;
}

function circles(p: Statues, v: Uint8Array): boolean {
  let changed = false;
  for (let i = 0; i < v.length; i++) if (p.circle[i] && !v[i]) { v[i] = p.circle[i]; changed = true; }
  return changed;
}

function room(p: Statues, v: Uint8Array): boolean {
  const w = view(p, v);
  let changed = false;
  // Rings of finished pieces.
  w.groups.forEach((cells, g) => {
    if (!w.closed[g] && w.free.some((k) => p.places[k].some((pl) => fits(v, pl) && covers(pl, cells) && pl.cells.length > cells.length))) return;
    if (w.closed[g]) return;
    // An open group that no bigger placement could extend is a finished piece.
    for (const i of cells) for (const j of p.nb[i]) if (!v[j]) { v[j] = EMPTY; changed = true; }
  });
  if (changed) return true;
  const reach = new Uint8Array(v.length);
  for (const k of w.free) for (const pl of p.places[k]) if (fits(v, pl)) for (const i of pl.cells) reach[i] = 1;
  for (let i = 0; i < v.length; i++) if (!v[i] && !reach[i]) { v[i] = EMPTY; changed = true; }
  return changed;
}

function whichPiece(p: Statues, v: Uint8Array): boolean {
  const w = view(p, v);
  for (let g = 0; g < w.groups.length; g++) {
    if (w.closed[g]) continue;
    const cells = w.groups[g];
    const opts = w.free.flatMap((k) => p.places[k].filter((pl) => fits(v, pl) && covers(pl, cells)));
    if (!opts.length) continue;
    let changed = false;
    const all = opts[0].cells.filter((i) => opts.every((o) => o.cells.includes(i)));
    for (const i of all) if (!v[i]) { v[i] = SHADED; changed = true; }
    for (const i of cells) for (const j of p.nb[i]) if (!v[j] && !opts.some((o) => o.cells.includes(j))) { v[j] = EMPTY; changed = true; }
    if (changed) return true;
  }
  // A piece whose every fit shares a cell shades it.
  for (const k of w.free) {
    const opts = p.places[k].filter((pl) => fits(v, pl));
    if (!opts.length) continue;
    const all = opts[0].cells.filter((i) => opts.every((o) => o.cells.includes(i)));
    let changed = false;
    for (const i of all) if (!v[i]) { v[i] = SHADED; changed = true; }
    if (changed) return true;
  }
  return false;
}

function wayOut(p: Statues, v: Uint8Array): boolean | null {
  const n = v.length;
  const pieces = (skip: number) => {
    const seen = new Uint8Array(n);
    let withEmpty = 0;
    for (let i = 0; i < n; i++) {
      if (i === skip || seen[i] || v[i] === SHADED) continue;
      let has = false;
      const st = [i];
      seen[i] = 1;
      while (st.length) {
        const x = st.pop()!;
        if (v[x] === EMPTY) has = true;
        for (const y of p.nb[x]) if (y !== skip && !seen[y] && v[y] !== SHADED) { seen[y] = 1; st.push(y); }
      }
      if (has) withEmpty++;
    }
    return withEmpty;
  };
  if (pieces(-1) > 1) return null;
  for (let i = 0; i < n; i++) if (!v[i] && pieces(i) > 1) { v[i] = EMPTY; return true; }
  return false;
}

function reduce(p: Statues, v: Uint8Array, maxTier: number, used: Set<string>): boolean {
  for (let guard = 0; guard < 4000; guard++) {
    if (bad(p, v)) return false;
    if (circles(p, v)) { used.add('circles'); continue; }
    if (room(p, v)) { used.add('room'); continue; }
    if (maxTier >= 2 && whichPiece(p, v)) { used.add('which-piece'); continue; }
    if (maxTier >= 3) { const w = wayOut(p, v); if (w === null) return false; if (w) { used.add('way-out'); continue; } }
    return true;
  }
  return !bad(p, v);
}

function whatIf(p: Statues, v: Uint8Array): boolean {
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

export function deductions(p: Statues, state: ArrayLike<number>): Deduction[] {
  const base = Uint8Array.from({ length: p.size * p.size }, (_, i) => state[i] ?? 0);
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
      const tech = [...used].sort((a, b) => TIER[b] - TIER[a])[0] ?? 'room';
      return fresh.map((i) => ({ technique: tech, set: [{ i, v: v[i] }], focus: [i] }));
    }
  }
  return [];
}

export function grade(p: Statues): { tier: number; steps: number } {
  const v = new Uint8Array(p.size * p.size);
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

/** The easiest tier that solves the puzzle outright (0 if none up to 3). */
export function quickTier(p: Statues): number {
  for (const t of [1, 2, 3]) {
    const v = new Uint8Array(p.size * p.size);
    if (!reduce(p, v, t, new Set())) return 0;
    if (v.every((x) => x)) return isSolved(p, v) ? t : 0;
  }
  return 0;
}

export function solutions(p: Statues, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const rec = (v: Uint8Array) => {
    if (out.length >= limit) return;
    if (!reduce(p, v, 2, new Set())) return;
    const i = v.indexOf(0);
    if (i < 0) { if (isSolved(p, v)) out.push(v); return; }
    for (const x of [SHADED, EMPTY]) {
      const t = v.slice();
      t[i] = x;
      rec(t);
      if (out.length >= limit) return;
    }
  };
  rec(new Uint8Array(p.size * p.size));
  return out;
}
export const countSolutions = (p: Statues, limit = 2) => solutions(p, limit).length;

export function isSolved(p: Statues, v: ArrayLike<number>): boolean {
  const N = p.size, n = N * N, u = Uint8Array.from({ length: n }, (_, i) => (v[i] === SHADED ? SHADED : EMPTY));
  for (let i = 0; i < n; i++) if (p.circle[i] && u[i] !== p.circle[i]) return false;
  const { list } = groups(p, u);
  if (list.length !== p.pieces.length) return false;
  const want = p.keys.slice().sort(), got = list.map((c) => keyOf(N, c)).sort();
  if (want.some((k, j) => k !== got[j])) return false;
  const empties = [...u.keys()].filter((i) => u[i] === EMPTY);
  if (!empties.length) return true;
  const seen = new Uint8Array(n), st = [empties[0]];
  seen[empties[0]] = 1;
  let k = 0;
  while (st.length) { const x = st.pop()!; k++; for (const y of p.nb[x]) if (u[y] === EMPTY && !seen[y]) { seen[y] = 1; st.push(y); } }
  return k === empties.length;
}
