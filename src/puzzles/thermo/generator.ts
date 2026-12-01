import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, ThermoData } from './engine';

/** Cover the grid with thermometers: random walks of 1..maxLen cells, bending with probability `bend`. */
function cover(N: number, rnd: () => number, maxLen: number, bend: number): number[][] {
  const used = new Array(N * N).fill(false);
  const out: number[][] = [];
  const nb = (i: number, dr: number, dc: number) => {
    const r = Math.floor(i / N) + dr, c = (i % N) + dc;
    return r < 0 || c < 0 || r >= N || c >= N ? -1 : r * N + c;
  };
  const DIRS = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  for (const start of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    if (used[start]) continue;
    const want = 2 + Math.floor(rnd() * (maxLen - 1));
    const path = [start];
    used[start] = true;
    let d = DIRS[Math.floor(rnd() * 4)];
    while (path.length < want) {
      const here = path[path.length - 1];
      const opts = rnd() < bend ? shuffle(DIRS.slice(), rnd) : [d, ...shuffle(DIRS.filter((x) => x !== d), rnd)];
      let moved = false;
      for (const nd of opts) {
        const j = nb(here, nd[0], nd[1]);
        if (j >= 0 && !used[j]) { path.push(j); used[j] = true; d = nd; moved = true; break; }
      }
      if (!moved) break;
    }
    out.push(rnd() < 0.5 ? path : path.reverse());
  }
  return out;
}

export function generate(N: number, seed: number, o: { maxLen: number; bend: number; maxTier: number }) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 30; attempt++) {
    const therms = cover(N, rnd, o.maxLen, o.bend);
    if (therms.filter((t) => t.length === 1).length > 1) continue;
    const sol = new Array(N * N).fill(2);
    for (const t of therms) {
      const L = Math.floor(rnd() * (t.length + 1));
      for (let k = 0; k < L; k++) sol[t[k]] = 1;
    }
    const rows = Array.from({ length: N }, (_, r) => sol.slice(r * N, r * N + N).filter((x) => x === 1).length);
    const cols = Array.from({ length: N }, (_, c) => sol.filter((x, i) => i % N === c && x === 1).length);
    const d: ThermoData = { size: N, therms, rows, cols, givens: new Array(N * N).fill(0) };
    // Add givens until the answer is unique.
    for (let g = 0; g < N; g++) {
      const others: number[][] = [];
      const n = countSolutions(load(d), 2, others);
      if (n === 1) break;
      const alt = others.find((s) => s.some((x, i) => x !== sol[i]))!;
      const diff = shuffle(alt.map((x, i) => (x !== sol[i] ? i : -1)).filter((i) => i >= 0), rnd);
      d.givens[diff[0]] = sol[diff[0]];
    }
    const p = load(d);
    if (countSolutions(p) !== 1) continue;
    const gr = grade(p);
    if (!gr.tier || gr.tier > o.maxTier) continue;
    return { d, sol, tier: gr.tier, steps: gr.steps, givens: d.givens.filter(Boolean).length };
  }
  return null;
}
