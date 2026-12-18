/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Makes one fresh puzzle of a given difficulty, the same way the numbered
 * packs were made: pick one of the level's board settings, generate a few
 * puzzles that pass that level's test, and keep the one that is most fun to
 * solve (see fun.ts), as the packs were re-picked. Runs in a worker (see worker.ts).
 */
import { makeRng } from '../engine/rng';
import { TENT } from '../engine/tents/model';
import { RECIPES } from './recipes';
import { funScore, trace } from './fun';
import type { Made, Recipe } from './types';

const TENTS: Recipe = {
  load: () => import('../engine/tents/generator'),
  // The Tents pack (scripts/generate-tents.ts and renumber-tents.ts): grade is the hardest technique tier.
  rows: [
    { grade: 2, size: 6, density: 0.2 }, { grade: 2, size: 8, density: 0.2 }, { grade: 2, size: 10, density: 0.2 },
    { grade: 3, size: 8, density: 0.2 }, { grade: 3, size: 10, density: 0.2 }, { grade: 3, size: 12, density: 0.2 },
    { grade: 4, size: 10, density: 0.2 }, { grade: 4, size: 12, density: 0.2 },
    { grade: 5, size: 14, density: 0.16 }, { grade: 5, size: 14, density: 0.18 },
  ],
  make: (m, row, seed) => {
    const g = m.generate(row.size, row.size, seed, row.density);
    if (!g || Math.max(g.grade, 2) !== row.grade) return null;
    const tents: number[] = [];
    g.solution.forEach((v: number, i: number) => v === TENT && tents.push(i));
    return { d: { rows: g.puzzle.rows, cols: g.puzzle.cols, trees: g.puzzle.trees, rowClues: g.puzzle.rowClues, colClues: g.puzzle.colClues, tents }, sol: [] };
  },
};

export const recipeFor = (type: string): Recipe | undefined => (type === 'tents' ? TENTS : RECIPES[type]);

export interface Fresh {
  grade: number;
  seed: number;
  d: any;
  sol: number[];
}

const MAX_TRIES = 20000;

/**
 * How many candidates to compare for fun, and how long to keep looking once
 * the first is found. A player waiting on a puzzle (quick) gets a short look;
 * the background shelf, which most puzzles come from, gets a longer one.
 * Slow levels simply compare fewer: the first candidate is always kept in the running.
 */
export const FUN_LOOK: { quick: Look; ahead: Look } = {
  // One more try at a slow generator can take seconds on its own, so a waiting player only gets a comparison where they are quick to make.
  quick: { count: 3, min: 1, ms: 700, cheap: 150 },
  ahead: { count: 6, min: 1, ms: 6000 },
};

/**
 * Compare up to count candidates; make at least min of them; past that, keep making more only for ms,
 * and (with cheap) only if the first took less than that many ms. Scoring gets ms too.
 */
export interface Look { count: number; min: number; ms: number; cheap?: number }

type Cand = { s: number; g: Made; fun?: number };

/** Score candidates for fun with the puzzle's own hint steps, and keep the best. */
async function funniest(r: Recipe, cs: Cand[], deadline: number): Promise<Cand> {
  if (cs.length < 2 || !r.rules) return cs[0];
  const rules = await r.rules();
  for (const c of cs) {
    // A trace cut short by the deadline scores 0, so the first candidate wins if there was no time to compare.
    try { c.fun = funScore(trace(rules, c.g.d, c.g.sol, deadline)); } catch { c.fun = 0; }
  }
  return cs.reduce((a, b) => ((b.fun ?? 0) > (a.fun ?? 0) ? b : a));
}

/** quick: avoid the level's slow board settings, when it has quicker ones. */
export async function makeFresh(type: string, grade: number, seed: number, quick: boolean, look: Look = quick ? FUN_LOOK.quick : FUN_LOOK.ahead): Promise<Fresh> {
  const r = recipeFor(type);
  if (!r) throw new Error(`No Endless recipe for ${type}`);
  const m = await r.load();
  let rows = r.rows.filter((x) => x.grade === grade);
  if (!rows.length) throw new Error(`${type} has no grade ${grade}`);
  if (quick && rows.some((x) => !x.slow)) rows = rows.filter((x) => !x.slow);
  const rng = makeRng(seed);
  const row = rows[Math.floor(rng() * rows.length)];
  const seedAt = (k: number) => 1 + ((seed + k * 7919) % 2_000_000_000);
  const t0 = performance.now();
  /** Make up to `want` candidates; past the first `need`, only while there is time left to look. */
  const gather = (want: number, need: number) => {
    const c: Cand[] = [];
    let firstMs = 0;
    for (let k = 0; c.length < want && k < MAX_TRIES; k++) {
      if (c.length >= need && (performance.now() - t0 > look.ms || (look.cheap !== undefined && firstMs > look.cheap))) break;
      const g = r.make(m, row, seedAt(k));
      if (g && c.push({ s: seedAt(k), g }) === 1) firstMs = performance.now() - t0;
    }
    if (!c.length) throw new Error('No puzzle found');
    return c;
  };
  if (r.pick) {
    // Grade by comparison: rank candidates by difficulty and keep the easiest, middle or hardest quarter
    // (one of four, as before, when there was no time for more), then the most fun within it.
    const c = gather(4 * Math.max(1, Math.round(look.count / 3)), 4);
    c.sort((a, b) => (a.g.score ?? 0) - (b.g.score ?? 0));
    const q = Math.max(1, Math.floor(c.length / 4));
    const from = row.pick === 'easy' ? 0 : row.pick === 'hard' ? c.length - q : (c.length - q + 1) >> 1;
    const best = await funniest(r, c.slice(from, from + q), performance.now() + look.ms);
    return { grade, seed: best.s, d: best.g.d, sol: best.g.sol };
  }
  const c = gather(look.count, look.min);
  const best = await funniest(r, c, performance.now() + look.ms);
  return { grade, seed: best.s, d: best.g.d, sol: best.g.sol };
}
