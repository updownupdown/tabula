import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { yote } from './def';
import { C, initial, moves, outcome, play, total, YState } from './rules';

describe('yote', () => {
  it('starts empty with twelve in hand', () => {
    const s = initial();
    expect(s.hand).toEqual([12, 12]);
    expect(moves(s).every((m) => m.f === -1)).toBe(true);
  });
  it('a capture removes two pieces', () => {
    const b = new Array(30).fill(0);
    b[0] = 1; b[1] = 2; b[10] = 2;
    const s: YState = { b, hand: [0, 3], turn: 0, quiet: 0, ply: 9 };
    const caps = moves(s).filter((m) => m.cap === 1);
    expect(caps.length).toBe(2); // bonus: the piece on 10, or one from hand
    for (const m of caps) expect(total(play(s, m), 1)).toBe(total(s, 1) - 2);
  });
  it('jumps never wrap round a row', () => {
    const b = new Array(30).fill(0);
    b[C - 2] = 1; b[C - 1] = 2;
    const s: YState = { b, hand: [0, 0], turn: 0, quiet: 0, ply: 9 };
    expect(moves(s).some((m) => m.cap !== undefined)).toBe(false);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 300 && !outcome(s); ply++) s = play(s, chooseMove(yote, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
