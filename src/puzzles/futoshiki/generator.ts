import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, Futoshiki, grade } from './engine';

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

/** A unique Futoshiki with as few clues as possible, then graded. */
export function generate(N: number, seed: number, maxTier = 5) {
  const rnd = makeRng(seed);
  const sol = latin(N, rnd);
  const pairs: [number, number][] = [];
  for (let i = 0; i < N * N; i++) {
    if ((i % N) < N - 1) pairs.push([i, i + 1]);
    if (i + N < N * N) pairs.push([i, i + N]);
  }
  const sign = ([a, b]: [number, number]): [number, number] => (sol[a] < sol[b] ? [a, b] : [b, a]);
  type Clue = { kind: 'g'; i: number } | { kind: 's'; s: [number, number] };
  const pool: Clue[] = shuffle([
    ...pairs.map((s) => ({ kind: 's' as const, s: sign(s) })),
    ...Array.from({ length: N * N }, (_, i) => ({ kind: 'g' as const, i })),
  ], rnd);
  const build = (cl: Clue[]): Futoshiki => {
    const givens = new Array(N * N).fill(0);
    const lt: [number, number][] = [];
    for (const c of cl) if (c.kind === 'g') givens[c.i] = sol[c.i]; else lt.push(c.s);
    return { size: N, givens, lt };
  };
  // Grow until unique, then strip clues that aren't needed.
  const clues: Clue[] = [];
  for (const c of pool) {
    clues.push(c);
    if (clues.length >= N && countSolutions(build(clues)) === 1) break;
  }
  if (maxTier < 5) {
    // Make sure the starting point is within reach of the target tier: add givens until it is.
    for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
      const g = grade(build(clues)).tier;
      if (g && g <= maxTier) break;
      if (!clues.some((c) => c.kind === 'g' && c.i === i)) clues.push({ kind: 'g', i });
    }
  }
  for (const c of shuffle(clues.slice(), rnd)) {
    const k = clues.indexOf(c);
    const t = clues.slice(0, k).concat(clues.slice(k + 1));
    if (countSolutions(build(t)) !== 1) continue;
    if (maxTier < 5) { const g = grade(build(t)).tier; if (!g || g > maxTier) continue; }
    clues.splice(k, 1);
  }
  const p = build(clues);
  const g = grade(p);
  if (!g.tier) return null;
  return { p, sol, tier: g.tier, steps: g.steps };
}
