import { describe, expect, it } from 'vitest';
import pack from '../../packs/letters.json';
import { countSolutions, grade, load, satisfies, type LettersData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: LettersData; sol: number[] }[];

describe('letters pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const p of puzzles) {
      expect(countSolutions(load(p.d)), `No. ${p.n}`).toBe(1);
      expect(satisfies(load(p.d), p.sol)).toBe(true);
      p.d.givens.forEach((g, i) => { if (g) expect(p.sol[i]).toBe(g); });
      expect(grade(load(p.d)).tier, `No. ${p.n}`).toBeGreaterThan(0);
    }
  }, 60000);
});
