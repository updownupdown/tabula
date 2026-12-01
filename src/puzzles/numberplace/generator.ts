import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, fullGrid, grade, load, NPData } from './engine';

/** Remove givens (in symmetric pairs) while the answer stays unique. */
export function generate(size: number, seed: number, target = 0) {
  const rnd = makeRng(seed);
  const [bw, bh] = size === 9 ? [3, 3] : size === 6 ? [3, 2] : [2, 2];
  const base = load({ size, bw, bh, givens: new Array(size * size).fill(0) });
  const sol = fullGrid(base, rnd);
  const givens = sol.slice();
  const N2 = size * size;
  for (const i of shuffle(Array.from({ length: Math.ceil(N2 / 2) }, (_, k) => k), rnd)) {
    const j = N2 - 1 - i;
    const keep = [givens[i], givens[j]];
    givens[i] = 0; givens[j] = 0;
    if (countSolutions(base, 2, givens) !== 1) { givens[i] = keep[0]; givens[j] = keep[1]; }
    if (target && givens.filter(Boolean).length <= target) break;
  }
  const d: NPData = { size, bw, bh, givens };
  const g = grade(load(d));
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps, clues: givens.filter(Boolean).length };
}
