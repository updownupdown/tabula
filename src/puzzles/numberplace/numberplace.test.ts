import { describe, expect, it } from 'vitest';
import pack from '../../packs/numberplace.json';
import { countSolutions, grade, load, type NPData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: NPData; sol: number[] }[];

describe('numberplace pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(e.sol.every((x, i) => !e.d.givens[i] || e.d.givens[i] === x), `No. ${e.n}`).toBe(true);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 120000);
});
