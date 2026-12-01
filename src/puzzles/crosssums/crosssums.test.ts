import { describe, expect, it } from 'vitest';
import pack from '../../packs/crosssums.json';
import { combos, countSolutions, grade, load, type CrossSumsData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: CrossSumsData; sol: number[] }[];

describe('combinations', () => {
  it('knows the one-way sums', () => {
    expect(combos(3, 2)).toEqual([0b110]);
    expect(combos(17, 2)).toEqual([(1 << 8) | (1 << 9)]);
    expect(combos(10, 2).length).toBe(4);
  });
});

describe('cross sums pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every run adds up, digits never repeat in a run, and the answer is unique and reachable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      for (const run of p.runs) {
        const ds = run.cells.map((i) => e.sol[i]);
        expect(run.cells.length).toBeGreaterThanOrEqual(2);
        expect(ds.reduce((a, b) => a + b, 0)).toBe(run.sum);
        expect(new Set(ds).size).toBe(ds.length);
      }
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  });
});
