import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, Dots, dotFor, grade, load } from './engine';

function latin(N: number, rnd: () => number): number[] {
  const g = new Array(N * N).fill(0);
  const ok = (i: number, d: number) => {
    const r = Math.floor(i / N), c = i % N;
    for (let k = 0; k < N; k++) if (g[r * N + k] === d || g[k * N + c] === d) return false;
    return true;
  };
  const fill = (i: number): boolean => {
    if (i === N * N) return true;
    for (const d of shuffle(Array.from({ length: N }, (_, k) => k + 1), rnd)) {
      if (!ok(i, d)) continue;
      g[i] = d;
      if (fill(i + 1)) return true;
      g[i] = 0;
    }
    return false;
  };
  fill(0);
  return g;
}

/** Every dot shown; as few givens as keep the answer unique and the grade in range. */
export function generate(N: number, seed: number, maxTier = 5) {
  const rnd = makeRng(seed);
  const sol = latin(N, rnd);
  const base = load({ size: N, givens: new Array(N * N).fill(0), dots: [] });
  const dots = base.ends.map(([a, b]) => dotFor(sol[a], sol[b]));
  const build = (gs: number[]): Dots => {
    const givens = new Array(N * N).fill(0);
    for (const i of gs) givens[i] = sol[i];
    return load({ size: N, givens, dots });
  };
  const order = shuffle(Array.from({ length: N * N }, (_, i) => i), rnd);
  const gs: number[] = [];
  for (const i of order) {
    if (countSolutions(build(gs)) === 1) break;
    gs.push(i);
  }
  if (maxTier < 5) {
    for (const i of order) {
      const g = grade(build(gs)).tier;
      if (g && g <= maxTier) break;
      if (!gs.includes(i)) gs.push(i);
    }
  }
  for (const i of shuffle(gs.slice(), rnd)) {
    const t = gs.filter((x) => x !== i);
    if (countSolutions(build(t)) !== 1) continue;
    const g = grade(build(t)).tier;
    if (!g || g > maxTier) continue;
    gs.splice(gs.indexOf(i), 1);
  }
  const p = build(gs);
  const g = grade(p);
  if (!g.tier || g.tier > maxTier) return null;
  return { d: { size: N, givens: p.givens, dots }, sol, tier: g.tier, steps: g.steps };
}
