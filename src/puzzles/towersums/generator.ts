import { makeRng, shuffle } from '../../engine/rng';
import { TowerSums, towersumsSum, countSolutions, grade, load } from './engine';

type Side = 'top' | 'bottom' | 'left' | 'right';
const SIDES: Side[] = ['top', 'bottom', 'left', 'right'];

function latin(N: number, rnd: () => number): number[] {
  const g = new Array(N * N).fill(0);
  const ok = (i: number, d: number) => {
    const r = Math.floor(i / N), c = i % N;
    for (let k = 0; k < N; k++) if (g[r * N + k] === d || g[k * N + c] === d) return false;
    return true;
  };
  const fill = (i: number): boolean => {
    if (i === N * N) return true;
    for (const d of shuffle(Array.from({ length: N }, (_, k) => k + 1), rnd)) {
      if (!ok(i, d)) continue;
      g[i] = d;
      if (fill(i + 1)) return true;
      g[i] = 0;
    }
    return false;
  };
  fill(0);
  return g;
}

/** Every sum shown to start (all four sides); then givens if needed; then strip what isn't needed. */
export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const sol = latin(N, rnd);
  const col = (k: number) => Array.from({ length: N }, (_, r) => sol[r * N + k]);
  const row = (k: number) => sol.slice(k * N, k * N + N);
  const sums: Record<Side, number[]> = {
    top: Array.from({ length: N }, (_, k) => towersumsSum(col(k))),
    bottom: Array.from({ length: N }, (_, k) => towersumsSum(col(k).reverse())),
    left: Array.from({ length: N }, (_, k) => towersumsSum(row(k))),
    right: Array.from({ length: N }, (_, k) => towersumsSum(row(k).reverse())),
  };
  type Clue = { kind: Side | 'g'; k: number };
  const build = (cl: Clue[]): TowerSums => {
    const d = { size: N, givens: new Array(N * N).fill(0), top: new Array(N).fill(-1), bottom: new Array(N).fill(-1), left: new Array(N).fill(-1), right: new Array(N).fill(-1) };
    for (const x of cl) if (x.kind === 'g') d.givens[x.k] = sol[x.k]; else d[x.kind][x.k] = sums[x.kind][x.k];
    return load(d);
  };
  const clues: Clue[] = [];
  for (let k = 0; k < N; k++) for (const kind of SIDES) clues.push({ kind, k });
  for (const k of shuffle(Array.from({ length: N * N }, (_, i) => i), rnd)) {
    if (countSolutions(build(clues)) === 1) break;
    clues.push({ kind: 'g', k });
  }
  if (maxTier < 5) {
    for (const k of shuffle(Array.from({ length: N * N }, (_, i) => i), rnd)) {
      const g = grade(build(clues)).tier;
      if (g && g <= maxTier) break;
      if (!clues.some((x) => x.kind === 'g' && x.k === k)) clues.push({ kind: 'g', k });
    }
  }
  for (const x of shuffle(clues.slice(), rnd)) {
    const t = clues.filter((y) => y !== x);
    if (countSolutions(build(t)) !== 1) continue;
    const g = grade(build(t)).tier;
    if (!g || g > maxTier) continue;
    clues.splice(clues.indexOf(x), 1);
  }
  const p = build(clues);
  const g = grade(p);
  if (!g.tier || g.tier > maxTier) return null;
  return { d: { size: N, givens: p.givens, top: p.top, bottom: p.bottom, left: p.left, right: p.right }, sol, tier: g.tier, steps: g.steps };
}
