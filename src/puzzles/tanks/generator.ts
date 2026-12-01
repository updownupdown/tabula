import { makeRng, shuffle } from '../../engine/rng';
import { DRY, grade, load, solutions, TanksData, WATER } from './engine';

/** A random split of the grid into connected tanks of lo..hi cells. */
function partition(R: number, C: number, rnd: () => number, lo: number, hi: number): number[] {
  const n = R * C, region = new Array(n).fill(-1);
  const nb = (i: number) => {
    const r = Math.floor(i / C), c = i % C;
    return [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]].filter(([a, b]) => a >= 0 && b >= 0 && a < R && b < C).map(([a, b]) => a * C + b);
  };
  let g = 0;
  for (const s of shuffle(Array.from({ length: n }, (_, i) => i), rnd)) {
    if (region[s] >= 0) continue;
    const t = lo + Math.floor(rnd() * (hi - lo + 1));
    const cells = [s];
    region[s] = g;
    while (cells.length < t) {
      const f = cells.flatMap(nb).filter((j) => region[j] < 0);
      if (!f.length) break;
      const j = f[Math.floor(rnd() * f.length)];
      region[j] = g;
      cells.push(j);
    }
    g++;
  }
  return region;
}

export function generate(R: number, C: number, seed: number, maxTier: number, hide = 0) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const region = partition(R, C, rnd, 2, 6);
    const base = load({ rows: R, cols: C, region, rowClues: [], colClues: [] });
    // Pick a water level for each tank, from empty to full.
    const level = base.cells.map((_, g) => base.top[g] + Math.floor(rnd() * (base.bottom[g] - base.top[g] + 2)));
    const sol = region.map((g, i) => (Math.floor(i / C) >= level[g] ? WATER : DRY));
    const d: TanksData = {
      rows: R, cols: C, region,
      rowClues: Array.from({ length: R }, (_, r) => sol.slice(r * C, r * C + C).filter((x) => x === WATER).length),
      colClues: Array.from({ length: C }, (_, c) => sol.filter((x, i) => i % C === c && x === WATER).length),
    };
    if (solutions(load(d), 2).length !== 1) continue;
    // Optionally hide a few counts while the answer stays unique.
    let hidden = 0;
    for (const k of shuffle(Array.from({ length: R + C }, (_, k) => k), rnd)) {
      if (hidden >= hide) break;
      const arr = k < R ? d.rowClues : d.colClues, j = k < R ? k : k - R;
      const keep = arr[j];
      arr[j] = -1;
      if (solutions(load(d), 2).length !== 1) { arr[j] = keep; continue; }
      hidden++;
    }
    const g = grade(load(d));
    if (!g.tier || g.tier > maxTier) continue;
    return { d, sol, tier: g.tier, steps: g.steps };
  }
  return null;
}
