import { makeRng, shuffle } from '../../engine/rng';
import { DIRS, grade, load, Signpost, solutions } from './engine';

/** A random path through every cell where each step is along a straight or diagonal line. */
function path(N: number, rnd: () => number): number[] | null {
  const n = N * N, used = new Array(n).fill(false), out: number[] = [];
  const moves = (i: number) => {
    const r = Math.floor(i / N), c = i % N, o: number[] = [];
    for (const [dr, dc] of DIRS) for (let rr = r + dr, cc = c + dc; rr >= 0 && cc >= 0 && rr < N && cc < N; rr += dr, cc += dc) if (!used[rr * N + cc]) o.push(rr * N + cc);
    return o;
  };
  let nodes = 0;
  const rec = (i: number): boolean => {
    used[i] = true; out.push(i);
    if (out.length === n) return true;
    if (++nodes > 20000) return false;
    // Fewest onward moves first, shuffled among ties, keeps the walk from boxing itself in.
    const opts = shuffle(moves(i), rnd).sort((a, b) => moves(a).length - moves(b).length);
    for (const j of opts) if (rec(j)) return true;
    used[i] = false; out.pop();
    return false;
  };
  return rec(Math.floor(rnd() * n)) ? out : null;
}

function dirOf(N: number, a: number, b: number) {
  const dr = Math.sign(Math.floor(b / N) - Math.floor(a / N)), dc = Math.sign((b % N) - (a % N));
  return DIRS.findIndex(([r, c]) => r === dr && c === dc);
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 30; attempt++) {
    const order = path(N, rnd);
    if (!order) continue;
    const n = N * N;
    const num = new Array(n).fill(0);
    order.forEach((i, k) => (num[i] = k + 1));
    const dir = new Array(n).fill(-1);
    for (let k = 0; k + 1 < n; k++) dir[order[k]] = dirOf(N, order[k], order[k + 1]);
    const build = (gs: Set<number>): Signpost => load({ size: N, dir, givens: num.map((x, i) => (gs.has(i) || x === 1 || x === n ? x : 0)) });
    // Add numbers until unique and within the grade, then take away what isn't needed.
    const gs = new Set<number>();
    const pool = shuffle(order.slice(1, -1), rnd);
    for (const i of pool) {
      if (solutions(build(gs), 2).length === 1) { const g = grade(build(gs)).tier; if (g && g <= maxTier) break; }
      gs.add(i);
    }
    for (const i of shuffle([...gs], rnd)) {
      gs.delete(i);
      const p = build(gs);
      if (solutions(p, 2).length !== 1) { gs.add(i); continue; }
      const g = grade(p).tier;
      if (!g || g > maxTier) gs.add(i);
    }
    const p = build(gs);
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    const sol = new Array(n).fill(0);
    for (let k = 0; k + 1 < n; k++) sol[order[k]] = order[k + 1] + 1;
    return { d: { size: N, dir, givens: p.givens }, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
