import { makeRng, shuffle } from '../../engine/rng';
import { grade, key, load, OK, solve, type TrianglesData } from './engine';

export function generate(R: number, C: number, seed: number, maxTier: number, density = 0.2) {
  const rnd = makeRng(seed);
  // Draw a random picture, choosing black cells as we go, so the grid always has a valid filling.
  // Where the numbers allow a second answer, a cell that differs is forced black and the same
  // picture is redrawn from there, until the answer is unique.
  const blank0 = load({ rows: R, cols: C, black: new Array(R * C).fill(0), nums: new Array(R * C).fill(-1) });
  const forced = new Set<number>();
  const pseed = Math.floor(rnd() * 1e9);
  const draw = () => {
    const pr = makeRng(pseed);
    const v = new Array<number>(R * C).fill(-2);
    let nodes = 0;
    const fits = (i: number) => blank0.points[i].every((k) => {
      const q = blank0.around[k];
      if (q.some((j) => j > i)) return true;
      return OK[key(q.map((j) => (j < 0 ? -1 : v[j])))] === 1;
    });
    const rec = (i: number): boolean => {
      if (i === R * C) return true;
      if (nodes++ > 200000) return false;
      const r = pr();
      const opts = forced.has(i) ? [-1] : r < density ? [-1, ...shuffle([0, 1, 2, 3, 4], pr)] : r < density + 0.45 ? [...shuffle([1, 2, 3, 4], pr), 0, -1] : [0, ...shuffle([1, 2, 3, 4], pr), -1];
      for (const x of opts) { v[i] = x; if (fits(i) && rec(i + 1)) return true; }
      v[i] = -2;
      return false;
    };
    return rec(0) ? v : null;
  };
  let v: number[] | null = null, black: number[] = [], filled: number[] = [], all: number[] = [];
  for (let round = 0; ; round++) {
    v = draw();
    if (!v || round > R * C / 3) return null;
    black = v.map((x) => (x === -1 ? 1 : 0));
    filled = v.map((x) => (x < 0 ? 0 : x));
    const bl = load({ rows: R, cols: C, black, nums: new Array(R * C).fill(-1) });
    all = black.map((b, i) => (b ? bl.nbrs[i].filter((j) => !black[j] && filled[j]).length : -1));
    const res = solve(load({ rows: R, cols: C, black, nums: all }), 2, undefined, 50000);
    if (res.count === 1) break;
    if (res.count < 0) return null;
    // Find the second answer and force a cell where they differ.
    const other = solve(load({ rows: R, cols: C, black, nums: all }), 2, (vals) => vals.slice().reverse(), 50000).first!;
    const diff = filled.map((x, i) => (!black[i] && other[i] !== x ? i : -1)).filter((i) => i >= 0);
    const alt = diff.length ? diff : filled.map((_, i) => (!black[i] ? i : -1)).filter((i) => i >= 0);
    forced.add(alt[Math.floor(rnd() * alt.length)]);
  }
  const tris = filled.filter((x, i) => !black[i] && x).length;
  if (tris < (R * C - black.reduce((a, b) => a + b, 0)) * 0.25) return null;
  let nums = all.slice();
  const build = () => load({ rows: R, cols: C, black, nums });
  const ok = () => { const p = build(); return solve(p).count === 1 && grade(p, maxTier).tier > 0; };
  if (!ok()) return null;
  for (const i of shuffle(black.map((b, i) => (b ? i : -1)).filter((i) => i >= 0), rnd)) {
    const was = nums[i]; nums = nums.slice(); nums[i] = -1;
    if (!ok()) nums[i] = was;
  }
  const g = grade(build(), maxTier);
  if (!g.tier) return null;
  const d: TrianglesData = { rows: R, cols: C, black, nums };
  return { d, sol: filled, tier: g.tier, steps: g.steps };
}
