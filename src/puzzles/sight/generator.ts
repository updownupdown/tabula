import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, grade, load, SHADED, SightData, views, WHITE } from './engine';

/** A scatter of shaded cells that never touch and leave the whites in one piece. */
function scatter(R: number, C: number, density: number, rnd: () => number): number[] {
  const p = load({ rows: R, cols: C, clues: [] });
  const sol = new Array(R * C).fill(WHITE);
  for (const i of shuffle(Array.from({ length: R * C }, (_, k) => k), rnd)) {
    if (rnd() > density * 1.5) continue;
    if (p.nb[i].some((j) => sol[j] === SHADED)) continue;
    sol[i] = SHADED;
    const seen = new Uint8Array(R * C), start = sol.indexOf(WHITE), st = [start];
    seen[start] = 1;
    let cnt = 0;
    while (st.length) { const a = st.pop()!; cnt++; for (const b of p.nb[a]) if (!seen[b] && sol[b] === WHITE) { seen[b] = 1; st.push(b); } }
    if (cnt !== sol.filter((x) => x === WHITE).length) sol[i] = WHITE;
  }
  return sol;
}

export function generate(R: number, C: number, seed: number, maxTier: number, density = 0.25) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 10; attempt++) {
    const sol = scatter(R, C, density, rnd);
    const base = load({ rows: R, cols: C, clues: [] });
    const all = views(base, sol);
    const d: SightData = { rows: R, cols: C, clues: all.slice() };
    if (countSolutions(load(d)) !== 1) continue;
    for (const i of shuffle(Array.from({ length: R * C }, (_, k) => k), rnd)) {
      if (!d.clues[i]) continue;
      const keep = d.clues[i];
      d.clues[i] = 0;
      const p = load(d);
      if (countSolutions(p) !== 1) { d.clues[i] = keep; continue; }
      if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) { d.clues[i] = keep; continue; } }
    }
    const g = grade(load(d));
    if (!g.tier) continue;
    return { d, sol, tier: g.tier, steps: g.steps, clues: d.clues.filter(Boolean).length };
  }
  return null;
}
