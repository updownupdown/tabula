import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, slotsOf, solve, type NumfitData } from './engine';

/** digits: how many different digits the numbers use. Fewer makes more numbers look alike, so harder. */
export function generate(size: number, digits: number, seed: number, maxTier = 4) {
  const rng = makeRng(seed), N = size * size, dark = new Uint8Array(N);
  const near = (i: number) => { const r = Math.floor(i / size), c = i % size; return [r > 0 ? i - size : -1, r < size - 1 ? i + size : -1, c > 0 ? i - 1 : -1, c < size - 1 ? i + 1 : -1].filter((x) => x >= 0); };
  // Dark cells in half-turn pairs, as in a crossword, keeping every entry crossed and the grid in one piece.
  const want = Math.round(N * (0.2 + rng() * 0.06));
  let n = 0;
  for (const i of shuffle([...Array(N).keys()], rng)) {
    if (n >= want) break;
    const j = N - 1 - i;
    if (dark[i]) continue;
    dark[i] = dark[j] = 1;
    const open = [...dark.keys()].filter((x) => !dark[x]);
    const ok = open.every((x) => {
      const r = Math.floor(x / size), c = x % size;
      const h = (c > 0 && !dark[x - 1]) || (c < size - 1 && !dark[x + 1]), v = (r > 0 && !dark[x - size]) || (r < size - 1 && !dark[x + size]);
      return h && v;
    });
    const seen = new Set([open[0]]);
    for (const x of seen) for (const y of near(x)) if (!dark[y]) seen.add(y);
    if (ok && seen.size === open.length) n += i === j ? 1 : 2; else dark[i] = dark[j] = 0;
  }
  const slots = slotsOf(size, size, dark);
  if (slots.some((s) => s.length > 8)) return null;
  const pool = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9], rng).slice(0, digits);
  const sol = Array.from(dark, (x) => (x ? 0 : pool[Math.floor(rng() * digits)]));
  const words = slots.map((s) => s.map((i) => sol[i]).join(''));
  if (new Set(words).size < words.length) return null;
  const list = words.slice().sort((a, b) => a.length - b.length || +a - +b);
  const d: NumfitData = { rows: size, cols: size, dark: [...dark.keys()].filter((i) => dark[i]), list, givens: new Array(N).fill(0) };
  let s = solve(load(d));
  if (s.count !== 1) {
    // One number printed in place breaks a mirror image, or a tie.
    const k = Math.floor(rng() * slots.length);
    for (const i of slots[k]) d.givens[i] = sol[i];
    s = solve(load(d));
    if (s.count !== 1) return null;
  }
  const g = grade(load(d), maxTier);
  return g.tier ? { d, sol, tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
