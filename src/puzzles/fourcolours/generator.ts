import { makeRng, shuffle } from '../../engine/rng';
import { grade, load, solve, type FourColoursData } from './engine';

/** Grow regions of about `size` cells from random seeds until the grid is covered. */
function carve(R: number, C: number, rnd: () => number, size: number): number[] {
  const N = R * C, region = new Array(N).fill(-1);
  const seeds = shuffle([...Array(N).keys()], rnd).slice(0, Math.max(4, Math.round(N / size)));
  seeds.forEach((s, k) => (region[s] = k));
  const nb = (i: number) => {
    const r = Math.floor(i / C), c = i % C, o: number[] = [];
    if (r > 0) o.push(i - C); if (r < R - 1) o.push(i + C); if (c > 0) o.push(i - 1); if (c < C - 1) o.push(i + 1);
    return o;
  };
  const sizes = seeds.map(() => 1);
  for (let left = N - seeds.length; left > 0;) {
    const opts: [number, number][] = [];
    for (let i = 0; i < N; i++) if (region[i] >= 0) for (const j of nb(i)) if (region[j] < 0) opts.push([region[i], j]);
    if (!opts.length) break;
    // Smaller regions grow first, so sizes stay even-ish.
    const m = Math.min(...opts.map(([g]) => sizes[g]));
    const pool = opts.filter(([g]) => sizes[g] <= m + 2);
    const [g, j] = pool[Math.floor(rnd() * pool.length)];
    region[j] = g; sizes[g]++; left--;
  }
  return region;
}

export function generate(R: number, C: number, seed: number, maxTier: number, size = 5) {
  const rnd = makeRng(seed);
  const region = carve(R, C, rnd, size);
  const n = Math.max(...region) + 1;
  const blank = load({ rows: R, cols: C, region, givens: new Array(n).fill(0) });
  const sol = solve(blank, 1, (cols) => shuffle(cols, rnd)).first;
  if (!sol) return null;
  // Start from every colour shown, then hide what the logic can work out.
  let givens = sol.slice();
  const ok = () => { const p = load({ rows: R, cols: C, region, givens }); return solve(p, 2).count === 1 && grade(p, maxTier).tier > 0; };
  for (const g of shuffle([...Array(n).keys()], rnd)) {
    const was = givens[g];
    givens = givens.slice(); givens[g] = 0;
    if (!ok()) givens[g] = was;
  }
  const p = load({ rows: R, cols: C, region, givens });
  const gr = grade(p, maxTier);
  if (!gr.tier) return null;
  const d: FourColoursData = { rows: R, cols: C, region, givens };
  return { d, sol, tier: gr.tier, steps: gr.steps };
}
