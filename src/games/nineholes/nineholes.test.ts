import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { nineHoles } from './def';
import { initial, moves, outcome, play } from './rules';

describe('nine holes', () => {
  it('places three stones each, then slides', () => {
    let s = initial();
    for (let k = 0; k < 6; k++) { expect(moves(s)[0].f).toBe(-1); s = play(s, moves(s).find((m) => !outcome(play(s, m)))!); }
    expect(moves(s).every((m) => m.f >= 0)).toBe(true);
  });
  it('a row across wins, a diagonal does not', () => {
    expect(outcome({ b: [1, 1, 1, 2, 2, 0, 2, 0, 0], side: 1, n: 6 })!.winner).toBe(0);
    expect(outcome({ b: [1, 2, 0, 2, 1, 0, 2, 0, 1], side: 1, n: 6 })).toBeNull();
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 100 && !outcome(s); ply++) s = play(s, chooseMove(nineHoles, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
