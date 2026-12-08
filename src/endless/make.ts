/* eslint-disable @typescript-eslint/no-explicit-any */
/**
 * Makes one fresh puzzle of a given difficulty, the same way the numbered
 * packs were made: pick one of the level's board settings, then generate
 * until a puzzle passes that level's test. Runs in a worker (see worker.ts).
 */
import { makeRng } from '../engine/rng';
import { TENT } from '../engine/tents/model';
import { RECIPES } from './recipes';
import type { Recipe } from './types';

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

/** quick: avoid the level's slow board settings, when it has quicker ones. */
export async function makeFresh(type: string, grade: number, seed: number, quick: boolean): Promise<Fresh> {
  const r = recipeFor(type);
  if (!r) throw new Error(`No Endless recipe for ${type}`);
  const m = await r.load();
  let rows = r.rows.filter((x) => x.grade === grade);
  if (!rows.length) throw new Error(`${type} has no grade ${grade}`);
  if (quick && rows.some((x) => !x.slow)) rows = rows.filter((x) => !x.slow);
  const rng = makeRng(seed);
  const row = rows[Math.floor(rng() * rows.length)];
  const seedAt = (k: number) => 1 + ((seed + k * 7919) % 2_000_000_000);
  if (r.pick) {
    // Grade by comparison: keep the easiest, middle or hardest of four candidates.
    const c: { s: number; g: { d: unknown; sol: number[]; score?: number } }[] = [];
    for (let k = 0; c.length < 4 && k < MAX_TRIES; k++) {
      const g = r.make(m, row, seedAt(k));
      if (g) c.push({ s: seedAt(k), g });
    }
    if (!c.length) throw new Error('No puzzle found');
    c.sort((a, b) => (a.g.score ?? 0) - (b.g.score ?? 0));
    const at = row.pick === 'easy' ? 0 : row.pick === 'hard' ? c.length - 1 : c.length >> 1;
    return { grade, seed: c[at].s, d: c[at].g.d, sol: c[at].g.sol };
  }
  for (let k = 0; k < MAX_TRIES; k++) {
    const g = r.make(m, row, seedAt(k));
    if (g) return { grade, seed: seedAt(k), d: g.d, sol: g.sol };
  }
  throw new Error('No puzzle found');
}
