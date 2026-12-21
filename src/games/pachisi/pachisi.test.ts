import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { pachisi } from './def';
import { CASTLES, HOME, initial, moves, outcome, PachisiState, play, ROUTE } from './rules';

describe('pachisi', () => {
  it('only a grace throw brings a piece in', () => {
    expect(moves(play(initial(), { roll: 3 }))).toEqual([{ pass: true }]);
    const ms = moves(play(initial(), { roll: 6 }));
    expect(ms).toEqual([{ piece: 0, enter: true }]);
    const s = play(play(initial(), { roll: 6 }), ms[0]);
    expect(s.p[0][0]).toBe(0);
    expect(s.side).toBe(0); // grace: throw again
  });
  it('captures on the loop send pieces back and give another throw', () => {
    // Find a non-castle loop square both routes share.
    const k0 = 21, sq = ROUTE[0][k0];
    expect(CASTLES.has(sq)).toBe(false);
    const k1 = ROUTE[1].indexOf(sq);
    const s: PachisiState = { p: [[k0 - 3, -1, -1, -1], [k1, -1, -1, -1]], side: 0, roll: 3, n: 0 };
    const n = play(s, { piece: 0 });
    expect(n.p[1][0]).toBe(-1);
    expect(n.side).toBe(0);
  });
  it('home needs the exact count', () => {
    const s: PachisiState = { p: [[HOME - 2, HOME, HOME, HOME], [-1, -1, -1, -1]], side: 0, roll: 3, n: 0 };
    expect(moves(s)).toEqual([{ pass: true }]);
    const t = play({ ...s, roll: 2 }, { piece: 0 });
    expect(outcome(t)?.winner).toBe(0);
  });
  it('the computer finishes a game', () => {
    let s = initial();
    for (let ply = 0; ply < 4000 && !outcome(s); ply++) {
      const m = chooseMove(pachisi, s, 0);
      expect(moves(s)).toContainEqual(m);
      s = play(s, m);
    }
    expect(outcome(s)).not.toBeNull();
  }, 60000);
  it('a piece one short of home goes home with any throw', () => {
    const s = { p: [[81, 82, 82, 82], [-1, -1, -1, -1]] as [number[], number[]], side: 0 as const, roll: 4, n: 10 };
    const ms = moves(s);
    expect(ms).toEqual([{ piece: 0 }]);
    expect(outcome(play(s, ms[0]))?.winner).toBe(0);
  });
});
