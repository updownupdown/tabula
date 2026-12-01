import { makeRng, shuffle } from '../../engine/rng';
import { BACK, FWD, grade, load, SlantData, solutions, touching } from './engine';

/** A random loop-free filling: each cell takes a random slant unless that would close a loop. */
export function fill(R: number, C: number, rnd: () => number): Uint8Array {
  const W = C + 1;
  const parent = Array.from({ length: (R + 1) * W }, (_, k) => k);
  const find = (x: number): number => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
  const v = new Uint8Array(R * C);
  for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) {
    const tl = r * W + c;
    const opts: [number, number, number][] = [[BACK, tl, tl + W + 1], [FWD, tl + 1, tl + W]];
    if (rnd() < 0.5) opts.reverse();
    // At most one of the two ways can close a loop.
    const [g, a, b] = find(opts[0][1]) !== find(opts[0][2]) ? opts[0] : opts[1];
    parent[find(a)] = find(b);
    v[r * C + c] = g;
  }
  return v;
}

export function generate(R: number, C: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const sol = fill(R, C, rnd);
    const full = load({ rows: R, cols: C, clues: [] });
    const clues = full.around.map((_, k) => touching(full, sol, k).on);
    const d: SlantData = { rows: R, cols: C, clues };
    // Take numbers away while the answer stays unique and within reach of the allowed techniques.
    for (const k of shuffle(Array.from({ length: clues.length }, (_, k) => k), rnd)) {
      const keep = clues[k];
      clues[k] = -1;
      const p = load(d);
      if (solutions(p, 2).length !== 1) { clues[k] = keep; continue; }
      const g = grade(p);
      if (!g.tier || g.tier > maxTier) clues[k] = keep;
    }
    const g = grade(load(d));
    if (!g.tier) continue;
    return { d, sol: Array.from(sol), tier: g.tier, steps: g.steps };
  }
  return null;
}
