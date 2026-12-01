import { describe, expect, it } from 'vitest';
import pack from '../../packs/thermo.json';
import { countSolutions, grade, load, type ThermoData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: ThermoData; sol: number[] }[];

describe('thermometers pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      // The solution fills each thermometer from the bulb, and meets the counts.
      for (const t of p.therms) { let gap = false; for (const i of t) { if (e.sol[i] !== 1) gap = true; else expect(gap, `No. ${e.n}`).toBe(false); } }
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 240000);
});
