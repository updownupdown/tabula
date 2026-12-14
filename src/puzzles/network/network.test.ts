import { describe, expect, it } from 'vitest';
import pack from '../../packs/network.json';
import { countSolutions, grade, isSolved, load, turn, type NetworkData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: NetworkData; sol: number[] }[];

describe('network pack', () => {
  it('has 200 puzzles numbered 1..N in difficulty order', () => {
    expect(puzzles.length).toBe(200);
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(isSolved(p, e.sol)).toBe(true);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
      // Locked tiles start in place, and no puzzle starts solved.
      e.d.locked.forEach((m, i) => { if (m) expect(turn(e.d.tiles[i], 0)).toBe(m); });
      expect(isSolved(p, new Array(e.d.size ** 2).fill(0)), `No. ${e.n}`).toBe(false);
    }
  }, 60000);
});

describe('network finish', () => {
  it('keeps tiles that already look right, so a straight pipe never spins half way round', async () => {
    const { network } = await import('./def');
    const p = load({ size: 2, tiles: [5, 5, 5, 5], locked: [0, 0, 0, 0] });
    const out = network.finish!(p, { v: Uint8Array.from([2, 3, 0, 1]) }, Uint8Array.from([0, 1, 2, 1]));
    expect(Array.from(out.v)).toEqual([2, 3, 0, 1]);
  });
});
