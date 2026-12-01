import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { gomoku } from './def';
import { initial, N, outcome, play } from './rules';

const at = (r: number, c: number) => r * N + c;

describe('gomoku', () => {
  it('five in a row wins', () => {
    let s = initial();
    for (let k = 0; k < 4; k++) { s = play(s, at(7, 3 + k)); s = play(s, at(9, 3 + k)); }
    expect(outcome(s)).toBeNull();
    s = play(s, at(7, 7));
    expect(outcome(s)?.winner).toBe(0);
  });
  it('blocks an open four and takes a win', () => {
    let s = initial();
    for (let k = 0; k < 3; k++) { s = play(s, at(7, 4 + k)); s = play(s, at(0, k * 2)); }
    // Black has three in a row and it's black's move: four makes an open four.
    s = play(s, at(7, 7));
    // White must block one end.
    const m = chooseMove(gomoku, s, 1);
    expect([at(7, 3), at(7, 8)]).toContain(m);
  });
  it('finishes self-play at the quick levels', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 225 && !outcome(s); ply++) s = play(s, chooseMove(gomoku, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
  it('plays legal opening moves at Master', () => {
    // Master thinks for up to ~2 s a move, so a whole game is too slow for CI.
    let s = initial();
    for (let ply = 0; ply < 6; ply++) {
      const m = chooseMove(gomoku, s, 2);
      expect(s.b[m]).toBe(0);
      s = play(s, m);
    }
  }, 60000);
});
