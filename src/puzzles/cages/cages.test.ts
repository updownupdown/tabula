import { describe, expect, it } from 'vitest';
import pack from '../../packs/cages.json';
import { countSolutions, grade, load, meets, satisfies, type CagesData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: CagesData; sol: number[] }[];

describe('cages pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(satisfies(p, e.sol)).toBe(true);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 240000);
});

describe('cage arithmetic', () => {
  it('checks each operation', () => {
    expect(meets({ cells: [0, 1], target: 7, op: '+' }, [3, 4])).toBe(true);
    expect(meets({ cells: [0, 1], target: 2, op: '−' }, [1, 3])).toBe(true);
    expect(meets({ cells: [0, 1], target: 3, op: '÷' }, [6, 2])).toBe(true);
    expect(meets({ cells: [0, 1, 2], target: 12, op: '×' }, [2, 3, 2])).toBe(true);
    expect(meets({ cells: [0], target: 4, op: '' }, [4])).toBe(true);
  });
});
