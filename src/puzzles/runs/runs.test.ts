import { describe, expect, it } from 'vitest';
import pack from '../../packs/runs.json';
import { countSolutions, grade, load, satisfies, type RunsData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: RunsData; sol: number[] }[];

describe('runs pack', () => {
  it('has 200 puzzles numbered 1..N in difficulty order', () => {
    expect(puzzles.length).toBe(200);
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(countSolutions(p, 2, undefined, undefined, 1e6).count, `#${e.n}`).toBe(1);
      expect(satisfies(p, e.sol)).toBe(true);
      expect(grade(p).tier, `#${e.n}`).toBeGreaterThan(0);
    }
  }, 300000);
});
