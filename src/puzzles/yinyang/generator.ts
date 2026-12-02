import { makeRng, shuffle } from '../../engine/rng';
import { BLACK, contradiction, countSolutions, grade, load, WHITE, YinYang } from './engine';

/**
 * A random valid colouring: fill cell by cell in random colours, backing up
 * whenever the partial grid already breaks a rule, then loosen it with random
 * flips that keep it valid.
 */
export function colouring(N: number, rnd: () => number): number[] | null {
  const p = load({ size: N, givens: [] });
  const v = new Uint8Array(N * N);
  let nodes = 0;
  const rec = (i: number): boolean => {
    if (i === N * N) return true;
    if (++nodes > 50000) return false;
    for (const x of rnd() < 0.5 ? [BLACK, WHITE] : [WHITE, BLACK]) {
      v[i] = x;
      if (!contradiction(p, v) && rec(i + 1)) return true;
    }
    v[i] = 0;
    return false;
  };
  if (!rec(0)) return null;
  for (let k = 0; k < N * N * 20; k++) {
    const i = Math.floor(rnd() * N * N);
    v[i] = v[i] === BLACK ? WHITE : BLACK;
    if (contradiction(p, v)) v[i] = v[i] === BLACK ? WHITE : BLACK;
  }
  return Array.from(v);
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const sol = colouring(N, rnd);
  if (!sol) return null;
  const build = (gs: number[]): YinYang => {
    const givens = new Array(N * N).fill(0);
    for (const i of gs) givens[i] = sol[i];
    return load({ size: N, givens });
  };
  const order = shuffle(Array.from({ length: N * N }, (_, i) => i), rnd);
  const gs: number[] = [];
  for (const i of order) {
    gs.push(i);
    if (gs.length >= N && countSolutions(build(gs)) === 1) break;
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
  return { d: { size: N, givens: p.givens }, sol, tier: g.tier, steps: g.steps };
}
