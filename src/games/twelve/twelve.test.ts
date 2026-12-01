import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { twelve } from './def';
import { initial, MILLS, moves, outcome, play } from './rules';

describe("twelve men's morris", () => {
  it('has 20 mills including the diagonals', () => {
    expect(MILLS).toHaveLength(20);
    expect(initial().hand).toEqual([12, 12]);
    expect(moves(initial())).toHaveLength(24);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 400 && !outcome(s); ply++) s = play(s, chooseMove(twelve, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
