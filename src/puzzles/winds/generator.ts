import { makeRng } from '../../engine/rng';
import { grade, load, solve, type WindsData } from './engine';

/** reach: the longest a line is drawn. */
export function generate(size: number, seed: number, maxTier = 4, reach = size) {
  const rng = makeRng(seed), N = size * size;
  const own = new Array(N).fill(-1), nums = new Array(N).fill(0);
  let left = N;
  while (left) {
    let k: number;
    do k = Math.floor(rng() * N); while (own[k] >= 0);
    own[k] = k; left--;
    for (const [a, b] of [[-1, 0], [0, 1], [1, 0], [0, -1]]) {
      const most = Math.floor(rng() * (reach + 1));
      for (let q = 1; q <= most; q++) {
        const r = Math.floor(k / size) + a * q, c = (k % size) + b * q;
        if (r < 0 || c < 0 || r >= size || c >= size || own[r * size + c] >= 0) break;
        own[r * size + c] = k; nums[k]++; left--;
      }
    }
    // A number with no lines would have to read 0.
    if (!nums[k]) return null;
  }
  const d: WindsData = { rows: size, cols: size, nums }, p = load(d), s = solve(p);
  if (s.count !== 1) return null;
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: s.first!, tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
