import { describe, expect, it } from 'vitest';
import pack from '../../packs/fleet.json';
import { countSolutions, FleetData, G_WATER, grade, load, shapeOf, SHIP } from './engine';
import type { Pack } from '../kit';

const P = pack as unknown as Pack<FleetData>;

describe('fleet pack', () => {
  it('has 200 numbered puzzles, easiest first', () => {
    expect(P.puzzles.length).toBe(200);
    P.puzzles.forEach((e, k) => expect(e.n).toBe(k + 1));
    for (let k = 1; k < P.puzzles.length; k++) expect(P.puzzles[k].grade).toBeGreaterThanOrEqual(P.puzzles[k - 1].grade);
  });
  it('every answer matches its counts and givens', () => {
    for (const e of P.puzzles) {
      const N = e.d.size;
      for (let r = 0; r < N; r++) expect(e.sol.slice(r * N, r * N + N).filter((x) => x === SHIP).length).toBe(e.d.rows[r]);
      e.d.givens.forEach((g, i) => { if (g) expect(g === G_WATER ? e.sol[i] !== SHIP : g === shapeOf(N, e.sol, i)).toBe(true); });
    }
  });
  it('a sample is unique and solvable by the graded techniques', () => {
    for (const e of P.puzzles.filter((_, k) => k % 10 === 0)) {
      const p = load(e.d);
      expect(countSolutions(p)).toBe(1);
      const tier = grade(p).tier;
      expect(tier).toBeGreaterThan(0);
      // Pack v2: no puzzle needs a long chain of "what if" to finish.
      expect(tier).toBeLessThan(5);
    }
  });
});
