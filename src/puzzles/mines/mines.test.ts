import { describe, expect, it } from 'vitest';
import pack from '../../packs/mines.json';
import { grade, load, MINE, type MinesData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: MinesData; sol: number[] }[];

describe('mines pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has clears by reasoning from an empty opening', () => {
    for (const e of puzzles) {
      const p = load(e.d, e.sol);
      // Logic alone clears it from the opening, so the answer is unique.
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
      expect(e.sol[e.d.start], `No. ${e.n}`).not.toBe(MINE);
      expect(p.num[e.d.start], `No. ${e.n}`).toBe(0);
    }
  }, 120000);
});
