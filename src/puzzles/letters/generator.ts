import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, Letters, load } from './engine';

/** A random grid with each letter once per row and column, blanks elsewhere. */
function fill(N: number, L: number, rnd: () => number): number[] | null {
  const B = L + 1, g = new Array(N * N).fill(0);
  const rowCount = (r: number, d: number) => { let n = 0; for (let c = 0; c < N; c++) if (g[r * N + c] === d) n++; return n; };
  const colCount = (c: number, d: number) => { let n = 0; for (let r = 0; r < N; r++) if (g[r * N + c] === d) n++; return n; };
  const cap = (d: number) => (d === B ? N - L : 1);
  let nodes = 0;
  const rec = (i: number): boolean => {
    if (i === N * N) return true;
    if (++nodes > 20000) return false;
    const r = Math.floor(i / N), c = i % N;
    for (const d of shuffle(Array.from({ length: B }, (_, k) => k + 1), rnd)) {
      if (rowCount(r, d) >= cap(d) || colCount(c, d) >= cap(d)) continue;
      g[i] = d;
      if (rec(i + 1)) return true;
      g[i] = 0;
    }
    return false;
  };
  return rec(0) ? g : null;
}

export function generate(N: number, L: number, seed: number, maxTier = 5) {
  const rnd = makeRng(seed);
  const sol = fill(N, L, rnd);
  if (!sol) return null;
  const B = L + 1;
  const first = (cells: number[]) => cells.map((k) => sol[k]).find((x) => x !== B)!;
  const all = {
    top: Array.from({ length: N }, (_, k) => first(Array.from({ length: N }, (_, r) => r * N + k))),
    bottom: Array.from({ length: N }, (_, k) => first(Array.from({ length: N }, (_, r) => (N - 1 - r) * N + k))),
    left: Array.from({ length: N }, (_, k) => first(Array.from({ length: N }, (_, c) => k * N + c))),
    right: Array.from({ length: N }, (_, k) => first(Array.from({ length: N }, (_, c) => k * N + N - 1 - c))),
  };
  type Clue = { side: 'top' | 'bottom' | 'left' | 'right'; k: number } | { side: 'g'; k: number };
  const build = (cl: Clue[]): Letters => {
    const d = { size: N, letters: L, top: new Array(N).fill(0), bottom: new Array(N).fill(0), left: new Array(N).fill(0), right: new Array(N).fill(0), givens: new Array(N * N).fill(0) };
    for (const x of cl) if (x.side === 'g') d.givens[x.k] = sol[x.k]; else d[x.side][x.k] = all[x.side][x.k];
    return load(d);
  };
  // Start from every edge clue; add givens only if that is not enough.
  const clues: Clue[] = [];
  for (const side of ['top', 'bottom', 'left', 'right'] as const) for (let k = 0; k < N; k++) clues.push({ side, k });
  for (const k of shuffle(Array.from({ length: N * N }, (_, i) => i), rnd)) {
    if (countSolutions(build(clues)) === 1) break;
    clues.push({ side: 'g', k });
  }
  if (maxTier < 5) {
    for (const k of shuffle(Array.from({ length: N * N }, (_, i) => i), rnd)) {
      const g = grade(build(clues)).tier;
      if (g && g <= maxTier) break;
      if (!clues.some((x) => x.side === 'g' && x.k === k)) clues.push({ side: 'g', k });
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
  const { views: _v, ...d } = p;
  return { d, sol, tier: g.tier, steps: g.steps };
}
