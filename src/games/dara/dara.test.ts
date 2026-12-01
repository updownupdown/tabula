import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { dara } from './def';
import { C, DState, initial, moves, N, outcome, play, total } from './rules';

const empty = (): number[] => new Array(N).fill(0);

describe('dara', () => {
  it('drops twelve each and never makes a three while dropping', () => {
    let s = initial();
    for (let k = 0; k < 24; k++) {
      const ms = moves(s);
      expect(ms.every((m) => m.f === -1 && m.cap === undefined)).toBe(true);
      s = play(s, ms[Math.floor(ms.length / 2)]);
    }
    expect(s.hand).toEqual([0, 0]);
    expect(moves(s).every((m) => m.f >= 0)).toBe(true);
  });
  it('a line of exactly three removes a piece; four does not', () => {
    const b = empty();
    b[0] = 1; b[1] = 1; b[C + 2] = 1; b[20] = 2; b[21] = 2; b[22] = 2;
    const s: DState = { b, hand: [0, 0], turn: 0, quiet: 0, ply: 30 };
    const caps = moves(s).filter((m) => m.f === C + 2 && m.t === 2);
    expect(caps.length).toBe(3);
    expect(total(play(s, caps[0]), 1)).toBe(2);
    const b4 = empty();
    b4[0] = 1; b4[1] = 1; b4[2] = 1; b4[C + 3] = 1; b4[20] = 2; b4[21] = 2; b4[23] = 2;
    const s4: DState = { b: b4, hand: [0, 0], turn: 0, quiet: 0, ply: 30 };
    expect(moves(s4).filter((m) => m.f === C + 3 && m.t === 3).every((m) => m.cap === undefined)).toBe(true);
  });
  it('two pieces left loses', () => {
    const b = empty();
    b[0] = 1; b[1] = 1; b[2] = 1; b[20] = 2; b[22] = 2;
    expect(outcome({ b, hand: [0, 0], turn: 1, quiet: 0, ply: 40 })!.winner).toBe(0);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 400 && !outcome(s); ply++) s = play(s, chooseMove(dara, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
