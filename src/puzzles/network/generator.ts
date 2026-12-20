import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, nb, Network, solutions, turn } from './engine';

/** A random spanning tree of the grid (round the edges too when it wraps), as one mask per tile. */
function tree(N: number, rnd: () => number, wrap: boolean): number[] {
  const n = N * N, ms = new Array(n).fill(0), seen = new Uint8Array(n);
  const start = Math.floor(rnd() * n), frontier: [number, number, number][] = [];
  const add = (i: number) => {
    seen[i] = 1;
    for (let d = 0; d < 4; d++) { const j = nb(N, i, d, wrap); if (j >= 0 && j !== i) frontier.push([i, j, d]); }
  };
  add(start);
  while (frontier.length) {
    const k = Math.floor(rnd() * frontier.length);
    const [a, b, d] = frontier[k];
    frontier[k] = frontier[frontier.length - 1];
    frontier.pop();
    if (seen[b]) continue;
    ms[a] |= 1 << d;
    ms[b] |= 1 << ((d + 2) & 3);
    add(b);
  }
  return ms;
}

export function generate(N: number, seed: number, maxTier: number, wrap = false) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 30; attempt++) {
    const sol = tree(N, rnd, wrap);
    // Crosses (four arms) say nothing when turned; keep them rare. On a board that wraps, a cross would be
    // the only fixed point to start from, so there are none at all.
    if (sol.filter((m) => m === 15).length > (wrap ? 0 : N / 3)) continue;
    const turns = sol.map(() => Math.floor(rnd() * 4));
    const tiles = sol.map((m, i) => turn(m, (4 - turns[i]) & 3));
    const locked = new Array(N * N).fill(0);
    const build = (): Network => load({ size: N, tiles, locked, ...(wrap ? { wrap } : {}) });
    // Lock tiles where a second answer differs, until the answer is unique.
    for (let guard = 0; guard < N * N; guard++) {
      const sols = solutions(build(), 2);
      if (sols.length === 1) break;
      const diff = shuffle(Array.from({ length: N * N }, (_, i) => i), rnd).find((i) => sols[1][i] !== sol[i] && !locked[i]);
      if (diff === undefined) break;
      locked[diff] = sol[diff];
    }
    if (solutions(build(), 2).length !== 1) continue;
    for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
      const g = grade(build()).tier;
      if (g && g <= maxTier) break;
      if (!locked[i]) locked[i] = sol[i];
    }
    for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k).filter((k) => locked[k]), rnd)) {
      locked[i] = 0;
      const p = build();
      if (solutions(p, 2).length !== 1) { locked[i] = sol[i]; continue; }
      const g = grade(p).tier;
      if (!g || g > maxTier) locked[i] = sol[i];
    }
    const p = build();
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    // A locked tile starts already turned the right way.
    const start = tiles.map((m, i) => (locked[i] ? sol[i] : m));
    // The answer: quarter turns from each starting tile.
    const ans = start.map((m, i) => [0, 1, 2, 3].find((t) => turn(m, t) === sol[i])!);
    return { d: { size: N, tiles: start, locked, ...(wrap ? { wrap } : {}) }, sol: ans, tier: g.tier, steps: g.steps };
  }
  return null;
}
