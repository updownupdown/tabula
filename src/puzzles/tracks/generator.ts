import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, solutions, Tracks, TracksData } from './engine';

/** A random path from (a, 0) to (N-1, b), of a length between lo and hi cells. */
function walk(N: number, a: number, b: number, lo: number, hi: number, rnd: () => number): number[] | null {
  const used = new Uint8Array(N * N), path: number[] = [];
  const goal = (N - 1) * N + b;
  let nodes = 0;
  const rec = (i: number): boolean => {
    used[i] = 1; path.push(i);
    if (i === goal) { if (path.length >= lo) return true; }
    else if (path.length < hi && ++nodes < 40000) {
      const r = Math.floor(i / N), c = i % N;
      const next = shuffle([[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]], rnd);
      for (const [rr, cc] of next) {
        if (rr < 0 || cc < 0 || rr >= N || cc >= N || used[rr * N + cc]) continue;
        // Stay reachable: the goal must be within the cells left.
        if (Math.abs(rr - (N - 1)) + Math.abs(cc - b) + path.length + 1 > hi) continue;
        if (rec(rr * N + cc)) return true;
      }
    }
    used[i] = 0; path.pop();
    return false;
  };
  return rec(a * N) ? path : null;
}

const DIR = (N: number, from: number, to: number) => (to === from - N ? 0 : to === from + 1 ? 1 : to === from + N ? 2 : 3);

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const a = Math.floor(rnd() * N), b = Math.floor(rnd() * N);
    const path = walk(N, a, b, Math.round(N * N * 0.4), Math.round(N * N * 0.65), rnd);
    if (!path) continue;
    const rows = new Array(N).fill(0), cols = new Array(N).fill(0);
    for (const i of path) { rows[Math.floor(i / N)]++; cols[i % N]++; }
    // The piece in each path cell, including the border stubs at either end.
    const piece = new Array(N * N).fill(0);
    path.forEach((i, k) => {
      piece[i] |= k === 0 ? 1 << 3 : 1 << DIR(N, i, path[k - 1]);
      piece[i] |= k === path.length - 1 ? 1 << 2 : 1 << DIR(N, i, path[k + 1]);
    });
    const gs = new Set<number>();
    const build = (): Tracks => load({ size: N, rows, cols, a, b, given: piece.map((x, i) => (gs.has(i) ? x : 0)) });
    // Add given pieces where a second answer differs, until the answer is unique.
    const pool = shuffle(path.slice(), rnd);
    for (let guard = 0; guard < path.length; guard++) {
      const sols = solutions(build(), 2);
      if (sols.length === 1) break;
      if (!sols.length) { gs.clear(); break; }
      const p = build();
      const differs = pool.find((i) => !gs.has(i) && p.around[i].some((k) => !!sols[1][k] !== isOn(p, path, k)));
      gs.add(differs ?? pool.find((i) => !gs.has(i))!);
    }
    if (solutions(build(), 2).length !== 1) continue;
    // Too hard? add more pieces; then strip any that aren't needed.
    for (const i of pool) {
      const g = grade(build()).tier;
      if (g && g <= maxTier) break;
      gs.add(i);
    }
    for (const i of shuffle([...gs], rnd)) {
      gs.delete(i);
      const p = build();
      if (solutions(p, 2).length !== 1) { gs.add(i); continue; }
      const g = grade(p).tier;
      if (!g || g > maxTier) gs.add(i);
    }
    const p = build();
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    const sol = p.edge.map((_, k) => (isOn(p, path, k) ? 1 : 0));
    const d: TracksData = { size: N, rows, cols, a, b, given: p.given };
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}

function isOn(p: Tracks, path: number[], k: number) {
  const [x, y] = p.edge[k];
  const ix = path.indexOf(x), iy = path.indexOf(y);
  return ix >= 0 && iy >= 0 && Math.abs(ix - iy) === 1;
}
