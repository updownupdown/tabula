import { makeRng, shuffle } from '../../engine/rng';
import { grade, HONEST, LIAR, load, solve, type LiarsData } from './engine';

/** near: how close to the truth a lie stays (a small slip is harder to spot). known: people found out at the start. */
export function generate(size: number, seed: number, maxTier = 4, slip = 2, known = 0) {
  const rng = makeRng(seed), N = size * size;
  const who = Array.from({ length: N }, () => (rng() < 0.36 ? LIAR : HONEST));
  if (!who.includes(LIAR)) return null;
  const near = load({ rows: size, cols: size, says: who }).near;
  const says = who.map((w, i) => {
    const t = near[i].filter((j) => who[j] === LIAR).length;
    if (w === HONEST) return t;
    const lies: number[] = [];
    for (let k = Math.max(0, t - slip); k <= Math.min(near[i].length, t + slip); k++) if (k !== t) lies.push(k);
    return lies[Math.floor(rng() * lies.length)];
  });
  const d: LiarsData = { rows: size, cols: size, says };
  if (known) d.known = shuffle([...who.keys()], rng).slice(0, known).sort((a, b) => a - b).map((i) => [i, who[i]]);
  const p = load(d);
  if (solve(p).count !== 1) return null;
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: who, tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
