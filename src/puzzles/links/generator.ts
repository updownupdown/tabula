import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, solutions } from './engine';

/**
 * Cover the grid with random paths: start with every cell on its own, then
 * keep joining the end of one path to a neighbouring end of another.
 */
function cover(N: number, rnd: () => number, maxLen: number): number[][] | null {
  const n = N * N;
  let paths: number[][] = Array.from({ length: n }, (_, i) => [i]);
  const owner = Int32Array.from({ length: n }, (_, i) => i);
  const adj = (a: number, b: number) => Math.abs(Math.floor(a / N) - Math.floor(b / N)) + Math.abs((a % N) - (b % N)) === 1;
  for (let round = 0; round < n * 8; round++) {
    // Shorter paths get first pick so single cells don't get stranded.
    const live = paths.map((pa, k) => [pa, k] as const).filter(([pa]) => pa.length);
    const order = shuffle(live.slice(), rnd).sort((a, b) => a[0].length - b[0].length);
    let merged = false;
    for (const [, k] of order) {
      const pa = paths[k];
      if (!pa.length) continue;
      const endsA = pa.length === 1 ? [pa[0]] : [pa[0], pa[pa.length - 1]];
      const opts: [number, number, number][] = [];
      for (const a of endsA) for (const b of [a - N, a + N, a - 1, a + 1]) {
        if (b < 0 || b >= n || !adj(a, b) || owner[b] === k) continue;
        const pb = paths[owner[b]];
        if (pb[0] !== b && pb[pb.length - 1] !== b) continue;
        if (pa.length + pb.length > maxLen) continue;
        opts.push([a, b, owner[b]]);
      }
      if (!opts.length) continue;
      const [a, b, j] = opts[Math.floor(rnd() * opts.length)];
      const A = pa[0] === a ? pa.slice().reverse() : pa.slice();
      const B = paths[j][0] === b ? paths[j].slice() : paths[j].slice().reverse();
      paths[k] = [...A, ...B];
      paths[j] = [];
      for (const i of paths[k]) owner[i] = k;
      merged = true;
      if (rnd() < 0.5) break;
    }
    if (!merged) break;
  }
  paths = paths.filter((pa) => pa.length);
  if (paths.some((pa) => pa.length < 3)) return null;
  return paths;
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 40; attempt++) {
    let paths = cover(N, rnd, N * 3);
    if (!paths) continue;
    // Where a second answer exists, split one of our paths where the two differ.
    for (let fix = 0; fix < N * 2 && paths; fix++) {
      const p = build(N, paths);
      const sols = solutions(p.p, 2);
      if (sols.length === 1) break;
      paths = split(N, paths, p.p.edge, sols[1], rnd);
    }
    if (!paths) continue;
    // Too many pairs crowd the board and are hard to tell apart.
    if (paths.length > Math.round((N * N) / 5.5)) continue;
    const { p, ends } = build(N, paths);
    if (countSolutions(p) !== 1) continue;
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    // The answer, as edges.
    const sol = new Array(p.edge.length).fill(0);
    const key = new Map(p.edge.map(([a, b], k) => [a * N * N + b, k]));
    for (const pa of paths) for (let t = 0; t + 1 < pa.length; t++) { const a = Math.min(pa[t], pa[t + 1]), b = Math.max(pa[t], pa[t + 1]); sol[key.get(a * N * N + b)!] = 1; }
    return { d: { size: N, ends }, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}

function build(N: number, paths: number[][]) {
  const ends = new Array(N * N).fill(0);
  paths.forEach((pa, k) => { ends[pa[0]] = k + 1; ends[pa[pa.length - 1]] = k + 1; });
  return { p: load({ size: N, ends }), ends };
}

/** Cut a path at a step the other answer does not use, keeping both halves 3 cells or longer. */
function split(N: number, paths: number[][], edge: [number, number][], other: Uint8Array, rnd: () => number): number[][] | null {
  const uses = new Set<number>();
  edge.forEach(([a, b], k) => { if (other[k]) uses.add(a * N * N + b); });
  const cuts: [number, number][] = [];
  paths.forEach((pa, k) => {
    for (let t = 3; t + 3 <= pa.length; t++) {
      const a = Math.min(pa[t - 1], pa[t]), b = Math.max(pa[t - 1], pa[t]);
      if (!uses.has(a * N * N + b)) cuts.push([k, t]);
    }
  });
  if (!cuts.length) return null;
  const [k, t] = cuts[Math.floor(rnd() * cuts.length)];
  const out = paths.filter((_, j) => j !== k);
  out.push(paths[k].slice(0, t), paths[k].slice(t));
  return shuffle(out, rnd);
}
