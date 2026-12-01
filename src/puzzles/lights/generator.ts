import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, LAMP, load, LightsData, PLAIN, WHITE } from './engine';

/**
 * Walls placed with half-turn symmetry, lamps placed greedily until every
 * cell is lit, then every wall numbered. Numbers are taken away while the
 * answer stays unique (and, with maxTier, while it stays that easy).
 */
export function generate(rows: number, cols: number, seed: number, opts: { density?: number; maxTier?: number } = {}) {
  const rnd = makeRng(seed);
  const N = rows * cols;
  const density = opts.density ?? 0.2;
  const w = new Array(N).fill(WHITE);
  for (let i = 0; i < N; i++) {
    const j = N - 1 - i;
    if (j < i) break;
    if (rnd() < density) { w[i] = PLAIN; w[j] = PLAIN; }
  }
  // Avoid long empty runs: break any white run longer than 6 with a wall pair.
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    let run = 0;
    for (let k = c; k < cols && w[r * cols + k] === WHITE; k++) run++;
    if (run > 6) { const i = r * cols + c + 3 + Math.floor(rnd() * 2); w[i] = PLAIN; w[N - 1 - i] = PLAIN; }
  }
  const base = load({ rows, cols, w });
  if (base.whites.length < N * 0.55) return null;
  const sol = new Array(N).fill(0);
  const lit = new Uint8Array(N);
  for (const i of shuffle(base.whites.slice(), rnd)) {
    if (lit[i]) continue;
    sol[i] = LAMP;
    lit[i] = 1;
    for (const j of base.sight[i]) lit[j] = 1;
  }
  // Number every wall that touches a white cell.
  for (let i = 0; i < N; i++) if (w[i] === PLAIN && base.adj[i].length) w[i] = base.adj[i].filter((j) => sol[j]).length;
  const d: LightsData = { rows, cols, w };
  if (countSolutions(load(d)) !== 1) return null;
  const maxTier = opts.maxTier ?? 5;
  const nums = shuffle(w.map((x, i) => (x >= 0 && x <= 4 ? i : -1)).filter((i) => i >= 0), rnd);
  for (const i of nums) {
    const keep = w[i];
    w[i] = PLAIN;
    const p = load(d);
    let ok = countSolutions(p) === 1;
    if (ok && maxTier < 5) { const t = grade(p).tier; ok = t > 0 && t <= maxTier; }
    if (!ok) w[i] = keep;
  }
  const g = grade(load(d));
  if (!g.tier) return null;
  return { d: { rows, cols, w: w.slice() }, sol, tier: g.tier, steps: g.steps };
}
