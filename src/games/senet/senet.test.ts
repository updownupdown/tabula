import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { senet } from './def';
import { chance, initial, moves, OFF, outcome, play, SenetState } from './rules';

const board = (pieces: Record<number, number>, roll: number, side: 0 | 1 = 0): SenetState => {
  const b = new Array(31).fill(0);
  for (const [k, v] of Object.entries(pieces)) b[Number(k)] = v;
  return { b, off: [0, 0], side, roll, n: 0 };
};

describe('senet', () => {
  it('throw chances add to one', () => {
    expect(chance(initial())!.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1);
  });
  it('swaps with a lone piece, not a guarded pair', () => {
    const s = board({ 10: 1, 12: 2 }, 2);
    const n = play(s, { f: 10, t: 12 });
    expect(n.b[12]).toBe(1);
    expect(n.b[10]).toBe(2);
    expect(moves(board({ 10: 1, 12: 2, 13: 2 }, 2))).toEqual([{ pass: true }]);
  });
  it('every piece stops on 26; the water sends it back', () => {
    expect(moves(board({ 24: 1 }, 3))).toEqual([{ pass: true }]);
    expect(play(board({ 26: 1 }, 1), { f: 26, t: 27 }).b[15]).toBe(1);
    expect(moves(board({ 26: 1 }, 5))).toEqual([{ f: 26, t: OFF }]);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 1200 && !outcome(s); ply++) s = play(s, chooseMove(senet, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
