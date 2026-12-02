import { makeRng, shuffle } from '../../engine/rng';
import { EMPTY, grade, isSolved, load, quickTier, SHADED, solutions, Statues, StatuesData } from './engine';

/** Piece sets by board size: about a third of the board ends up shaded. */
export const SETS: Record<number, string[]> = {
  6: ['D', 'L3', 'T', 'L'],
  7: ['I3', 'L3', 'O', 'T', 'S'],
  8: ['L3', 'I', 'O', 'T', 'S', 'L'],
  9: ['I3', 'L3', 'I', 'O', 'T', 'S', 'L', 'P'],
};

/** Drop the pieces at random, apart from each other, keeping the open cells joined. */
function place(p: Statues, rnd: () => number): Uint8Array | null {
  const n = p.size * p.size;
  for (let attempt = 0; attempt < 200; attempt++) {
    const v = new Uint8Array(n);
    let ok = true;
    for (const k of shuffle(p.pieces.map((_, k) => k), rnd)) {
      const opts = p.places[k].filter((pl) => pl.cells.every((i) => !v[i]) && pl.ring.every((j) => v[j] !== SHADED));
      if (!opts.length) { ok = false; break; }
      const pl = opts[Math.floor(rnd() * opts.length)];
      for (const i of pl.cells) v[i] = SHADED;
      for (const j of pl.ring) v[j] = EMPTY;
    }
    if (!ok) continue;
    for (let i = 0; i < n; i++) if (!v[i]) v[i] = EMPTY;
    if (isSolved(p, v)) return v;
  }
  return null;
}

export function generate(N: number, seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  const pieces = SETS[N];
  for (let attempt = 0; attempt < 10; attempt++) {
    const sol = place(load({ size: N, pieces, black: [], white: [] }), rnd);
    if (!sol) continue;
    const black: number[] = [], white: number[] = [];
    const build = () => load({ size: N, pieces, black, white });
    // Add circles where a second answer differs, until ours is the only one.
    let ok = false;
    for (let guard = 0; guard < N * N; guard++) {
      const sols = solutions(build(), 2);
      if (sols.length === 1) { ok = true; break; }
      if (!sols.length) break;
      const other = sols.find((s) => s.some((x, i) => x !== sol[i]))!;
      const diff = shuffle([...sol.keys()].filter((i) => other[i] !== sol[i]), rnd);
      const i = diff[0];
      (sol[i] === SHADED ? black : white).push(i);
    }
    if (!ok) continue;
    // Too hard? add circles from the answer; then drop any that aren't needed.
    for (const i of shuffle([...sol.keys()], rnd)) {
      const t = quickTier(build());
      if (t && t <= Math.min(maxTier, 3)) break;
      if (maxTier >= 5 && grade(build()).tier) break;
      if (black.includes(i) || white.includes(i)) continue;
      (sol[i] === SHADED ? black : white).push(i);
    }
    for (const i of shuffle([...black, ...white], rnd)) {
      const list = black.includes(i) ? black : white, at = list.indexOf(i);
      list.splice(at, 1);
      const p = build();
      const t = maxTier >= 5 ? grade(p).tier : quickTier(p);
      if (!t || t > maxTier || solutions(p, 2).length !== 1) list.splice(at, 0, i);
    }
    const p = build();
    const g = grade(p);
    if (!g.tier || g.tier > maxTier) continue;
    const d: StatuesData = { size: N, pieces, black: black.slice().sort((a, b) => a - b), white: white.slice().sort((a, b) => a - b) };
    return { d, sol: Array.from(sol, (x) => (x === SHADED ? SHADED : EMPTY)), tier: g.tier, steps: g.steps };
  }
  return null;
}
