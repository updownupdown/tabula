import { describe, expect, it } from 'vitest';
import pack from '../../packs/nonograms.json';
import { cluesOf, fromImage, grade, solveLine, type NonogramData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: NonogramData; sol: number[] }[];

describe('line solver', () => {
  it('finds the overlap of a long run', () => {
    expect(Array.from(solveLine([4], [0, 0, 0, 0, 0])!)).toEqual([0, 1, 1, 1, 0]);
  });
  it('rejects a line that cannot fit', () => {
    expect(solveLine([3, 2], [0, 0, 0, 0, 0])).toBeNull();
  });
  it('crosses the rest of a finished line', () => {
    expect(Array.from(solveLine([2], [0, 1, 1, 0, 0])!)).toEqual([2, 1, 1, 2, 2]);
  });
});

describe('nonograms pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('clues match the picture, and every puzzle solves by reasoning (so it is unique)', () => {
    for (const p of puzzles) {
      expect(fromImage(p.d.rows, p.d.cols, p.sol)).toEqual(p.d);
      expect(grade(p.d).tier, `No. ${p.n}`).toBeGreaterThan(0);
      expect(cluesOf([1, 1, 0, 1])).toEqual([2, 1]);
    }
  });
});
