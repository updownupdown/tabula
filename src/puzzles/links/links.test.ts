import { describe, expect, it } from 'vitest';
import pack from '../../packs/links.json';
import { countSolutions, grade, isSolved, load, type LinksData } from './engine';

const puzzles = pack.puzzles as unknown as { n: number; grade: number; d: LinksData; sol: number[] }[];

describe('links pack', () => {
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
    }
  }, 60000);
});

describe('links pack shape', () => {
  it('every line is at least three cells long', () => {
    for (const e of puzzles) {
      const p = load(e.d), nb: number[][] = Array.from({ length: e.d.size ** 2 }, () => []);
      p.edge.forEach(([a, b], k) => { if (e.sol[k]) { nb[a].push(b); nb[b].push(a); } });
      e.d.ends.forEach((x, i) => {
        if (!x) return;
        let len = 1, prev = -1, cur = i;
        while (len === 1 || !e.d.ends[cur]) { const nx = nb[cur].find((j) => j !== prev)!; prev = cur; cur = nx; len++; }
        expect(len, `No. ${e.n}`).toBeGreaterThanOrEqual(3);
      });
    }
  });
});
