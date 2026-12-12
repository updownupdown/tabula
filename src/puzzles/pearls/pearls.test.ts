import { describe, expect, it } from 'vitest';
import pack from '../../packs/pearls.json';
import { countSolutions, grade, isSolved, load, PearlsData } from './engine';
import type { Pack } from '../kit';

const P = pack as unknown as Pack<PearlsData>;

describe('pearls pack', () => {
  it('has 200 numbered puzzles, easiest first', () => {
    expect(P.puzzles.length).toBe(200);
    P.puzzles.forEach((e, k) => expect(e.n).toBe(k + 1));
    for (let k = 1; k < P.puzzles.length; k++) expect(P.puzzles[k].grade).toBeGreaterThanOrEqual(P.puzzles[k - 1].grade);
  });
  it('every answer is a loop through all its pearls', () => {
    for (const e of P.puzzles) expect(isSolved(load(e.d), e.sol)).toBe(true);
  });
  it('a sample is unique and solvable by the graded techniques', () => {
    for (const e of P.puzzles.filter((_, k) => k % 10 === 0)) {
      const p = load(e.d);
      expect(countSolutions(p)).toBe(1);
      expect(grade(p).tier).toBeGreaterThan(0);
    }
  });
});

describe('pearls rule-break nudge', () => {
  it('never flags any part of a real answer', async () => {
    const { brokenDots } = await import('./engine');
    for (const e of P.puzzles.slice(0, 60)) {
      const p = load(e.d), sol = Uint8Array.from(e.sol);
      expect(brokenDots(p, sol).size).toBe(0);
      // Any subset of the answer's lines is also never flagged.
      const part = sol.map((x, k) => (x === 1 && k % 3 ? 1 : 0));
      expect(brokenDots(p, part).size).toBe(0);
    }
  });
  it('flags a white pearl that turns and a black pearl that goes straight', async () => {
    const { brokenDots } = await import('./engine');
    const pearls = new Array(25).fill(0); pearls[12] = 1; pearls[6] = 2;
    const p = load({ size: 5, pearls });
    const s = new Uint8Array(p.nE);
    s[p.dir[12][0]] = 1; s[p.dir[12][1]] = 1;   // white turns
    s[p.dir[6][1]] = 1; s[p.dir[6][3]] = 1;     // black straight
    const b = brokenDots(p, s);
    expect(b.has(12)).toBe(true);
    expect(b.has(6)).toBe(true);
  });
});
