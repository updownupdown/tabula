import { describe, expect, it } from 'vitest';
import pack from '../../packs/colournono.json';
import { cluesOf, fromImage, grade, solveLine, X, type ColourNonoData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: ColourNonoData; sol: number[] }[];

describe('colour nonogram lines', () => {
  it('lets runs of different colours touch, but not the same colour', () => {
    expect(cluesOf([1, 1, 2, 0, 2])).toEqual([[2, 1], [1, 2], [1, 2]]);
    // 2 red then 2 blue in four cells: only one way.
    expect(Array.from(solveLine([[2, 1], [2, 2]], [0, 0, 0, 0], 2)!)).toEqual([1, 1, 2, 2]);
    // 2 red then 1 red in four cells: also only one way, with a gap.
    expect(Array.from(solveLine([[2, 1], [1, 1]], [0, 0, 0, 0], 2)!)).toEqual([1, 1, X, 1]);
    expect(solveLine([[2, 1], [2, 1]], [0, 0, 0, 0], 2)).toBeNull();
  });
});

describe('colour nonograms pack', () => {
  it('has 200 puzzles numbered 1..N in difficulty order', () => {
    expect(puzzles.length).toBe(200);
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('clues come from the answer, and every puzzle is solvable by reasoning', () => {
    for (const e of puzzles) {
      const again = fromImage(e.d.rows, e.d.cols, e.d.colours, e.d.pal, e.sol);
      expect(again.rowClues, `No. ${e.n}`).toEqual(e.d.rowClues);
      expect(again.colClues, `No. ${e.n}`).toEqual(e.d.colClues);
      expect(grade(e.d).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 120000);
});
