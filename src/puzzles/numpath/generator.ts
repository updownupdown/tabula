import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, NumPathData } from './engine';

/** A random path through every cell, stepping to touching cells (Warnsdorff with random ties). */
function walk(R: number, C: number, rnd: () => number): number[] | null {
  const p = load({ rows: R, cols: C, givens: [] });
  const n = R * C;
  for (let attempt = 0; attempt < 200; attempt++) {
    const seen = new Uint8Array(n);
    let at = Math.floor(rnd() * n);
    const path = [at]; seen[at] = 1;
    while (path.length < n) {
      const opts = shuffle(p.nb[at].filter((j) => !seen[j]), rnd);
      if (!opts.length) break;
      const free = (j: number) => p.nb[j].filter((x) => !seen[x]).length;
      opts.sort((a, b) => free(a) - free(b) + (rnd() - 0.5) * 1.2);
      at = opts[0]; seen[at] = 1; path.push(at);
    }
    if (path.length === n) return path;
  }
  return null;
}

export function generate(R: number, C: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 10; attempt++) {
    const path = walk(R, C, rnd);
    if (!path) continue;
    const n = R * C;
    const sol = new Array(n).fill(0);
    path.forEach((c, k) => { sol[c] = k + 1; });
    const d: NumPathData = { rows: R, cols: C, givens: sol.slice() };
    for (const c of shuffle(Array.from({ length: n }, (_, k) => k), rnd)) {
      if (sol[c] === 1 || sol[c] === n) continue;
      const keep = d.givens[c];
      d.givens[c] = 0;
      const p = load(d);
      if (countSolutions(p) !== 1) { d.givens[c] = keep; continue; }
      if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) { d.givens[c] = keep; continue; } }
    }
    const p = load(d);
    const g = grade(p);
    if (!g.tier) continue;
    return { d, sol, tier: g.tier, steps: g.steps, givens: d.givens.filter(Boolean).length };
  }
  return null;
}
