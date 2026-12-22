import { makeRng } from '../../engine/rng';
import { grade, load, solve, startState, type StonesData } from './engine';

/** Lay stones along a legal walk, then keep the layout if that walk is the only one. */
export function generate(size: number, stones: number, seed: number) {
  const rng = makeRng(seed), pick = (n: number) => Math.floor(rng() * n);
  const N = size * size, used = new Uint8Array(N), jumped = new Uint8Array(N);
  let at = pick(N), dir = -1;
  const order = [at];
  used[at] = 1;
  while (order.length < stones) {
    const go: { c: number; d: number; over: number[] }[] = [];
    for (let d = 0; d < 4; d++) {
      if (dir >= 0 && d === (dir + 2) % 4) continue;
      let r = Math.floor(at / size), c = at % size;
      const over: number[] = [];
      for (;;) {
        r += [0, 1, 0, -1][d]; c += [1, 0, -1, 0][d];
        if (r < 0 || c < 0 || r >= size || c >= size) break;
        const i = r * size + c;
        if (used[i]) continue;
        if (!jumped[i]) go.push({ c: i, d, over: over.slice() });
        over.push(i);
      }
    }
    if (!go.length) return null;
    const g = go[pick(go.length)];
    for (const i of g.over) jumped[i] = 1;
    used[g.c] = 1; order.push(g.c); at = g.c; dir = g.d;
  }
  const d: StonesData = { rows: size, cols: size, cells: order.slice().sort((a, b) => a - b), start: order[0] };
  const p = load(d);
  const s = solve(p);
  if (s.count !== 1) return null;
  const g = grade(p);
  return g.tier ? { d, sol: s.first!, ...g, start: startState(p) } : null;
}
