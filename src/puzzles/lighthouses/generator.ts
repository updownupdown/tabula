import { makeRng, shuffle } from '../../engine/rng';
import { check, countSolutions, grade, LHData, load } from './engine';

/**
 * Scatter boats, put lighthouses on every spot that can take one, then take
 * lighthouses away for as long as the answer stays unique and every boat lit.
 */
export function generate(rows: number, cols: number, seed: number, maxTier = 5, density = 0.13) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const near = (i: number, j: number) => Math.abs(Math.floor(i / cols) - Math.floor(j / cols)) <= 1 && Math.abs((i % cols) - (j % cols)) <= 1;
  const boats: number[] = [];
  for (const i of shuffle(Array.from({ length: N }, (_, k) => k), rnd)) {
    if (boats.length >= Math.round(N * density)) break;
    if (boats.some((b) => near(b, i))) continue;
    boats.push(i);
  }
  const sol = new Array(N).fill(0);
  for (const b of boats) sol[b] = 1;
  const spots = Array.from({ length: N }, (_, k) => k).filter((i) => !boats.some((b) => near(b, i)));
  const light = new Array(N).fill(-1);
  // Start with every spot, which pins the answer down, then thin them out.
  for (const i of spots) light[i] = 0;
  const litBy = (i: number) => spots.filter((j) => light[j] >= 0 && (Math.floor(j / cols) === Math.floor(i / cols) || j % cols === i % cols));
  if (boats.some((b) => !litBy(b).length)) return null;
  const count = () => { for (let i = 0; i < N; i++) if (light[i] >= 0) light[i] = boats.filter((b) => Math.floor(b / cols) === Math.floor(i / cols) || b % cols === i % cols).length; };
  count();
  const unique = () => {
    const p = load({ rows, cols, light });
    if (!check(p, sol) || countSolutions(p, 2) !== 1) return false;
    return maxTier >= 5 || grade(p).tier <= maxTier;
  };
  if (!unique()) return null;
  for (const i of shuffle(Array.from({ length: N }, (_, k) => k).filter((k) => light[k] >= 0), rnd)) {
    const keep = light[i];
    light[i] = -1;
    if (boats.some((b) => !litBy(b).length) || !unique()) light[i] = keep;
  }
  const d: LHData = { rows, cols, light: light.slice() };
  const g = grade(load(d));
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps, lights: light.filter((x) => x >= 0).length };
}
