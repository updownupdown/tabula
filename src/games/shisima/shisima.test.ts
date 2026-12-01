import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { shisima } from './def';
import { ADJ, CENTRE, initial, moves, outcome, play } from './rules';

describe('shisima', () => {
  it('starts three a side with the centre empty', () => {
    const s = initial();
    expect(s.b.filter((x) => x === 1).length).toBe(3);
    expect(s.b.filter((x) => x === 2).length).toBe(3);
    expect(s.b[CENTRE]).toBe(0);
    expect(outcome(s)).toBeNull();
  });
  it('moves one step along a line, no jumping', () => {
    expect(ADJ[0].sort()).toEqual([1, 7, 8]);
    for (const m of moves(initial())) expect(ADJ[m.f]).toContain(m.t);
  });
  it('three through the centre wins; three round the rim does not', () => {
    expect(outcome({ b: [1, 2, 0, 2, 1, 0, 0, 2, 1], side: 1, n: 5 })!.winner).toBe(0);
    expect(outcome({ b: [1, 1, 1, 0, 2, 2, 2, 0, 0], side: 0, n: 5 })).toBeNull();
  });
  it('self-play finishes', () => {
    for (const level of [0, 2]) {
      let s = initial();
      for (let ply = 0; ply < 100 && !outcome(s); ply++) s = play(s, chooseMove(shisima, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
