import { makeRng, shuffle } from '../../engine/rng';
import { DOMINO, DominoesData, grade, load, NONE, shape, solutions } from './engine';

/** A random tiling of the rectangle by dominoes, as pairs of cells. */
export function tiling(R: number, C: number, rnd: () => number): [number, number][] | null {
  const used = new Array(R * C).fill(false), out: [number, number][] = [];
  const rec = (): boolean => {
    const i = used.indexOf(false);
    if (i < 0) return true;
    const r = Math.floor(i / C), c = i % C;
    const opts = shuffle([c + 1 < C && !used[i + 1] ? i + 1 : -1, r + 1 < R ? i + C : -1].filter((j) => j >= 0), rnd);
    for (const j of opts) {
      used[i] = used[j] = true;
      out.push([i, j]);
      if (rec()) return true;
      out.pop();
      used[i] = used[j] = false;
    }
    return false;
  };
  return rec() ? out : null;
}

export function generate(max: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const { rows, cols } = shape(max);
  for (let attempt = 0; attempt < 200; attempt++) {
    const tiles = tiling(rows, cols, rnd);
    if (!tiles) continue;
    const pairs: [number, number][] = [];
    for (let a = 0; a <= max; a++) for (let b = a; b <= max; b++) pairs.push([a, b]);
    shuffle(pairs, rnd);
    const n = new Array(rows * cols).fill(0);
    tiles.forEach(([x, y], k) => {
      const [a, b] = rnd() < 0.5 ? pairs[k] : [pairs[k][1], pairs[k][0]];
      n[x] = a; n[y] = b;
    });
    const d: DominoesData = { max, n };
    const p = load(d);
    if (solutions(p, 2).length !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    const key = new Set(tiles.map(([x, y]) => `${Math.min(x, y)},${Math.max(x, y)}`));
    const sol = p.ends.map(([a, b]) => (key.has(`${a},${b}`) ? DOMINO : NONE));
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
