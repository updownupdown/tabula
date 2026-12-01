import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { hex } from './def';
import { initial, N, outcome, play } from './rules';

describe('hex', () => {
  it('a column of red joins top to bottom', () => {
    let s = initial();
    for (let r = 0; r < N; r++) { s = play(s, r * N + 2); if (r < N - 1) s = play(s, r * N + 6); }
    expect(outcome(s)?.winner).toBe(0);
  });
  it('self-play always ends with a winner', () => {
    for (const level of [0, 1, 2]) {
      let s = initial();
      for (let ply = 0; ply < N * N && !outcome(s); ply++) s = play(s, chooseMove(hex, s, level));
      expect(outcome(s)?.winner).not.toBe(-1);
    }
  }, 120000);
});
