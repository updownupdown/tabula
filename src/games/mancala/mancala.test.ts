import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { mancala } from './def';
import { initial, moves, outcome, play } from './rules';

describe('mancala', () => {
  it('starts with 4 seeds in each pit and empty stores', () => {
    const s = initial();
    expect(s.b.reduce((a, x) => a + x, 0)).toBe(48);
    expect(moves(s)).toEqual([0, 1, 2, 3, 4, 5]);
  });
  it('gives another turn when the last seed lands in your store', () => {
    const s = play(initial(), 2);
    expect(s.b[6]).toBe(1);
    expect(s.turn).toBe(0);
  });
  it('captures from an empty pit of your own', () => {
    const s = { b: [1, 0, 0, 0, 0, 0, 0, 0, 0, 0, 5, 0, 0, 0], turn: 0 as const };
    s.b[11] = 3; s.b[12] = 0;
    const t = play(s, 0);
    expect(t.b[6]).toBe(4);
    expect(t.b[11]).toBe(0);
  });
  it('keeps 48 seeds and finishes self-play at every level', () => {
    for (const level of [0, 1, 2]) {
      let s = initial();
      for (let ply = 0; ply < 400 && !outcome(s); ply++) {
        const m = chooseMove(mancala, s, level);
        expect(moves(s)).toContain(m);
        s = play(s, m);
        expect(s.b.reduce((a, x) => a + x, 0)).toBe(48);
      }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
