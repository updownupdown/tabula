import { describe, expect, it } from 'vitest';
import pack from '../../packs/loop.json';
import { countSolutions, grade, isSolved, load, type LoopData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: LoopData; sol: number[] }[];

describe('loop pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('the stored loop solves it, it is the only one, and reasoning reaches it', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(isSolved(p, e.sol), `No. ${e.n}`).toBe(true);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      const tier = grade(p).tier;
      expect(tier, `No. ${e.n}`).toBeGreaterThan(0);
      // Pack v2: no puzzle needs a long chain of "what if" to finish.
      expect(tier, `No. ${e.n}`).toBeLessThan(5);
    }
  });
});
