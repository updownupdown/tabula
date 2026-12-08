import { makeRng, shuffle } from '../../engine/rng';
import { grade, HOLE, load, solve, WATER, type GolfData } from './engine';

const DR = [0, -1, 0, 1, 0], DC = [0, 0, 1, 0, -1];

/** Play random balls into fresh holes, then add water until only one answer is left. */
export function generate(R: number, C: number, seed: number, maxTier: number, nBalls = 4, maxN = 4) {
  const rnd = makeRng(seed);
  const N = R * C, cells = new Array(N).fill(0), taken = new Set<number>(), mine = new Array(N).fill(0);
  const landings = new Set<number>();
  for (let b = 0; b < nBalls; b++) {
    let placed = false;
    for (let tries = 0; tries < 60 && !placed; tries++) {
      const start = Math.floor(rnd() * N);
      if (taken.has(start)) continue;
      const n = rnd() < 0.08 ? 1 : 2 + Math.floor(rnd() * (maxN - 1));
      const used = [start], lands: number[] = [], dirsOf: [number, number][] = [];
      let at = start, ok = true;
      const stop = Math.max(1, n - Math.floor(rnd() * 2.2));
      for (let len = n; len > n - stop; len--) {
        const dirs = shuffle([1, 2, 3, 4], rnd);
        let moved = false;
        for (const dir of dirs) {
          const r = Math.floor(at / C) + DR[dir] * len, c = (at % C) + DC[dir] * len;
          if (r < 0 || c < 0 || r >= R || c >= C) continue;
          const line: number[] = [];
          for (let k = 1; k <= len; k++) line.push((Math.floor(at / C) + DR[dir] * k) * C + (at % C) + DC[dir] * k);
          if (line.some((j) => taken.has(j) || used.includes(j))) continue;
          used.push(...line); lands.push(line[line.length - 1]); dirsOf.push([at, dir]); at = line[line.length - 1]; moved = true; break;
        }
        if (!moved) { ok = false; break; }
      }
      if (!ok) continue;
      for (const j of used) taken.add(j);
      lands.slice(0, -1).forEach((j) => landings.add(j));
      cells[start] = n; cells[at] = HOLE;
      for (const [i, dir] of dirsOf) mine[i] = dir;
      placed = true;
    }
    if (!placed) return null;
  }
  // Repair: water where the other answer lands and ours doesn't.
  for (let round = 0; round < 40; round++) {
    const p = load({ rows: R, cols: C, cells });
    const res = solve(p, 2);
    if (res.count === 1) break;
    if (res.count !== 2) return null;
    const all: number[][] = [];
    solve(p, 2, all);
    const other = all.find((x) => x.some((d, i) => d !== mine[i]));
    if (!other) return null;
    // Landing cells of the other answer: cells that some shot ends on.
    const land: number[] = [];
    other.forEach((dir, i) => { if (dir) { const len = shotLen(p, other, i); const j = (Math.floor(i / C) + DR[dir] * len) * C + (i % C) + DC[dir] * len; if (cells[j] === 0 && !taken.has(j)) land.push(j); } });
    const free = shuffle(land.filter((j) => !landings.has(j)), rnd);
    if (!free.length) return null;
    cells[free[0]] = WATER;
  }
  // Take back any water the answer doesn't need.
  for (const i of shuffle(cells.map((x, i) => (x === WATER ? i : -1)).filter((i) => i >= 0), rnd)) {
    cells[i] = 0;
    const q = load({ rows: R, cols: C, cells });
    if (solve(q, 2).count !== 1 || !grade(q, maxTier).tier) cells[i] = WATER;
  }
  const p = load({ rows: R, cols: C, cells });
  const res = solve(p, 2);
  if (res.count !== 1) return null;
  const g = grade(p, maxTier);
  if (!g.tier) return null;
  const d: GolfData = { rows: R, cols: C, cells: cells.slice() };
  return { d, sol: res.first!, tier: g.tier, steps: g.steps };
}

/** Length of the shot leaving cell i in a full answer: the ball's number minus shots already taken. */
function shotLen(p: ReturnType<typeof load>, v: number[], i: number): number {
  for (let k = 0; k < p.balls.length; k++) {
    let at = p.balls[k], len = p.cells[at];
    for (let guard = 0; guard < 10 && v[at]; guard++) {
      if (at === i) return len;
      const dir = v[at], C = p.cols;
      at = (Math.floor(at / C) + DR[dir] * len) * C + (at % C) + DC[dir] * len;
      len--;
    }
  }
  return 0;
}
