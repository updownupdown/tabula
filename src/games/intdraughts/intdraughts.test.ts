import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { intDraughts } from './def';
import { initial, IntState, moves, N, outcome, play } from './rules';

const sq = (r: number, c: number) => r * N + c;
const st = (pieces: [number, number, number][], turn: 0 | 1 = 0): IntState => {
  const b = new Array(N * N).fill(0);
  for (const [r, c, x] of pieces) b[sq(r, c)] = x;
  return { b, turn, quiet: 0 };
};

describe('international draughts', () => {
  it('opens with nine moves for White', () => {
    expect(moves(initial())).toHaveLength(9);
  });
  it('men capture backwards', () => {
    const ms = moves(st([[4, 4, 1], [5, 5, 3]]));
    expect(ms).toEqual([{ path: [sq(4, 4), sq(6, 6)], caps: [sq(5, 5)] }]);
  });
  it('must take the most pieces', () => {
    // One piece can take one; another can take two.
    const s = st([[9, 0, 1], [8, 1, 3], [6, 3, 3], [9, 8, 1], [8, 7, 3]]);
    const ms = moves(s);
    expect(ms.every((m) => m.caps.length === 2)).toBe(true);
  });
  it('kings fly and take from a distance', () => {
    const s = st([[9, 0, 2], [5, 4, 3]]);
    const ms = moves(s);
    expect(ms.length).toBeGreaterThan(0);
    expect(ms.every((m) => m.caps[0] === sq(5, 4))).toBe(true);
    expect(ms.map((m) => m.path[1]).sort((a, b) => a - b)).toEqual([sq(0, 9), sq(1, 8), sq(2, 7), sq(3, 6), sq(4, 5)].sort((a, b) => a - b));
  });
  it('a man passing the far row mid-capture is not crowned', () => {
    // White man jumps onto row 0 and must continue back out.
    const s = st([[2, 1, 1], [1, 2, 3], [1, 4, 3], [9, 9, 3]]);
    const m = moves(s)[0];
    expect(m.caps).toHaveLength(2);
    const n = play(s, m);
    expect(n.b[m.path[m.path.length - 1]]).toBe(1);
  });
  it('no pieces loses', () => {
    expect(outcome(st([[9, 0, 1]], 1))?.winner).toBe(0);
  });
  it('the computer finishes a game', () => {
    let s = initial();
    for (let ply = 0; ply < 3000 && !outcome(s); ply++) {
      const m = chooseMove(intDraughts, s, 0);
      expect(moves(s)).toContainEqual(m);
      s = play(s, m);
    }
    expect(outcome(s)).not.toBeNull();
  }, 60000);
});
