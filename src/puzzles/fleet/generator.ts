import { makeRng, shuffle } from '../../engine/rng';
import { countSolutions, FleetData, G_WATER, grade, load, shapeOf, SHIP } from './engine';

function place(N: number, fleet: number[], rnd: () => number): Uint8Array | null {
  const g = new Uint8Array(N * N);
  const free = (r: number, c: number) => {
    for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < N && cc < N && g[rr * N + cc]) return false;
    }
    return true;
  };
  for (const L of fleet) {
    let ok = false;
    for (let t = 0; t < 200 && !ok; t++) {
      const h = rnd() < 0.5, r = Math.floor(rnd() * N), c = Math.floor(rnd() * N);
      if (h ? c + L > N : r + L > N) continue;
      const cells = Array.from({ length: L }, (_, k) => (h ? [r, c + k] : [r + k, c]));
      if (!cells.every(([a, b]) => free(a, b))) continue;
      for (const [a, b] of cells) g[a * N + b] = SHIP;
      ok = true;
    }
    if (!ok) return null;
  }
  return g;
}

export function generate(N: number, fleet: number[], seed: number, maxTier: number) {
  const rnd = makeRng(seed);
  for (let attempt = 0; attempt < 20; attempt++) {
    const sol = place(N, fleet, rnd);
    if (!sol) continue;
    const rows = Array.from({ length: N }, (_, r) => sol.slice(r * N, r * N + N).filter((x) => x === SHIP).length);
    const cols = Array.from({ length: N }, (_, c) => Array.from({ length: N }, (_, r) => sol[r * N + c]).filter((x) => x === SHIP).length);
    const d: FleetData = { size: N, fleet, rows, cols, givens: new Array(N * N).fill(0) };
    const reveal = (i: number) => { d.givens[i] = sol[i] === SHIP ? shapeOf(N, sol, i) : G_WATER; };
    // Add givens where two answers differ until only one is left.
    let guard = 0;
    for (;;) {
      const outs: Uint8Array[] = [];
      const n = countSolutions(load(d), 2, outs);
      if (n === 1) break;
      if (n === 0 || ++guard > 40) { d.givens.fill(-1); break; }
      const diff = shuffle(Array.from({ length: N * N }, (_, k) => k).filter((k) => !d.givens[k] && (outs[0][k] === SHIP) !== (outs[1][k] === SHIP)), rnd);
      // Prefer revealing a ship piece; it says more.
      const pick = diff.find((k) => sol[k] === SHIP) ?? diff[0];
      reveal(pick);
    }
    if (d.givens[0] === -1) continue;
    // Easier grades: reveal more until the puzzle needs nothing harder.
    if (maxTier < 5) {
      for (let k = 0; k < 30; k++) {
        const t = grade(load(d)).tier;
        if (t && t <= maxTier) break;
        const open = Array.from({ length: N * N }, (_, j) => j).filter((j) => !d.givens[j]);
        const ships = open.filter((j) => sol[j] === SHIP);
        const pool = ships.length && rnd() < 0.6 ? ships : open;
        reveal(pool[Math.floor(rnd() * pool.length)]);
      }
    }
    // Drop givens that are no longer needed.
    for (const i of shuffle(Array.from({ length: N * N }, (_, k) => k).filter((k) => d.givens[k]), rnd)) {
      const keep = d.givens[i];
      d.givens[i] = 0;
      if (countSolutions(load(d)) !== 1) { d.givens[i] = keep; continue; }
      if (maxTier < 5) { const t = grade(load(d)).tier; if (!t || t > maxTier) d.givens[i] = keep; }
    }
    const g = grade(load(d));
    if (!g.tier) continue;
    return { d, sol: Array.from(sol), tier: g.tier, steps: g.steps, givens: d.givens.filter(Boolean).length };
  }
  return null;
}
