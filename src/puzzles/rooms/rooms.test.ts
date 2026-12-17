import { describe, expect, it } from 'vitest';
import pack from '../../packs/rooms.json';
import { countSolutions, grade, load, isSolved, RoomsData } from './engine';
import type { Pack } from '../kit';

const P = pack as unknown as Pack<RoomsData>;

describe('rooms pack', () => {
  it('has 200 numbered puzzles, easiest first', () => {
    expect(P.puzzles.length).toBe(200);
    P.puzzles.forEach((e, k) => expect(e.n).toBe(k + 1));
    for (let k = 1; k < P.puzzles.length; k++) expect(P.puzzles[k].grade).toBeGreaterThanOrEqual(P.puzzles[k - 1].grade);
  });
  it('every answer keeps the rules and the givens', () => {
    for (const e of P.puzzles) {
      const p = load(e.d);
      expect(isSolved(p, e.sol)).toBe(true);
      e.d.clues.forEach((k, g) => { if (k >= 0) expect(p.cells[g].filter((x) => e.sol[x] === 1).length).toBe(k); });
    }
  });
  it('a sample is unique and solvable by the graded techniques', () => {
    for (const e of P.puzzles.filter((_, k) => k % 25 === 0)) {
      const p = load(e.d);
      expect(countSolutions(p)).toBe(1);
      const tier = grade(p).tier;
      expect(tier).toBeGreaterThan(0);
      // Pack v2: no puzzle needs a long chain of "what if" to finish.
      expect(tier).toBeLessThan(5);
    }
  }, 60000);
});
