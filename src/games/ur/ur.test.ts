import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { ur } from './def';
import { chance, initial, moves, OFF, outcome, play, UrState } from './rules';

const at = (a: number[], b: number[], roll: number | null, side: 0 | 1 = 0): UrState => ({ p: [a, b], side, roll, n: 0 });

describe('royal game of ur', () => {
  it('starts with a roll whose chances add to one', () => {
    const ch = chance(initial())!;
    expect(ch.reduce((a, x) => a + x.p, 0)).toBeCloseTo(1);
  });
  it('a roll of 0 is a pass', () => {
    expect(moves(at([0, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], 0))).toEqual([{ pass: true }]);
  });
  it('captures in the middle row, but not on the middle rosette', () => {
    const s = at([6, 0, 0, 0, 0, 0, 0], [7, 8, 0, 0, 0, 0, 0], 1);
    const n = play(s, { from: 6, to: 7 });
    expect(n.p[1]).toContain(0);
    expect(n.p[1]).not.toContain(7);
    expect(moves(at([6, 0, 0, 0, 0, 0, 0], [8, 0, 0, 0, 0, 0, 0], 2)).some((m) => 'to' in m && m.to === 8)).toBe(false);
  });
  it('a rosette gives another turn; bearing off needs the exact roll', () => {
    expect(play(at([2, 0, 0, 0, 0, 0, 0], [0, 0, 0, 0, 0, 0, 0], 2), { from: 2, to: 4 }).side).toBe(0);
    expect(moves(at([13, OFF, OFF, OFF, OFF, OFF, OFF], [0, 0, 0, 0, 0, 0, 0], 3))).toEqual([{ pass: true }]);
    expect(outcome(play(at([13, OFF, OFF, OFF, OFF, OFF, OFF], [0, 0, 0, 0, 0, 0, 0], 2), { from: 13, to: OFF }))!.winner).toBe(0);
  });
  it('self-play finishes, and Club beats Novice more often than not', () => {
    let club = 0;
    for (let g = 0; g < 6; g++) {
      let s = initial();
      const clubSide = g % 2;
      for (let ply = 0; ply < 2000 && !outcome(s); ply++) s = play(s, chooseMove(ur, s, s.side === clubSide ? 1 : 0));
      const o = outcome(s);
      expect(o).not.toBeNull();
      if (o!.winner === clubSide) club++;
    }
    expect(club).toBeGreaterThanOrEqual(3);
  }, 120000);
});
