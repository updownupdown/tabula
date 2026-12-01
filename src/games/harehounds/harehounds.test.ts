import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { hareHounds } from './def';
import { initial, moves, outcome, play, POS } from './rules';

describe('hare and hounds', () => {
  it('hounds never step left', () => {
    let s = initial();
    for (let k = 0; k < 30 && !outcome(s); k++) {
      if (s.turn === 0) for (const m of moves(s)) expect(POS[m.t].x).toBeGreaterThanOrEqual(POS[m.f].x);
      s = play(s, moves(s)[k % moves(s).length]);
    }
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 200 && !outcome(s); ply++) s = play(s, chooseMove(hareHounds, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
