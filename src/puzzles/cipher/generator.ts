import { makeRng, shuffle } from '../../engine/rng';
import { type CipherData, grade, load, solve } from './engine';

/** lens: how many digits each added number has. least: fewest different letters worth keeping. known: letters given away. */
export function generate(lens: number[], least: number, seed: number, maxTier = 4, known = 0) {
  const rng = makeRng(seed);
  const nums = lens.map((n) => Math.floor((1 + 9 * rng()) * 10 ** (n - 1)));
  // Letters in the order the digits come up, from a shuffled run of the alphabet with no look-alikes.
  const abc = shuffle([...'ABCDEFGHKLMNPRSTUVWXY'], rng), map = new Map<string, string>();
  const word = (x: number) => [...String(x)].map((d) => { if (!map.has(d)) map.set(d, abc[map.size]); return map.get(d)!; }).join('');
  const adds = nums.map(word), sum = word(nums.reduce((a, b) => a + b));
  if (map.size < least || new Set(adds).size < adds.length) return null;
  const d: CipherData = { adds, sum };
  if (known) d.known = Object.fromEntries(shuffle([...map], rng).slice(0, known).map(([x, l]) => [l, +x]));
  const p = load(d), s = solve(p);
  if (s.count !== 1) return null;
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: s.first!, tier: g.tier, steps: g.steps, hard: g.hard, letters: map.size } : null;
}
