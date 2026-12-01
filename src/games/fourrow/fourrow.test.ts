import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { fourRow } from './def';
import { initial, moves, outcome, play } from './rules';

describe('four in a row', () => {
  it('drops to the bottom and finds a line of four', () => {
    let s = initial();
    for (const c of [0, 1, 0, 1, 0, 1, 0]) s = play(s, c);
    expect(s.b[5 * 7 + 0]).toBe(0);
    expect(outcome(s)?.winner).toBe(0);
  });
  it('takes a win in one and blocks a loss in one', () => {
    let s = initial();
    for (const c of [3, 0, 3, 0, 3]) s = play(s, c);
    // Side 1 to move: must block column 3.
    expect(chooseMove(fourRow, s, 1)).toBe(3);
    s = play(s, 6);
    expect(chooseMove(fourRow, s, 1)).toBe(3);
  });
  it('the computer finishes whole games', () => {
    for (let level = 0; level < 2; level++) {
      let s = initial();
      while (!outcome(s)) { const m = chooseMove(fourRow, s, level); expect(moves(s)).toContain(m); s = play(s, m); }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
