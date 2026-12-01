import { describe, expect, it } from 'vitest';
import pack from '../../packs/lights.json';
import { countSolutions, grade, isSolved, load, type LightsData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: LightsData; sol: number[] }[];

describe('lights pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(isSolved(p, e.sol), `No. ${e.n}`).toBe(true);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 120000);
});
