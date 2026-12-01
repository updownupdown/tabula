import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, KEPT, load, SHADED, ShadeData } from './engine';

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
 * Start from a Latin square (no repeats anywhere), pick a scatter of shaded
 * cells that never touch and keep the whites connected, then give each
 * shaded cell a number that repeats one of the whites in its row or column.
 */
export function generate(N: number, seed: number, density = 0.3) {
  const rnd = makeRng(seed);
  const n = latin(N, rnd);
  const sol = new Array(N * N).fill(KEPT);
  const base = load({ size: N, n });
  for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k), rnd)) {
    if (rnd() > density * 1.6) continue;
    if (base.nb[i].some((j) => sol[j] === SHADED)) continue;
    sol[i] = SHADED;
    // Keep the whites in one piece.
    const seen = new Uint8Array(N * N);
    const start = sol.indexOf(KEPT);
    const st = [start];
    seen[start] = 1;
    let cnt = 0;
    while (st.length) { const a = st.pop()!; cnt++; for (const b of base.nb[a]) if (!seen[b] && sol[b] === KEPT) { seen[b] = 1; st.push(b); } }
    if (cnt !== sol.filter((x) => x === KEPT).length) sol[i] = KEPT;
  }
  for (let i = 0; i < N * N; i++) {
    if (sol[i] !== SHADED) continue;
    const whites = base.peers[i].filter((j) => sol[j] === KEPT);
    n[i] = n[whites[Math.floor(rnd() * whites.length)]];
  }
  const d: ShadeData = { size: N, n };
  const p = load(d);
  if (countSolutions(p) !== 1) return null;
  const g = grade(p);
  if (!g.tier) return null;
  return { d, sol, tier: g.tier, steps: g.steps };
}
