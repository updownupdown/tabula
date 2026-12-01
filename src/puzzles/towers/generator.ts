import { makeRng, shuffle } from '../../engine/rng';
import { clueOf, countSolutions, grade, Towers } from './engine';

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

/**
 * A unique Towers puzzle: start from every edge clue (plus givens if those
 * aren't enough), then take away whatever isn't needed.
 * givensFirst removes givens before clues; keepClues only removes givens.
 */
export function generate(N: number, seed: number, maxTier = 5, opts: { givensFirst?: boolean; keepClues?: boolean } = {}) {
  const rnd = makeRng(seed);
  const sol = latin(N, rnd);
  const all = Array.from({ length: 4 * N }, (_, k) => clueOf(N, sol, k));
  type Clue = { kind: 'g'; i: number } | { kind: 'c'; k: number };
  const build = (cl: Clue[]): Towers => {
    const givens = new Array(N * N).fill(0);
    const clues = new Array(4 * N).fill(0);
    for (const c of cl) if (c.kind === 'g') givens[c.i] = sol[c.i]; else clues[c.k] = all[c.k];
    return { size: N, givens, clues };
  };
  const ok = (cl: Clue[]) => {
    const p = build(cl);
    if (countSolutions(p) !== 1) return false;
    if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) return false; }
    return true;
  };
  const clues: Clue[] = Array.from({ length: 4 * N }, (_, k) => ({ kind: 'c' as const, k }));
  for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    if (ok(clues)) break;
    clues.push({ kind: 'g', i });
  }
  if (!ok(clues)) return null;
  let order = shuffle(clues.slice(), rnd);
  if (opts.keepClues) order = order.filter((c) => c.kind === 'g');
  else if (opts.givensFirst) order = [...order.filter((c) => c.kind === 'g'), ...order.filter((c) => c.kind === 'c')];
  for (const c of order) {
    const k = clues.indexOf(c);
    const t = clues.slice(0, k).concat(clues.slice(k + 1));
    if (ok(t)) clues.splice(k, 1);
  }
  const p = build(clues);
  const g = grade(p);
  if (!g.tier) return null;
  return { p, sol, tier: g.tier, steps: g.steps };
}
