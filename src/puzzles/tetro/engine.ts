/**
 * Tetrominoes: shade exactly four connected cells in every outlined region,
 * making one tetromino per region. Two tetrominoes of the same shape (turns
 * and mirror images count as the same) never touch side by side across a
 * region border. All shaded cells form one connected piece, and no 2×2 block
 * is ever fully shaded.
 *
 * Cell values while solving: 0 unknown, 1 shaded, 2 white.
 * The solver keeps, for every region, the list of tetromino placements that
 * still fit, and reads cell facts off those lists.
 */
import type { Deduction, Technique } from '../kit';

export interface TetroData { rows: number; cols: number; region: number[] }
export interface Placement { cells: number[]; shape: number }
export interface Tetro extends TetroData {
  nb: number[][];
  cells: number[][];
  /** Every placement that fits inside each region. */
  fits: Placement[][];
  /** Top-left corners of every 2×2 block. */
  squares: number[][];
}

export const SHADED = 1, WHITE = 2;
/** L, I, T, S, by index. */
export const SHAPES = ['L', 'I', 'T', 'S'];

const BASE: [number, number][][] = [
  [[0, 0], [1, 0], [2, 0], [2, 1]],
  [[0, 0], [1, 0], [2, 0], [3, 0]],
  [[0, 0], [0, 1], [0, 2], [1, 1]],
  [[0, 1], [0, 2], [1, 0], [1, 1]],
];

/** Every distinct orientation of each shape, normalised to its top-left. */
export const ORIENTS: { shape: number; cells: [number, number][] }[] = (() => {
  const out: { shape: number; cells: [number, number][] }[] = [];
  BASE.forEach((b, shape) => {
    const seen = new Set<string>();
    let cur = b;
    for (let m = 0; m < 2; m++) {
      for (let r = 0; r < 4; r++) {
        cur = cur.map(([y, x]) => [x, -y]);
        const minY = Math.min(...cur.map((p) => p[0])), minX = Math.min(...cur.map((p) => p[1]));
        const norm = cur.map(([y, x]) => [y - minY, x - minX] as [number, number]).sort((a, c) => a[0] - c[0] || a[1] - c[1]);
        const key = JSON.stringify(norm);
        if (!seen.has(key)) { seen.add(key); out.push({ shape, cells: norm }); }
      }
      cur = cur.map(([y, x]) => [y, -x]);
    }
  });
  return out;
})();

/** Neighbours and 2x2 blocks depend only on the board size: shared between loads (the generator loads often). */
const GRIDS = new Map<string, { nb: number[][]; squares: number[][] }>();
function grid(R: number, C: number) {
  const key = `${R}x${C}`;
  let g = GRIDS.get(key);
  if (!g) {
    const nb: number[][] = [];
    for (let i = 0; i < R * C; i++) {
      const r = Math.floor(i / C), c = i % C;
      nb.push([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < R && b < C).map(([a, b]) => a * C + b));
    }
    const squares: number[][] = [];
    for (let r = 0; r + 1 < R; r++) for (let c = 0; c + 1 < C; c++) { const i = r * C + c; squares.push([i, i + 1, i + C, i + C + 1]); }
    g = { nb, squares };
    GRIDS.set(key, g);
  }
  return g;
}

export function load(d: TetroData): Tetro {
  const R = d.rows, C = d.cols;
  const { nb, squares } = grid(R, C);
  const cells: number[][] = [];
  d.region.forEach((g, i) => { (cells[g] ??= []).push(i); });
  const fits: Placement[][] = cells.map((cs, g) => {
    const out: Placement[] = [];
    for (const a of cs) {
      const r0 = Math.floor(a / C), c0 = a % C;
      for (const o of ORIENTS) {
        // Anchor each orientation's first cell on a.
        const [fy, fx] = o.cells[0];
        const idx: number[] = [];
        for (const [y, x] of o.cells) {
          const yy = r0 + y - fy, xx = c0 + x - fx;
          if (yy < 0 || xx < 0 || yy >= R || xx >= C || d.region[yy * C + xx] !== g) break;
          idx.push(yy * C + xx);
        }
        if (idx.length === o.cells.length) out.push({ cells: idx.sort((p, q) => p - q), shape: o.shape });
      }
    }
    return out;
  });
  return { ...d, nb, cells, fits, squares };
}

