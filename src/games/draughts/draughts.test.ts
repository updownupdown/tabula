import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { draughts } from './def';
import { initial, moves, outcome, play, type DraughtsState } from './rules';

const sq = (r: number, c: number) => r * 8 + c;
const st = (pieces: [number, number, number][], turn: 0 | 1 = 0): DraughtsState => {
  const b = new Array(64).fill(0);
  for (const [r, c, x] of pieces) b[sq(r, c)] = x;
  return { b, turn, quiet: 0 };
};

describe('draughts rules', () => {
  it('opens with seven moves for Red', () => {
    expect(moves(initial())).toHaveLength(7);
  });
  it('captures are compulsory', () => {
    const s = st([[5, 2, 1], [4, 3, 3], [5, 6, 1]]);
    const ms = moves(s);
    expect(ms).toHaveLength(1);
    expect(ms[0]).toEqual({ path: [sq(5, 2), sq(3, 4)], caps: [sq(4, 3)] });
  });
  it('multi-jumps are one move', () => {
    const s = st([[7, 0, 1], [6, 1, 3], [4, 3, 3], [0, 7, 3]]);
    const ms = moves(s);
    expect(ms).toHaveLength(1);
    expect(ms[0].caps).toHaveLength(2);
    expect(ms[0].path).toEqual([sq(7, 0), sq(5, 2), sq(3, 4)]);
  });
  it('crowning ends the move and makes a king', () => {
    const s = st([[2, 1, 1], [1, 2, 3], [1, 4, 3], [7, 0, 3]]);
    const m = moves(s)[0];
    expect(m.path).toEqual([sq(2, 1), sq(0, 3)]);
    const n = play(s, m);
    expect(n.b[sq(0, 3)]).toBe(2);
  });
  it('no pieces or no moves loses', () => {
    expect(outcome(st([[7, 0, 1]], 1))?.winner).toBe(0);
    // White man at the bottom row cannot move.
    expect(outcome(st([[3, 0, 1], [7, 2, 3]], 1))?.winner).toBe(0);
  });
  it('the computer finishes whole games', () => {
    for (let level = 0; level < 2; level++) {
      let s = initial();
      for (let ply = 0; ply < 4000 && !outcome(s); ply++) {
        const m = chooseMove(draughts, s, level);
        expect(moves(s)).toContainEqual(m);
        s = play(s, m);
      }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
