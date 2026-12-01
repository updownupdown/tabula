import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { toguz } from './def';
import { ALL, initial, moves, outcome, play, TKState } from './rules';

const total = (s: TKState) => s.h.reduce((a, b) => a + b, 0) + s.store[0] + s.store[1];

describe('toguz korgool', () => {
  it('starts with 162 stones and nine moves', () => {
    const s = initial();
    expect(total(s)).toBe(ALL);
    expect(moves(s)).toHaveLength(9);
  });
  it('sows the first stone back into its own hole and takes an even landing', () => {
    // Hole 8 (9 stones) sows 8..16: the last lands in hole 16, making 10: taken.
    const s = play(initial(), 8);
    expect(s.h[8]).toBe(1);
    expect(s.h[16]).toBe(0);
    expect(s.store[0]).toBe(10);
    expect(total(s)).toBe(ALL);
  });
  it('a landing on three makes a tuzdyk', () => {
    const h = new Array(18).fill(0);
    h[0] = 1; h[10] = 2; h[17] = 5;
    let s: TKState = { h, store: [0, 0], tuz: [-1, -1], turn: 0, ply: 4 };
    h[9] = 1; h[0] = 2; // hole 0 with 2 stones: one back in 0, one into 1. Not a capture.
    s = { ...s, h: h.slice() };
    const t = { ...s, h: s.h.slice() };
    t.h[0] = 0; t.h[8] = 3; // 3 stones from hole 8: 8, 9, 10 -> hole 10 becomes 3
    const after = play(t, 8);
    expect(after.tuz[0]).toBe(10);
    expect(after.h[10]).toBe(0);
  });
  it('stones are conserved and self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 420 && !outcome(s); ply++) { s = play(s, chooseMove(toguz, s, level)); expect(total(s)).toBe(ALL); }
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