export const TECHNIQUES: Technique[] = [
  { id: 'overlap', name: 'Every fit agrees', tier: 1, summary: 'Every tetromino that still fits in the region covers this cell, so it is shaded. A cell none of them reach is white.' },
  { id: 'no-square', name: 'No 2×2 block', tier: 2, summary: 'A shape that would fill a 2×2 block with cells already shaded can’t be the answer, which narrows the region down.' },
  { id: 'same-shape', name: 'Same shapes never touch', tier: 3, summary: 'A shape here would touch a matching shape next door, or leave the neighbour region with nothing that fits, so it is ruled out.' },
  { id: 'stay-connected', name: 'Stay connected', tier: 4, summary: 'A shape that would cut the shaded cells into separate pieces is ruled out.' },
  { id: 'what-if', name: 'What if', tier: 5, summary: 'Imagine the cell one way and follow the easier steps. If that breaks a rule, it must be the other way.' },
];
const TIER: Record<string, number> = Object.fromEntries(TECHNIQUES.map((t) => [t.id, t.tier]));

type Step = { technique: string; set: { i: number; v: number }[]; focus: number[] };

const touches = (p: Tetro, a: Placement, b: Placement) => a.cells.some((x) => p.nb[x].some((y) => b.cells.includes(y)));

/** Two placements in different regions that can't both be the answer. */
function clash(p: Tetro, a: Placement, b: Placement): boolean {
  if (a.shape === b.shape && touches(p, a, b)) return true;
  const s = new Set([...a.cells, ...b.cells]);
  return p.squares.some((q) => q.every((x) => s.has(x)));
}

/** Placements consistent with the grid, using rules up to the given tier. */
export function candidates(p: Tetro, v: ArrayLike<number>, tier: number): Placement[][] {
  let cand = p.fits.map((fs, g) => fs.filter((f) =>
    f.cells.every((x) => v[x] !== WHITE) && p.cells[g].every((x) => v[x] !== SHADED || f.cells.includes(x))));
  if (tier >= 2) {
    cand = cand.map((fs) => fs.filter((f) => {
      const s = new Set(f.cells);
      return !p.squares.some((q) => q.every((x) => s.has(x) || v[x] === SHADED));
    }));
  }
  if (tier >= 3) {
    const nbRegions = p.cells.map((cs, g) => [...new Set(cs.flatMap((x) => p.nb[x]).map((y) => p.region[y]).filter((h) => h !== g))]);
    for (let changed = true, guard = 0; changed && guard < 50; guard++) {
      changed = false;
      cand = cand.map((fs, g) => {
        const keep = fs.filter((f) => nbRegions[g].every((h) => cand[h].some((o) => !clash(p, f, o))));
        if (keep.length !== fs.length) changed = true;
        return keep;
      });
    }
  }
  if (tier >= 4) {
    cand = cand.map((fs, g) => fs.filter((f) => {
      // Shade f, whiten the rest of the region, and check every shaded
      // cell can still reach every other through cells not yet white.
      const w = Uint8Array.from(v);
      for (const x of p.cells[g]) w[x] = WHITE;
      for (const x of f.cells) w[x] = SHADED;
      return reachable(p, w);
    }));
  }
  return cand;
}

/** All shaded cells lie in one piece of non-white cells. */
function reachable(p: Tetro, v: ArrayLike<number>): boolean {
  const n = v.length;
  let start = -1, total = 0;
  for (let i = 0; i < n; i++) if (v[i] === SHADED) { total++; if (start < 0) start = i; }
  if (start < 0) return true;
  const seen = new Uint8Array(n), st = [start];
  seen[start] = 1;
  let got = 0;
  while (st.length) {
    const i = st.pop()!;
    if (v[i] === SHADED) got++;
    for (const j of p.nb[i]) if (!seen[j] && v[j] !== WHITE) { seen[j] = 1; st.push(j); }
  }
  return got === total;
}

function cellStep(p: Tetro, v: ArrayLike<number>, cand: Placement[][], technique: string): Step | null {
  for (let g = 0; g < p.cells.length; g++) {
    const fs = cand[g];
    if (!fs.length) continue;
    const sh: number[] = [], wh: number[] = [];
    for (const x of p.cells[g]) {
      if (v[x] !== 0) continue;
      const k = fs.filter((f) => f.cells.includes(x)).length;
      if (k === fs.length) sh.push(x); else if (k === 0) wh.push(x);
    }
    if (sh.length || wh.length) {
      const set = [...sh.map((i) => ({ i, v: SHADED })), ...wh.map((i) => ({ i, v: WHITE }))];
      return { technique, set, focus: p.cells[g] };
    }
  }
  return null;
}

const RULES: [number, string][] = [[1, 'overlap'], [2, 'no-square'], [3, 'same-shape'], [4, 'stay-connected']];

