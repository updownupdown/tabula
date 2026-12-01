import { makeRng, shuffle } from '../../engine/rng';
import { BlocksData, countSolutions, grade, load } from './engine';

/** Splits the grid into blocks of 1..maxSize cells, no two same-size blocks side by side. */
function partition(R: number, C: number, maxSize: number, rnd: () => number): number[] | null {
  const n = R * C;
  const p = load({ rows: R, cols: C, givens: [] });
  const owner = new Int32Array(n).fill(-1);
  const size: number[] = [];
  const weights = [0, 0.05, 0.14, 0.2, 0.2, 0.17, 0.12, 0.08, 0.04];
  const pick = () => {
    let x = rnd() * weights.slice(0, maxSize + 1).reduce((a, b) => a + b, 0);
    for (let k = 1; k <= maxSize; k++) { x -= weights[k]; if (x <= 0) return k; }
    return 3;
  };
  const clash = (cells: number[], s: number, g: number) => cells.some((i) => p.nb[i].some((j) => owner[j] >= 0 && owner[j] !== g && size[owner[j]] === s));
  for (const startCell of shuffle(Array.from({ length: n }, (_, k) => k), rnd)) {
    if (owner[startCell] >= 0) continue;
    const g = size.length;
    const want = pick();
    const cells = [startCell];
    owner[startCell] = g;
    while (cells.length < want) {
      const opts = shuffle([...new Set(cells.flatMap((i) => p.nb[i]))].filter((j) => owner[j] < 0), rnd);
      if (!opts.length) break;
      owner[opts[0]] = g;
      cells.push(opts[0]);
    }
    // Shrink until it doesn't clash with a same-size neighbour.
    while (cells.length && clash(cells, cells.length, g)) owner[cells.pop()!] = -1;
    if (!cells.length) {
      // Even a single cell clashes: grow it into its neighbour region instead.
      return null;
    }
    // Popping can leave the block in pieces; keep it only if connected.
    const seen = new Set([cells[0]]), q = [cells[0]];
    for (let h = 0; h < q.length; h++) for (const j of p.nb[q[h]]) if (owner[j] === g && !seen.has(j)) { seen.add(j); q.push(j); }
    if (q.length !== cells.length) return null;
    size.push(cells.length);
  }
  return Array.from(owner, (g) => size[g]);
}

export function generate(R: number, C: number, seed: number, maxTier: number, maxSize = 7) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 60; attempt++) {
    const sol = partition(R, C, maxSize, rnd);
    if (!sol) continue;
    const d: BlocksData = { rows: R, cols: C, givens: sol.slice() };
    for (const i of shuffle(Array.from({ length: R * C }, (_, k) => k), rnd)) {
      const keep = d.givens[i];
      d.givens[i] = 0;
      const p = load(d);
      if (countSolutions(p) !== 1) { d.givens[i] = keep; continue; }
      if (maxTier < 5) { const t = grade(p).tier; if (!t || t > maxTier) { d.givens[i] = keep; continue; } }
    }
    const p = load(d);
    const g = grade(p);
    if (!g.tier) continue;
    return { d, sol, tier: g.tier, steps: g.steps, givens: d.givens.filter(Boolean).length };
  }
  return null;
}
