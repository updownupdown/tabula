import { makeRng } from '../../engine/rng';
import { ArrowsData, countSolutions, grade, hitCounts, load } from './engine';

/** Random arrows (each must cross the grid), then the counts they make. */
export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const empty = load({ size: N, n: new Array(N * N).fill(0) });
  for (let attempt = 0; attempt < 200; attempt++) {
    const v = Array.from({ length: 4 * N }, (_, a) => {
      const ok = [1, 2, 3].filter((d) => empty.rays[a][d].length > 0);
      return ok[Math.floor(rnd() * ok.length)];
    });
    const d: ArrowsData = { size: N, n: hitCounts(empty, v) };
    const p = load(d);
    if (countSolutions(p) !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    return { d, sol: v, tier: g.tier, steps: g.steps };
  }
  return null;
}
