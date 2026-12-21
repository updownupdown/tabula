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
  it('a full board is a draw, not a loss for the side to move', () => {
    // Fill all 24 points alternately; outcome must call it a draw whoever is to move.
    const b = Array.from({ length: 24 }, (_, i) => i % 2);
    const s = { b, hand: [0, 0] as [number, number], turn: 1 as const, quiet: 0 };
    expect(outcome(s)?.winner).toBe(-1);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 400 && !outcome(s); ply++) s = play(s, chooseMove(twelve, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
