import { describe, expect, it } from 'vitest';
import pack from '../../packs/pearls.json';
import { countSolutions, grade, isSolved, load, PearlsData } from './engine';
import type { Pack } from '../kit';

const P = pack as unknown as Pack<PearlsData>;

describe('pearls pack', () => {
  it('has 200 numbered puzzles, easiest first', () => {
    expect(P.puzzles.length).toBe(200);
    P.puzzles.forEach((e, k) => expect(e.n).toBe(k + 1));
    for (let k = 1; k < P.puzzles.length; k++) expect(P.puzzles[k].grade).toBeGreaterThanOrEqual(P.puzzles[k - 1].grade);
  });
  it('every answer is a loop through all its pearls', () => {
    for (const e of P.puzzles) expect(isSolved(load(e.d), e.sol)).toBe(true);
  });
  it('a sample is unique and solvable by the graded techniques', () => {
    for (const e of P.puzzles.filter((_, k) => k % 10 === 0)) {
      const p = load(e.d);
      expect(countSolutions(p)).toBe(1);
      expect(grade(p).tier).toBeGreaterThan(0);
    }
  });
});
