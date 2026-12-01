import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { morris } from './def';
import { initial, moves, outcome, play, type MorrisState } from './rules';

const st = (pairs: [number, number][], hand: [number, number], turn: 0 | 1 = 0): MorrisState => {
  const b = new Array(24).fill(-1);
  for (const [p, s] of pairs) b[p] = s;
  return { b, hand, turn, quiet: 0 };
};

describe('morris rules', () => {
  it('starts with 24 places to put a stone', () => {
    expect(moves(initial())).toHaveLength(24);
  });
  it('a mill offers a take, but not from a mill unless every stone is in one', () => {
    const s = st([[0, 0], [1, 0], [9, 1], [21, 1], [3, 1], [4, 1], [5, 1]], [5, 5]);
    const ms = moves(s).filter((m) => m.to === 2);
    expect(ms.map((m) => m.take).sort((a, b) => a - b)).toEqual([9, 21]);
  });
  it('takes from a mill when nothing else is loose', () => {
    const s = st([[0, 0], [1, 0], [3, 1], [4, 1], [5, 1]], [5, 5]);
    expect(moves(s).filter((m) => m.to === 2).map((m) => m.take).sort()).toEqual([3, 4, 5]);
  });
  it('flies with three stones', () => {
    const s = st([[0, 0], [1, 0], [14, 0], [9, 1], [10, 1], [11, 1], [21, 1], [22, 1]], [0, 0]);
    expect(moves(s).filter((m) => m.from === 0).length).toBe(24 - 8);
  });
  it('two stones left loses', () => {
    const s = st([[0, 0], [1, 0], [9, 1], [10, 1], [11, 1]], [0, 0]);
    expect(outcome(s)?.winner).toBe(1);
  });
  it('the computer finishes whole games', () => {
    for (let level = 0; level < 2; level++) {
      let s = initial();
      for (let ply = 0; ply < 2000 && !outcome(s); ply++) {
        const m = chooseMove(morris, s, level);
        expect(moves(s)).toContainEqual(m);
        s = play(s, m);
      }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
