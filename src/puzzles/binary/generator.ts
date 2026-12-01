import { makeRng, shuffle } from '../../engine/rng';
import { Binary, contradiction, countSolutions, grade, load } from './engine';

/** A random valid full grid, built cell by cell with backtracking. */
function full(p: Binary, rnd: () => number): number[] | null {
  const N = p.size;
  const v = new Uint8Array(N * N);
  let budget = 200000;
  const rec = (i: number): boolean => {
    if (--budget < 0) return false;
    if (i === N * N) return true;
    for (const x of rnd() < 0.5 ? [1, 2] : [2, 1]) {
      v[i] = x;
      if (!contradiction(p, v) && rec(i + 1)) return true;
    }
    v[i] = 0;
    return false;
  };
  return rec(0) ? Array.from(v) : null;
}

export function generate(N: number, seed: number, maxTier = 5) {
  const rnd = makeRng(seed);
  const base = load({ size: N, givens: new Array(N * N).fill(0) });
  const sol = full(base, rnd);
  if (!sol) return null;
  const givens = sol.slice();
  for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    const keep = givens[i];
    givens[i] = 0;
    if (countSolutions(base, 2, givens) !== 1) { givens[i] = keep; continue; }
    if (maxTier < 5) { const t = grade(load({ size: N, givens })).tier; if (!t || t > maxTier) givens[i] = keep; }
  }
  const p = load({ size: N, givens });
  const g = grade(p);
  if (!g.tier) return null;
  return { d: { size: N, givens }, sol, tier: g.tier, steps: g.steps };
}
