import { describe, expect, it } from 'vitest';
import pack from '../../packs/towers.json';
import { countSolutions, grade, satisfies, type TowersData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: TowersData; sol: number[] }[];

describe('towers pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const p of puzzles) {
      expect(countSolutions(p.d), `No. ${p.n}`).toBe(1);
      expect(satisfies(p.d, p.sol)).toBe(true);
      p.d.givens.forEach((g, i) => { if (g) expect(p.sol[i]).toBe(g); });
      expect(grade(p.d).tier, `No. ${p.n}`).toBeGreaterThan(0);
    }
  }, 180000);
});

describe('towers sightlines', () => {
  it('counts what you can see', async () => {
    const { visible } = await import('./engine');
    expect(visible([1, 2, 3, 4])).toBe(4);
    expect(visible([4, 1, 2, 3])).toBe(1);
    expect(visible([2, 1, 4, 3])).toBe(2);
  });
});
