import { makeRng, shuffle } from '../../engine/rng';
import { Detour, DetourData, grade, load, SHADE, solutions } from './engine';

/**
 * A random loop of cells: start with a 2×2 ring and keep pushing one of its
 * sides out into two free cells, until it fills about `fill` of the board.
 * Returns the loop's cells in order.
 */
function growLoop(N: number, rnd: () => number, fill: number): number[] {
  const keep = Math.round(N * N * fill);
  const r0 = Math.floor(rnd() * (N - 1)), c0 = Math.floor(rnd() * (N - 1));
  const loop = [r0 * N + c0, r0 * N + c0 + 1, (r0 + 1) * N + c0 + 1, (r0 + 1) * N + c0];
  const used = new Uint8Array(N * N);
  for (const i of loop) used[i] = 1;
  const target = N * N;
  for (let guard = 0; guard < N * N * 30 && loop.length < target; guard++) {
    const k = Math.floor(rnd() * loop.length), a = loop[k], b = loop[(k + 1) % loop.length];
    const ar = Math.floor(a / N), ac = a % N, br = Math.floor(b / N), bc = b % N;
    // Push the side a-b out by one cell, on either side.
    const [dr, dc] = ar === br ? [rnd() < 0.5 ? 1 : -1, 0] : [0, rnd() < 0.5 ? 1 : -1];
    const cr = ar + dr, cc = ac + dc, er = br + dr, ec = bc + dc;
    if (cr < 0 || cc < 0 || er < 0 || ec < 0 || cr >= N || cc >= N || er >= N || ec >= N) continue;
    const c = cr * N + cc, d = er * N + ec;
    if (used[c] || used[d]) continue;
    used[c] = used[d] = 1;
    loop.splice(k + 1, 0, c, d);
  }
  // Then pull bumps back in at random, freeing pairs of cells all over the board.
  const adj = (x: number, y: number) => Math.abs(x - y) === N || (Math.abs(x - y) === 1 && Math.floor(x / N) === Math.floor(y / N));
  for (let guard = 0; guard < N * N * 30 && loop.length > keep; guard++) {
    const L = loop.length, k = Math.floor(rnd() * L);
    const a = loop[k], c = loop[(k + 1) % L], d = loop[(k + 2) % L], b = loop[(k + 3) % L];
    if (L <= 4 || !adj(a, b) || !adj(c, d)) continue;
    // Removing c and d must leave the rest a simple loop: a-b replaces a-c-d-b.
    const i1 = (k + 1) % L, i2 = (k + 2) % L;
    if (i2 > i1) loop.splice(i1, 2); else { loop.splice(i1, 1); loop.splice(0, 1); }
  }
  return loop;
}

const DR = [-1, 0, 1, 0], DC = [0, 1, 0, -1];

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 30; attempt++) {
    const loop = growLoop(N, rnd, 0.62 + rnd() * 0.1);
    const onLoop = new Uint8Array(N * N);
    for (const i of loop) onLoop[i] = 1;
    // Free cells are shaded where they can be; the rest become clues.
    const shaded = new Uint8Array(N * N), clue = new Uint8Array(N * N);
    const nbs = (i: number) => DR.map((dr, k) => [Math.floor(i / N) + dr, (i % N) + DC[k]]).filter(([r, c]) => r >= 0 && c >= 0 && r < N && c < N).map(([r, c]) => r * N + c);
    for (const i of shuffle([...Array(N * N).keys()].filter((i) => !onLoop[i]), rnd)) {
      if (rnd() < 0.65 && !nbs(i).some((j) => shaded[j])) shaded[i] = 1;
      else clue[i] = 1;
    }
    if (!shaded.some((x) => x) || !clue.some((x) => x)) continue;
    // Each clue looks the way that sees the most shading, with some variety.
    const look = (i: number, dir: number) => {
      let r = Math.floor(i / N) + DR[dir], c = (i % N) + DC[dir], k = 0, len = 0;
      while (r >= 0 && c >= 0 && r < N && c < N) { k += shaded[r * N + c]; len++; r += DR[dir]; c += DC[dir]; }
      return { k, len };
    };
    const pickDir = (i: number) => {
      const opts = [0, 1, 2, 3].filter((d) => look(i, d).len > 0);
      opts.sort((a, b) => look(i, b).k - look(i, a).k + (rnd() - 0.5) * 1.5);
      return opts[0];
    };
    const dirs = new Map<number, number>();
    for (let i = 0; i < N * N; i++) if (clue[i]) dirs.set(i, pickDir(i));
    const build = (): Detour => load({ size: N, shaded: 0, clues: Array.from({ length: N * N }, (_, i) => (clue[i] ? [dirs.get(i)!, look(i, dirs.get(i)!).k] as [number, number] : null)) });
    const E = build().edge.length;
    // Turn clues to tell the answer apart from any other one.
    let ok = false;
    for (let guard = 0; guard < 24; guard++) {
      const sols = solutions(build(), 2);
      if (sols.length === 1) { ok = true; break; }
      if (!sols.length) break;
      const other = sols[0].some((x, k) => k >= E && (x === SHADE) !== !!shaded[k - E]) ? sols[0] : sols[1];
      const seenIn = (i: number, d: number) => {
        let r = Math.floor(i / N) + DR[d], c = (i % N) + DC[d], k = 0;
        while (r >= 0 && c >= 0 && r < N && c < N) { k += other[E + r * N + c] === SHADE ? 1 : 0; r += DR[d]; c += DC[d]; }
        return k;
      };
      const fixes: [number, number][] = [];
      for (const [i] of dirs) for (let d = 0; d < 4; d++) if (look(i, d).len && seenIn(i, d) !== look(i, d).k) fixes.push([i, d]);
      if (!fixes.length) {
        // No arrow can tell them apart: turn a shaded cell the other answer loops through into a clue.
        const cand = [...shaded.keys()].filter((i) => shaded[i] && other[E + i] !== SHADE);
        if (!cand.length) { break; }
        const i = cand[Math.floor(rnd() * cand.length)];
        shaded[i] = 0;
        clue[i] = 1;
        dirs.set(i, pickDir(i));
        continue;
      }
      const [i, d] = fixes[Math.floor(rnd() * fixes.length)];
      dirs.set(i, d);
    }
    if (!ok) { continue; }
    const p = build();
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) { continue; }
    const sol = new Array<number>(E + N * N).fill(0);
    loop.forEach((a, j) => {
      const b = loop[(j + 1) % loop.length];
      const k = p.around[a].find((e) => p.edge[e][0] === b || p.edge[e][1] === b)!;
      sol[k] = 1;
    });
    shaded.forEach((x, i) => { if (x) sol[E + i] = SHADE; });
    const d: DetourData = { size: N, shaded: shaded.reduce((a, b) => a + b, 0), clues: p.clues };
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
