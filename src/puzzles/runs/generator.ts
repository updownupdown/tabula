import { makeRng, shuffle } from '../../engine/rng';
import { baseCandidates, countSolutions, grade, load, type Runs, type RunsData } from './engine';

/** A random black pattern, symmetric under a half turn. */
function pattern(N: number, rnd: () => number, density: number): number[] {
  const black = new Array(N * N).fill(0);
  for (let i = 0; i < N * N; i++) {
    const j = N * N - 1 - i;
    if (j < i) break;
    if (rnd() < density) { black[i] = 1; black[j] = 1; }
  }
  return black;
}

/** A filled grid for the pattern, or null if the search runs long. */
function fill(N: number, black: number[], rnd: () => number): number[] | null {
  const p = load({ size: N, black, givens: new Array(N * N).fill(0) });
  const start = baseCandidates(p, p.givens);
  const pick = (m: number) => { const ds: number[] = []; for (let d = 1; d <= N; d++) if (m & (1 << d)) ds.push(d); return shuffle(ds, rnd); };
  const r = countSolutions(p, 1, start, pick, 3000);
  return r.first ?? null;
}

export function generate(N: number, seed: number, maxTier: number, density = 0.2) {
  const rnd = makeRng(seed);
  const black = pattern(N, rnd, density);
  // No white cell cut off on its own both ways is fine, but every row and column needs some white.
  for (let a = 0; a < N; a++) {
    let row = 0, col = 0;
    for (let b = 0; b < N; b++) { row += 1 - black[a * N + b]; col += 1 - black[b * N + a]; }
    if (row < 2 || col < 2) return null;
  }
  const sol = fill(N, black, rnd);
  if (!sol) return null;
  // About a third of black cells show a digit that is missing from their row and column.
  const givens = new Array(N * N).fill(0);
  for (let i = 0; i < N * N; i++) {
    if (!black[i] || rnd() > 0.4) continue;
    const r = Math.floor(i / N), c = i % N;
    let used = 0;
    for (let k = 0; k < N; k++) for (const j of [r * N + k, k * N + c]) used |= 1 << (black[j] ? givens[j] : sol[j]);
    const free = Array.from({ length: N }, (_, k) => k + 1).filter((d) => !(used & (1 << d)));
    if (free.length) givens[i] = free[Math.floor(rnd() * free.length)];
  }
  const build = (gs: Set<number>): Runs => load({ size: N, black, givens: givens.map((x, i) => (black[i] ? x : gs.has(i) ? sol[i] : 0)) });
  // Start from every digit shown, then take away what isn't needed.
  const whites = shuffle(Array.from({ length: N * N }, (_, i) => i).filter((i) => !black[i]), rnd);
  const gs = new Set<number>(whites);
  for (const k of whites) {
    gs.delete(k);
    const p = build(gs);
    if (countSolutions(p).count !== 1 || !grade(p, maxTier).tier) gs.add(k);
  }
  const p = build(gs);
  const g = grade(p, maxTier);
  if (!g.tier || g.tier > maxTier) return null;
  const d: RunsData = { size: N, black, givens: p.givens };
  return { d, sol, tier: g.tier, steps: g.steps };
}
