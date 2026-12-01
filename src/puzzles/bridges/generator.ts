import { makeRng } from '../../engine/rng';
import { BridgesData, countSolutions, grade, load } from './engine';

/**
 * Grow a connected web of islands one bridge at a time, then read off the
 * numbers. Keep it only if the answer is unique.
 */
export function generate(rows: number, cols: number, seed: number, target: number) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const island = new Int8Array(N); // island number-so-far + 1, 0 = none
  const used = new Uint8Array(N); // cell carries a bridge
  const isl: number[] = [];
  const bridges: { a: number; b: number; k: number; cells: number[] }[] = [];
  const start = Math.floor(rnd() * N);
  island[start] = 1;
  isl.push(start);
  const dirs = [[0, 1], [1, 0], [0, -1], [-1, 0]];
  let tries = 0;
  while (isl.length < target && tries++ < 4000) {
    const from = isl[Math.floor(rnd() * isl.length)];
    const [dr, dc] = dirs[Math.floor(rnd() * 4)];
    const len = 2 + Math.floor(rnd() * Math.max(2, Math.min(rows, cols) / 2));
    let r = Math.floor(from / cols), c = from % cols;
    const cells: number[] = [];
    let okay = true;
    for (let s = 1; s < len; s++) {
      r += dr; c += dc;
      if (r < 0 || c < 0 || r >= rows || c >= cols) { okay = false; break; }
      const x = r * cols + c;
      if (island[x] || used[x]) { okay = false; break; }
      cells.push(x);
    }
    if (!okay) continue;
    r += dr; c += dc;
    if (r < 0 || c < 0 || r >= rows || c >= cols) continue;
    const to = r * cols + c;
    if (island[to] || used[to]) continue;
    // Keep islands from touching side by side: it makes boards cramped.
    const tr = r, tc = c;
    let crowd = false;
    for (const [ar, ac] of dirs) {
      const rr = tr + ar, cc = tc + ac;
      if (rr >= 0 && cc >= 0 && rr < rows && cc < cols && island[rr * cols + cc] && rr * cols + cc !== cells[cells.length - 1]) crowd = true;
    }
    if (crowd) continue;
    island[to] = 1;
    isl.push(to);
    for (const x of cells) used[x] = 1;
    bridges.push({ a: from, b: to, k: rnd() < 0.4 ? 2 : 1, cells });
  }
  if (isl.length < target * 0.8) return null;
  const counts = new Map<number, number>();
  for (const b of bridges) { counts.set(b.a, (counts.get(b.a) ?? 0) + b.k); counts.set(b.b, (counts.get(b.b) ?? 0) + b.k); }
  const d: BridgesData = { rows, cols, islands: isl.slice().sort((a, b) => a - b).map((cell) => [cell, counts.get(cell) ?? 0]) };
  const p = load(d);
  if (countSolutions(p) !== 1) return null;
  const g = grade(p);
  if (!g.tier) return null;
  // Solution in edge order.
  const sol = p.edges.map((e) => {
    const A = p.isl[e.a].cell, Bc = p.isl[e.b].cell;
    const hit = bridges.find((b) => (b.a === A && b.b === Bc) || (b.a === Bc && b.b === A));
    return hit ? hit.k : 0;
  });
  return { d, sol, tier: g.tier, steps: g.steps };
}
