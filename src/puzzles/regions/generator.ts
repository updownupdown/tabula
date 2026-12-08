import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, RegionsData } from './engine';

function partition(R: number, C: number, rnd: () => number): number[] | null {
  const n = R * C;
  const region = new Array(n).fill(-1);
  const nb = (i: number) => {
    const r = Math.floor(i / C), c = i % C, o: number[] = [];
    if (r > 0) o.push(i - C); if (r < R - 1) o.push(i + C); if (c > 0) o.push(i - 1); if (c < C - 1) o.push(i + 1);
    return o;
  };
  let g = 0;
  for (const start of shuffle(Array.from({ length: n }, (_, k) => k), rnd)) {
    if (region[start] >= 0) continue;
    const roll = rnd();
    const want = roll < 0.06 ? 2 : roll < 0.2 ? 3 : roll < 0.5 ? 4 : 5;
    const cells = [start];
    region[start] = g;
    while (cells.length < want) {
      const opts = shuffle(cells.flatMap(nb).filter((j) => region[j] < 0), rnd);
      if (!opts.length) break;
      region[opts[0]] = g;
      cells.push(opts[0]);
    }
    g++;
  }
  // Merge single cells into a small neighbour where possible.
  const size = (k: number) => region.filter((x) => x === k).length;
  for (let i = 0; i < n; i++) {
    if (size(region[i]) !== 1) continue;
    const opts = nb(i).filter((j) => size(region[j]) < 5);
    if (opts.length && rnd() < 0.8) region[i] = region[opts[0]];
  }
  // Renumber.
  const map = new Map<number, number>();
  return region.map((x) => { if (!map.has(x)) map.set(x, map.size); return map.get(x)!; });
}

function fill(R: number, C: number, region: number[], rnd: () => number): number[] | null {
  const n = R * C;
  const v = new Array(n).fill(0);
  const sizes = new Map<number, number>();
  for (const g of region) sizes.set(g, (sizes.get(g) ?? 0) + 1);
  // Neighbours (diagonals too) and region mates, worked out once: the search below visits many thousands of cells.
  const touch: number[][] = [];
  for (let i = 0; i < n; i++) {
    const r = Math.floor(i / C), c = i % C, out: number[] = [];
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) { const rr = r + dr, cc = c + dc; if ((dr || dc) && rr >= 0 && cc >= 0 && rr < R && cc < C) out.push(rr * C + cc); }
    touch.push(out);
  }
  const mates = new Map<number, number[]>();
  region.forEach((g, j) => { if (!mates.has(g)) mates.set(g, []); mates.get(g)!.push(j); });
  const seen = (list: number[], d: number) => { for (const j of list) if (v[j] === d) return true; return false; };
  let nodes = 0;
  const rec = (i: number): boolean => {
    if (i === n) return true;
    // Most fills that succeed do so quickly; a stuck one is cheaper to restart with a new layout.
    if (++nodes > 5000) return false;
    for (const d of shuffle(Array.from({ length: sizes.get(region[i])! }, (_, k) => k + 1), rnd)) {
      if (seen(touch[i], d)) continue;
      if (seen(mates.get(region[i])!, d)) continue;
      v[i] = d;
      if (rec(i + 1)) return true;
      v[i] = 0;
    }
    return false;
  };
  return rec(0) ? v : null;
}

export function generate(R: number, C: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const region = partition(R, C, rnd);
    if (!region) continue;
    const sol = fill(R, C, region, rnd);
    if (!sol) continue;
    const d: RegionsData = { rows: R, cols: C, region, givens: sol.slice() };
    // Take away givens while the answer stays unique and easy enough.
    for (const i of shuffle(Array.from({ length: R * C }, (_, k) => k), rnd)) {
      const keep = d.givens[i];
      d.givens[i] = 0;
      const p = load(d);
      if (countSolutions(p) !== 1) { d.givens[i] = keep; continue; }
      if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) { d.givens[i] = keep; continue; } }
    }
    const p = load(d);
    const g = grade(p);
    if (!g.tier) continue;
    return { d, sol, tier: g.tier, steps: g.steps, givens: d.givens.filter(Boolean).length };
  }
  return null;
}
