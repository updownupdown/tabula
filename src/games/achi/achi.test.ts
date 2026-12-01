import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { achi } from './def';
import { ADJ, initial, moves, outcome, play } from './rules';

describe('achi', () => {
  it('places four pieces each, then slides into the one gap', () => {
    let s = initial();
    for (let k = 0; k < 8; k++) { expect(moves(s)[0].f).toBe(-1); s = play(s, moves(s).find((m) => !outcome(play(s, m)))!); }
    expect(s.b.filter((x) => !x).length).toBe(1);
    expect(moves(s).every((m) => m.f >= 0 && s.b[m.t] === 0)).toBe(true);
  });
  it('lines run along the diagonals too', () => {
    expect(ADJ[4].length).toBe(8);
    expect(ADJ[1].sort()).toEqual([0, 2, 4]);
    expect(ADJ[0].sort()).toEqual([1, 3, 4]);
    expect(outcome({ b: [1, 2, 0, 2, 1, 2, 0, 0, 1], side: 1, n: 6 })!.winner).toBe(0);
  });
  it('a side with no move loses', () => {
    // Dark to move; the gap at 0 touches only pale pieces.
    const s = { b: [0, 1, 2, 1, 1, 2, 2, 2, 1], side: 1 as const, n: 8 };
    expect(moves(s).length).toBe(0);
    expect(outcome(s)!.winner).toBe(0);
  });
  it('self-play finishes', () => {
    for (const level of [0, 2]) {
      let s = initial();
      for (let ply = 0; ply < 100 && !outcome(s); ply++) s = play(s, chooseMove(achi, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
