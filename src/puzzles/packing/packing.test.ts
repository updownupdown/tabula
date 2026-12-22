import { describe, expect, it } from 'vitest';
import pack from '../../packs/packing.json';
import { deductions, grade, isSolved, load, solve, type PackingData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: PackingData; sol: number[] }[];

describe('packing pack', () => {
  it('has 200 puzzles numbered 1..N in difficulty order', () => {
    expect(puzzles.length).toBe(200);
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has exactly one answer, and hints alone reach it', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      const s = solve(p);
      expect(s.count, `#${e.n}`).toBe(1);
      expect(isSolved(p, e.sol), `#${e.n}`).toBe(true);
      expect(grade(p).tier, `#${e.n}`).toBeGreaterThan(0);
      const v = new Uint8Array(e.sol.length);
      for (let k = 0; k < 400; k++) {
        const d = deductions(p, v)[0];
        if (!d) break;
        for (const x of d.set) { expect(e.sol[x.i], `#${e.n}`).toBe(x.v); v[x.i] = x.v; }
      }
      expect(isSolved(p, v), `#${e.n}`).toBe(true);
    }
  }, 300000);
});
