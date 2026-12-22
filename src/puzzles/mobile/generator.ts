import { makeRng, shuffle } from '../../engine/rng';
import { type Bar, grade, load, solve, type MobileData } from './engine';
import { plan } from './layout';

export function generate(n: number, seed: number, maxTier = 4) {
  const rng = makeRng(seed);
  let hook = 0;
  const build = (k: number): number | Bar => {
    if (k === 1) return hook++;
    const arms = k >= 3 && rng() < 0.35 ? 3 : 2;
    const share = new Array(arms).fill(1);
    for (let i = 0; i < k - arms; i++) share[Math.floor(rng() * arms)]++;
    let at: number[];
    do at = shuffle([-4, -3, -2, -1, 1, 2, 3, 4], rng).slice(0, arms).sort((a, b) => a - b); while (at[0] > 0 || at[arms - 1] < 0);
    return { at, on: share.map(build) };
  };
  const d: MobileData = { n, top: build(n) as Bar };
  const p = load(d);
  // Bars stacked too deep don't fit on a phone, and two weights at equal distances could never balance.
  const deep = (b: number | Bar): number => (typeof b === 'number' ? 0 : 1 + Math.max(...b.on.map(deep)));
  if (deep(d.top) > 4 || p.bars.some((b) => b.length === 2 && b[0][1] === -b[1][1])) return null;
  const s = solve(p);
  if (s.count !== 1) return null;
  // It has to be readable on a phone: neither too wide nor too deep.
  const q = plan(d.top);
  if (q.l + q.r > 8 || q.h > 7.5) return null;
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: s.first!, tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
