import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, nearOf, shapeKey, solve, type TwinsData } from './engine';

/** share: how many of the pieces show a number. */
export function generate(rows: number, cols: number, max: number, seed: number, maxTier = 4, share = 0.7) {
  const rng = makeRng(seed), pick = <T,>(a: T[]) => a[Math.floor(rng() * a.length)];
  const N = rows * cols, near = nearOf(rows, cols), piece = new Array(N).fill(-1), dark = new Array(N).fill(0);
  /** A random joined shape of free cells holding i, up to n cells. */
  const grow = (i: number, n: number, free: (x: number) => boolean) => {
    const s = [i];
    while (s.length < n) { const o = s.flatMap((x) => near[x]).filter((x) => free(x) && !s.includes(x)); if (!o.length) break; s.push(pick(o)); }
    return s;
  };
  let id = 0;
  const groups: number[][] = [];
  for (;;) {
    const at = piece.indexOf(-1);
    if (at < 0) break;
    let done = false;
    for (let t = 0; t < 60 && !done; t++) {
      const n = 1 + Math.floor(Math.sqrt(rng()) * max), a = grow(at, Math.min(n, max), (x) => piece[x] < 0);
      if (a.length === 1 && t < 40) continue;
      const key = shapeKey(a, cols), edge = a.flatMap((x) => near[x]).filter((x) => piece[x] < 0 && !a.includes(x));
      if (!edge.length) continue;
      for (let u = 0; u < 14; u++) {
        const b = grow(pick(edge), a.length, (x) => piece[x] < 0 && !a.includes(x));
        if (b.length !== a.length || shapeKey(b, cols) !== key) continue;
        const h = rng() < 0.5 ? 1 : 0;
        for (const x of a) { piece[x] = id; dark[x] = h; }
        for (const x of b) { piece[x] = id; dark[x] = 1 - h; }
        groups.push([...a, ...b]);
        id++; done = true;
        break;
      }
    }
    if (!done) return null;
  }
  if (groups.filter((g) => g.length === 2).length > cols / 2) return null;
  const nums = new Array(N).fill(0);
  for (const g of shuffle(groups.slice(), rng).slice(0, Math.ceil(groups.length * share))) nums[pick(g)] = g.length / 2;
  const d: TwinsData = { rows, cols, dark, nums, max }, p = load(d), s = solve(p);
  if (s.count !== 1) return null;
  const g = grade(p, maxTier);
  return g.tier ? { d, sol: s.first!, tier: g.tier, steps: g.steps, hard: g.hard } : null;
}
