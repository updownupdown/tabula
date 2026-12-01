import { makeRng } from '../../engine/rng';
import { grade, load, MINE, MinesData, neighbours, SAFE } from './engine';

/**
 * Scatter mines away from a starting cell, so the board opens with a clear
 * patch, then keep it only if logic alone can clear the rest.
 */
export function generate(rows: number, cols: number, mines: number, seed: number) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const nb = neighbours(rows, cols);
  const start = Math.floor(rows / 2 + (rnd() - 0.5) * rows * 0.5) * cols + Math.floor(cols / 2 + (rnd() - 0.5) * cols * 0.5);
  const keepClear = new Set([start, ...nb[start]]);
  const sol = new Array(N).fill(SAFE);
  let placed = 0;
  for (let guard = 0; placed < mines && guard < N * 50; guard++) {
    const i = Math.floor(rnd() * N);
    if (sol[i] === MINE || keepClear.has(i)) continue;
    sol[i] = MINE;
    placed++;
  }
  const d: MinesData = { rows, cols, start };
  const g = grade(load(d, sol));
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps };
}
