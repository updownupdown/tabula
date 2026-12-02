import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { turkish } from './def';
import { initial, moves, N, outcome, play, TurkState } from './rules';

const sq = (r: number, c: number) => r * N + c;
const st = (pieces: [number, number, number][], turn: 0 | 1 = 0): TurkState => {
  const b = new Array(N * N).fill(0);
  for (const [r, c, x] of pieces) b[sq(r, c)] = x;
  return { b, turn, quiet: 0 };
};

describe('turkish draughts', () => {
  it('opens with eight forward moves for White', () => {
    expect(moves(initial())).toHaveLength(8);
  });
  it('men move forward and sideways, not back', () => {
    const ms = moves(st([[4, 4, 1], [0, 0, 3]]));
    expect(ms.map((m) => m.path[1]).sort((a, b) => a - b)).toEqual([sq(3, 4), sq(4, 3), sq(4, 5)].sort((a, b) => a - b));
  });
  it('captures chain and take the most', () => {
    const s = st([[6, 0, 1], [5, 0, 3], [4, 1, 3], [7, 7, 1], [6, 6, 3]]);
    const ms = moves(s);
    expect(ms).toHaveLength(1);
    expect(ms[0].caps).toEqual([sq(5, 0), sq(4, 1)]);
  });
  it('kings fly and take from a distance', () => {
    const ms = moves(st([[7, 0, 2], [3, 0, 3], [7, 7, 3]]));
    expect(ms.every((m) => m.caps.length === 1)).toBe(true);
    expect(ms.length).toBe(3);
  });
  it('lone king beats lone man', () => {
    expect(outcome(st([[7, 0, 2], [3, 3, 3]], 1))?.winner).toBe(0);
  });
  it('the computer finishes a game', () => {
    let s = initial();
    for (let ply = 0; ply < 3000 && !outcome(s); ply++) {
      const m = chooseMove(turkish, s, 0);
      expect(moves(s)).toContainEqual(m);
      s = play(s, m);
    }
    expect(outcome(s)).not.toBeNull();
  }, 60000);
});
