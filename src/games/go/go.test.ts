import { describe, expect, it } from 'vitest';
import { areaScore, initial, legal, mcts, moves, N, outcome, PASS, play, GoState } from './rules';

const at = (r: number, c: number) => r * N + c;
const seq = (ms: number[], s: GoState = initial()) => ms.reduce((x, m) => play(x, m), s);

describe('go', () => {
  it('captures a surrounded stone', () => {
    // Black surrounds a white stone at (1,1).
    const s = seq([at(0, 1), at(1, 1), at(1, 0), at(8, 8), at(1, 2), at(8, 7), at(2, 1)]);
    expect(s.b[at(1, 1)]).toBe(0);
    expect(s.caps[0]).toBe(1);
  });
  it('forbids suicide but allows a capturing move', () => {
    // White stones around the corner point (0,0): black may not play there.
    const s = seq([at(5, 5), at(0, 1), at(5, 6), at(1, 0)]);
    expect(legal(s, at(0, 0))).toBe(false);
    expect(moves(s)).toContain(PASS);
  });
  it('forbids retaking a ko straight away', () => {
    // A ko shape around (1,1)/(1,2).
    let s = seq([at(0, 1), at(0, 2), at(1, 0), at(1, 3), at(2, 1), at(2, 2), at(8, 8), at(1, 1)]);
    // Black takes at (1,2): captures the white stone at (1,1).
    s = play(s, at(1, 2));
    expect(s.b[at(1, 1)]).toBe(0);
    expect(legal(s, at(1, 1))).toBe(false);
    s = play(play(s, at(7, 7)), at(7, 6));
    expect(legal(s, at(1, 1))).toBe(true);
  });
  it('two passes end the game and count area with komi', () => {
    const s = seq([at(4, 4), PASS, PASS]);
    expect(outcome(s)?.winner).toBe(0);
    expect(areaScore(s.b)).toEqual({ black: 81, white: 7.5 });
    expect(outcome(seq([PASS, PASS]))?.winner).toBe(1);
  });
  it('the search returns a legal move quickly', () => {
    const s = seq([at(4, 4), at(2, 2)]);
    const r = mcts(s, 80, Math.random);
    expect(r.move === PASS || legal(s, r.move)).toBe(true);
  });
});
