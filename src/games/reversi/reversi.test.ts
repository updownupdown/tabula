import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { reversi } from './def';
import { initial, moves, outcome, play, type ReversiState } from './rules';

describe('reversi', () => {
  it('opens with four moves that flip one disc', () => {
    const s = initial();
    expect(moves(s).sort((a, b) => a - b)).toEqual([19, 26, 37, 44]);
    const n = play(s, 19);
    expect(n.b[27]).toBe(0);
  });
  it('passes when stuck but the other side can move', () => {
    const b = new Array(64).fill(-1);
    b[0] = 0; b[1] = 1; // side 1 can't flip anything; side 0 can play 2
    const s: ReversiState = { b, turn: 1 };
    expect(moves(s)).toEqual([-1]);
    expect(outcome(s)).toBeNull();
  });
  it('the computer finishes whole games', () => {
    for (let level = 0; level < 2; level++) {
      let s = initial();
      while (!outcome(s)) { const m = chooseMove(reversi, s, level); expect(moves(s)).toContain(m); s = play(s, m); }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
