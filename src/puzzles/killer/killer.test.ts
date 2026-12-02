import { describe, expect, it } from 'vitest';
import pack from '../../packs/killer.json';
import { countSolutions, grade, load, type KSData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: KSData; sol: number[] }[];

describe('killer pack', () => {
  it('has 200 puzzles numbered 1..N in difficulty order', () => {
    expect(puzzles.length).toBe(200);
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('cage totals match the answer, with no digit repeated in a cage', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      p.cages.forEach((cs, k) => {
        expect(cs.reduce((a, i) => a + e.sol[i], 0), `No. ${e.n}`).toBe(p.sums[k]);
        expect(new Set(cs.map((i) => e.sol[i])).size, `No. ${e.n}`).toBe(cs.length);
      });
    }
  });
  it('every puzzle has one solution and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 240000);
});
