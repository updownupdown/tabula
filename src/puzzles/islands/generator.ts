import { makeRng, shuffle } from '../../engine/rng';
import { grade, IslandsData, LAND, load, SEA, solutions } from './engine';

export interface IslandsShape {
  /** Most cells in one island. */
  maxIsland: number;
  /** Share of the board that ends up land (published boards sit near 0.4). */
  land: number;
  /** Highest share of islands that may be a single cell. */
  ones: number;
}

export const DEFAULT_SHAPE: IslandsShape = { maxIsland: 9, land: 0.4, ones: 0.2 };

/** Island shapes by board size, as the pack uses them: bigger boards get bigger islands. */
export const SHAPES: Record<number, Partial<IslandsShape>> = {
  6: { maxIsland: 5, land: 0.36, ones: 0.3 },
  7: { maxIsland: 7, land: 0.37, ones: 0.25 },
  8: { maxIsland: 8, land: 0.38, ones: 0.2 },
  9: { maxIsland: 9, land: 0.4, ones: 0.15 },
  10: { maxIsland: 10, land: 0.42, ones: 0.12 },
};

/**
 * Islands the way published ones are built: fewer, larger islands that wind
 * around each other, with only the odd 1.
 *
 * Start with all sea and break up every 2×2 pool with land, nearly always by
 * growing an island that already touches the pool, so islands get long and
 * bendy rather than scattered dots. Then grow the smallest islands until the
 * board is about as much land as a published one. Islands stay apart and the
 * sea stays in one piece throughout. Each island gets its number at a random
 * cell; if the puzzle has more than one answer, other spots for the numbers
 * are tried before the shape is thrown away.
 */
export function generate(rows: number, cols: number, seed: number, maxTier = 5, shape: Partial<IslandsShape> = {}) {
  const sh = { ...DEFAULT_SHAPE, ...shape };
  const rnd = makeRng(seed);
  const N = rows * cols;
  const base = load({ rows, cols, clues: new Array(N).fill(0) });
  const isl = new Int32Array(N).fill(-1);
  const size: number[] = [];
  const seaConnected = () => {
    const start = isl.indexOf(-1);
    if (start < 0) return false;
    const seen = new Uint8Array(N);
    const st = [start];
    seen[start] = 1;
    let n = 0;
    while (st.length) { const i = st.pop()!; n++; for (const j of base.nb[i]) if (!seen[j] && isl[j] < 0) { seen[j] = 1; st.push(j); } }
    return n === isl.filter((x) => x < 0).length;
  };
  const pools = () => {
    const out: number[][] = [];
    for (let r = 0; r + 1 < rows; r++) for (let c = 0; c + 1 < cols; c++) {
      const q = [r * cols + c, r * cols + c + 1, (r + 1) * cols + c, (r + 1) * cols + c + 1];
      if (q.every((i) => isl[i] < 0)) out.push(q);
    }
    return out;
  };
  /** The island cell i would join (-2 if it would join two, -1 if none). */
  const joins = (i: number) => {
    const near = new Set(base.nb[i].map((j) => isl[j]).filter((x) => x >= 0));
    return near.size > 1 ? -2 : near.size ? [...near][0] : -1;
  };
  const put = (i: number, k: number) => {
    isl[i] = k < 0 ? size.length : k;
    if (!seaConnected()) { isl[i] = -1; return false; }
    if (k < 0) size.push(1); else size[k]++;
    return true;
  };
  for (let guard = 0; guard < N * 8; guard++) {
    const ps = pools();
    if (!ps.length) break;
    const q = ps[Math.floor(rnd() * ps.length)];
    const grow: [number, number][] = [], fresh: number[] = [];
    for (const i of shuffle(q.slice(), rnd)) {
      const k = joins(i);
      if (k >= 0 && size[k] < sh.maxIsland) grow.push([i, k]);
      else if (k === -1) fresh.push(i);
    }
    // Grow the smaller island first, so sizes stay mixed rather than one island swallowing the board.
    grow.sort((a, b) => size[a[1]] - size[b[1]]);
    let placed = false;
    if (rnd() < 0.92) for (const [i, k] of grow) if ((placed = put(i, k))) break;
    if (!placed) for (const i of fresh) if ((placed = put(i, -1))) break;
    if (!placed) for (const [i, k] of grow) if ((placed = put(i, k))) break;
    if (!placed) return null;
  }
  if (pools().length) return null;
  // Grow islands, smallest first, until the board is land enough and few islands are single cells.
  const target = Math.round(N * sh.land);
  for (let guard = 0; guard < N * 4; guard++) {
    const landN = size.reduce((a, x) => a + x, 0);
    const ones = size.filter((x) => x === 1).length;
    if (landN >= target && ones <= sh.ones * size.length) break;
    const order = shuffle(size.map((_, k) => k), rnd).sort((a, b) => size[a] - size[b]);
    let grew = false;
    for (const k of order.slice(0, 4)) {
      if (size[k] >= sh.maxIsland) continue;
      const edge = shuffle(Array.from({ length: N }, (_, i) => i).filter((i) => isl[i] < 0 && joins(i) === k), rnd);
      for (const i of edge) if ((grew = put(i, k))) break;
      if (grew) break;
    }
    if (!grew) break;
  }
  if (size.filter((x) => x === 1).length > Math.ceil(sh.ones * size.length)) return null;
  const cellsOf = size.map((_, k) => Array.from({ length: N }, (_, i) => i).filter((i) => isl[i] === k));
  const sol = Array.from(isl, (x) => (x >= 0 ? LAND : SEA));
  // Number each island at a random cell. While another answer exists, move numbers onto cells that are
  // land here but sea in the other answers found so far: a number on sea rules an answer out.
  const clues = new Array(N).fill(0);
  const at = cellsOf.map((cells) => cells[Math.floor(rnd() * cells.length)]);
  const others: Uint8Array[] = [];
  const kills = (o: Uint8Array) => at.some((i) => o[i] === SEA);
  for (let attempt = 0; attempt < 24; attempt++) {
    clues.fill(0);
    cellsOf.forEach((cells, k) => (clues[at[k]] = cells.length));
    const d: IslandsData = { rows, cols, clues: clues.slice() };
    const p = load(d);
    const r = solutions(p, 2, 20000);
    if (!r.complete && r.sols.length < 2) return null;
    const other = r.sols.find((x) => x.some((y, i) => y !== sol[i]));
    if (!other) {
      const g = grade(p, maxTier);
      return g.tier ? { d, sol, tier: g.tier, steps: g.steps, techs: g.techs } : null;
    }
    others.push(other);
    // The move that rules out the most answers found so far, without letting an earlier one back in.
    let best: [number, number][] = [], bestN = -1;
    cellsOf.forEach((cells, k) => {
      if (other.every((_, i) => !cells.includes(i) || other[i] === LAND)) return;
      for (const i of cells) {
        if (other[i] !== SEA) continue;
        const was = at[k];
        at[k] = i;
        const n = others.filter(kills).length;
        at[k] = was;
        if (n > bestN) { bestN = n; best = [[k, i]]; } else if (n === bestN) best.push([k, i]);
      }
    });
    if (!best.length) return null;
    const [k, i] = best[Math.floor(rnd() * best.length)];
    at[k] = i;
  }
  return null;
}
