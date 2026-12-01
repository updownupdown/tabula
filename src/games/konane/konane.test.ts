import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { konane } from './def';
import { initial, moves, outcome, play, taken } from './rules';

describe('konane', () => {
  it('opens with a lift, then a neighbouring lift, then jumps', () => {
    let s = initial();
    expect(moves(s)).toHaveLength(4);
    s = play(s, { f: 0, t: 0 });
    const second = moves(s);
    expect(second.map((m) => m.f).sort()).toEqual([1, 8]);
    s = play(s, second[0]);
    const jumps = moves(s);
    expect(jumps.length).toBeGreaterThan(0);
    for (const m of jumps) expect(taken(m).length).toBeGreaterThan(0);
  });
  it('multiple jumps take every stone on the way', () => {
    expect(taken({ f: 0, t: 4 })).toEqual([1, 3]);
    expect(taken({ f: 56, t: 40 })).toEqual([48]);
  });
  it('self-play ends with a winner', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 64 && !outcome(s); ply++) s = play(s, chooseMove(konane, s, level));
      expect(outcome(s)?.winner).not.toBe(-1);
    }
  }, 60000);
});