export function contradiction(p: Tetro, v: ArrayLike<number>): boolean {
  for (const q of p.squares) if (q.every((x) => v[x] === SHADED)) return true;
  if (!reachable(p, v)) return true;
  return candidates(p, v, 1).some((fs) => !fs.length);
}

function stepAt(p: Tetro, v: ArrayLike<number>, maxTier: number): Step | null {
  for (const [t, id] of RULES) {
    if (t > maxTier) break;
    const cand = candidates(p, v, t);
    if (cand.some((fs) => !fs.length)) return null;
    const s = cellStep(p, v, cand, id);
    if (s) return s;
  }
  return null;
}

function propagate(p: Tetro, v: Uint8Array, maxTier: number): boolean {
  for (let guard = 0; guard < 400; guard++) {
    if (contradiction(p, v)) return false;
    if (candidates(p, v, maxTier).some((fs) => !fs.length)) return false;
    const s = stepAt(p, v, maxTier);
    if (!s) return true;
    for (const x of s.set) v[x.i] = x.v;
  }
  return true;
}

function whatIf(p: Tetro, v: ArrayLike<number>): Step | null {
  for (let i = 0; i < v.length; i++) {
    if (v[i] !== 0) continue;
    for (const guess of [SHADED, WHITE]) {
      const t = Uint8Array.from(v);
      t[i] = guess;
      if (!propagate(p, t, 4)) return { technique: 'what-if', set: [{ i, v: guess === SHADED ? WHITE : SHADED }], focus: [i] };
    }
  }
  return null;
}

export function deductions(p: Tetro, v: ArrayLike<number>): Deduction[] {
  if (contradiction(p, v)) return [];
  const s = stepAt(p, v, 4) ?? whatIf(p, v);
  return s ? [s] : [];
}

/** The shaded cells of a region if they make a tetromino, with its shape. */
export function pieceIn(p: Tetro, v: ArrayLike<number>, g: number): Placement | null {
  const sh = p.cells[g].filter((x) => v[x] === SHADED);
  if (sh.length !== 4) return null;
  return p.fits[g].find((f) => f.cells.every((x, k) => x === sh[k])) ?? null;
}

export function isSolved(p: Tetro, v: ArrayLike<number>): boolean {
  const pieces = p.cells.map((_, g) => pieceIn(p, v, g));
  if (pieces.some((f) => !f)) return false;
  for (const q of p.squares) if (q.every((x) => v[x] === SHADED)) return false;
  for (let a = 0; a < pieces.length; a++) for (let b = a + 1; b < pieces.length; b++) {
    if (pieces[a]!.shape === pieces[b]!.shape && touches(p, pieces[a]!, pieces[b]!)) return false;
  }
  const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : WHITE));
  return reachable(p, u);
}

export function grade(p: Tetro): { tier: number; steps: number } {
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

/** Up to `limit` solutions, as cell arrays (1 shaded, 2 white). */
export function solutions(p: Tetro, limit = 2): Uint8Array[] {
  const out: Uint8Array[] = [];
  const G = p.cells.length;
  const chosen: (Placement | null)[] = new Array(G).fill(null);
  const v = new Uint8Array(p.rows * p.cols);
  const rec = () => {
    if (out.length >= limit) return;
    // Fewest remaining fits first.
    let best = -1, bestFs: Placement[] = [];
    for (let g = 0; g < G; g++) {
      if (chosen[g]) continue;
      const fs = p.fits[g].filter((f) => ok(f, g));
      if (!fs.length) return;
      if (best < 0 || fs.length < bestFs.length) { best = g; bestFs = fs; }
    }
    if (best < 0) {
      const u = Uint8Array.from(v, (x) => (x === SHADED ? SHADED : WHITE));
      if (reachable(p, u)) out.push(u);
      return;
    }
    for (const f of bestFs) {
      chosen[best] = f;
      for (const x of f.cells) v[x] = SHADED;
      for (const x of p.cells[best]) if (v[x] !== SHADED) v[x] = WHITE;
      if (reachable(p, v)) rec();
      for (const x of p.cells[best]) v[x] = 0;
      chosen[best] = null;
      if (out.length >= limit) return;
    }
  };
  const ok = (f: Placement, g: number) => {
    const s = new Set(f.cells);
    if (p.squares.some((q) => q.every((x) => s.has(x) || v[x] === SHADED))) return false;
    for (let h = 0; h < G; h++) if (h !== g && chosen[h] && chosen[h]!.shape === f.shape && touches(p, f, chosen[h]!)) return false;
    return true;
  };
  rec();
  return out;
}

export const countSolutions = (p: Tetro, limit = 2) => solutions(p, limit).length;
