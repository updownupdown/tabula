import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { alquerque } from './def';
import { initial, moves, N, outcome, play } from './rules';

describe('alquerque', () => {
  it('starts with twelve each and the centre empty', () => {
    const s = initial();
    expect(s.b.filter((x) => x === 1)).toHaveLength(12);
    expect(s.b.filter((x) => x === 2)).toHaveLength(12);
    expect(s.b[2 * N + 2]).toBe(0);
    // Only pieces next to the centre can move, into the centre.
    for (const m of moves(s)) expect(m.path[1]).toBe(2 * N + 2);
  });
  it('captures are compulsory', () => {
    let s = initial();
    s = play(s, moves(s)[0]);
    const ms = moves(s);
    expect(ms.every((m) => m.caps.length > 0)).toBe(true);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 300 && !outcome(s); ply++) s = play(s, chooseMove(alquerque, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 90000);
});
