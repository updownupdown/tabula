import { makeRng } from '../../engine/rng';
import { EMPTY, grade, load, SHADED, solutions, WeightsData } from './engine';

export function generate(N: number, seed: number, maxTier: number, density = 0.5) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 200; attempt++) {
    const sol = Array.from({ length: N * N }, () => (rnd() < density ? SHADED : EMPTY));
    const d: WeightsData = {
      size: N,
      rows: Array.from({ length: N }, (_, r) => sol.slice(r * N, r * N + N).reduce((a, x, c) => a + (x === SHADED ? c + 1 : 0), 0)),
      cols: Array.from({ length: N }, (_, c) => Array.from({ length: N }, (_, r) => sol[r * N + c]).reduce((a, x, r) => a + (x === SHADED ? r + 1 : 0), 0)),
    };
    const p = load(d);
    if (solutions(p, 2).length !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
