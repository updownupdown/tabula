import { describe, expect, it } from 'vitest';
import pack from '../../packs/islands.json';
import { countSolutions, deductions, grade, isSolved, LAND, load, SEA, type IslandsData } from './engine';
import { generate } from './generator';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: IslandsData; sol: number[] }[];

describe('islands pack', () => {
  it('is numbered 1..N in difficulty order', () => {
    puzzles.forEach((p, i) => expect(p.n).toBe(i + 1));
    for (let i = 1; i < puzzles.length; i++) expect(puzzles[i].grade).toBeGreaterThanOrEqual(puzzles[i - 1].grade);
  });
  it('every puzzle has one solution, matches it, and is solvable by reasoning', () => {
    for (const e of puzzles) {
      const p = load(e.d);
      expect(isSolved(p, e.sol), `No. ${e.n}`).toBe(true);
      expect(countSolutions(p), `No. ${e.n}`).toBe(1);
      expect(grade(p).tier, `No. ${e.n}`).toBeGreaterThan(0);
    }
  }, 300000);
  it('has islands shaped like published ones: few single cells, about 40% land', () => {
    const big = puzzles.filter((e) => e.d.rows >= 8);
    const clues = big.flatMap((e) => e.d.clues.filter((x) => x));
    expect(clues.filter((x) => x === 1).length / clues.length).toBeLessThan(0.25);
    const land = big.reduce((a, e) => a + e.d.clues.reduce((s, x) => s + x, 0) / (e.d.rows * e.d.cols), 0) / big.length;
    expect(land).toBeGreaterThan(0.33);
  });
});

describe('islands hints', () => {
  it('every step of a hint-by-hint solve agrees with the solution', () => {
    for (const e of puzzles.filter((_, k) => k % 8 === 0)) {
      const p = load(e.d);
      const v = Uint8Array.from(e.d.clues, (x) => (x ? LAND : 0));
      for (let k = 0; k < 400; k++) {
        const ds = deductions(p, v);
        if (!ds.length) break;
        for (const s of ds[0].set) {
          expect(s.v, `No. ${e.n} step ${k} (${ds[0].technique}) cell ${s.i}`).toBe(e.sol[s.i] === SEA ? SEA : LAND);
          v[s.i] = s.v;
        }
      }
      expect(isSolved(p, v), `No. ${e.n}`).toBe(true);
    }
  }, 300000);
  it('makes unique puzzles with bigger islands', () => {
    let made = 0;
    for (let s = 1; made < 3 && s < 60; s++) {
      const g = generate(7, 7, s * 7907);
      if (!g) continue;
      made++;
      expect(countSolutions(load(g.d))).toBe(1);
      expect(g.d.clues.filter((x) => x === 1).length).toBeLessThanOrEqual(Math.ceil(0.2 * g.d.clues.filter((x) => x).length));
    }
    expect(made).toBe(3);
  }, 120000);
});
