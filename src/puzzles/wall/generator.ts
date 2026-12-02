import { makeRng, shuffle } from '../../engine/rng';
import { EMPTY, grade, load, runs, SHADED, solutions, Wall } from './engine';

/** A random connected wall with no 2×2 block, grown one cell at a time. */
function wall(N: number, rnd: () => number, target: number): Uint8Array {
  const n = N * N, on = new Uint8Array(n);
  const pool = (i: number) => {
    const r = Math.floor(i / N), c = i % N;
    for (const [dr, dc] of [[0, 0], [-1, 0], [0, -1], [-1, -1]]) {
      const r0 = r + dr, c0 = c + dc;
      if (r0 < 0 || c0 < 0 || r0 + 1 >= N || c0 + 1 >= N) continue;
      const q = [r0 * N + c0, r0 * N + c0 + 1, (r0 + 1) * N + c0, (r0 + 1) * N + c0 + 1];
      if (q.every((j) => j === i || on[j])) return true;
    }
    return false;
  };
  on[Math.floor(rnd() * n)] = 1;
  let count = 1;
  for (let guard = 0; guard < n * 20 && count < target; guard++) {
    const edge: number[] = [];
    for (let i = 0; i < n; i++) {
      if (on[i]) continue;
      const r = Math.floor(i / N), c = i % N;
      if ((r > 0 && on[i - N]) || (r < N - 1 && on[i + N]) || (c > 0 && on[i - 1]) || (c < N - 1 && on[i + 1])) if (!pool(i)) edge.push(i);
    }
    if (!edge.length) break;
    on[edge[Math.floor(rnd() * edge.length)]] = 1;
    count++;
  }
  return on;
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const on = wall(N, rnd, Math.round(N * N * (0.5 + rnd() * 0.12)));
    const n = N * N;
    const ringRuns = (i: number) => {
      const r = Math.floor(i / N), c = i % N;
      let m = 0;
      [[-1, -1], [-1, 0], [-1, 1], [0, 1], [1, 1], [1, 0], [1, -1], [0, -1]].forEach(([dr, dc], k) => {
        const rr = r + dr, cc = c + dc;
        if (rr >= 0 && cc >= 0 && rr < N && cc < N && on[rr * N + cc]) m |= 1 << k;
      });
      return runs(m);
    };
    // Every empty cell starts as a clue; take clues away while the answer stays unique.
    const clues: (number[] | null)[] = Array.from({ length: n }, (_, i) => (on[i] ? null : ringRuns(i)));
    const build = (): Wall => load({ size: N, clues });
    if (solutions(build(), 2).length !== 1) continue;
    for (const i of shuffle([...Array(n).keys()].filter((k) => clues[k]), rnd)) {
      const keep = clues[i];
      clues[i] = null;
      const p = build();
      if (solutions(p, 2).length !== 1) { clues[i] = keep; continue; }
      const g = grade(p).tier;
      if (!g || g > maxTier) clues[i] = keep;
    }
    const p = build();
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    return { d: { size: N, clues: clues.slice() }, sol: Array.from(on, (x) => (x ? SHADED : EMPTY)), tier: g.tier, steps: g.steps };
  }
  return null;
}
