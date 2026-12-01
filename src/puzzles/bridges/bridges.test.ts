import { describe, expect, it } from 'vitest';
import pack from '../../packs/bridges.json';
import { countSolutions, grade, isSolved, load, type BridgesData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: BridgesData; sol: number[] }[];

describe('bridges pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, the stored one, reachable by reasoning', () => {
    for (const p of puzzles) {
      const b = load(p.d);
      expect(isSolved(b, p.sol), `No. ${p.n}`).toBe(true);
      expect(countSolutions(b), `No. ${p.n}`).toBe(1);
      expect(grade(b).tier, `No. ${p.n}`).toBeGreaterThan(0);
    }
  });
});
