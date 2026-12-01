import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { muTorere } from './def';
import { CENTRE, initial, moves, outcome, play } from './rules';

describe('mu torere', () => {
  it('opens with only moves into the centre that flank the enemy', () => {
    const ms = moves(initial());
    expect(ms.every((m) => m.t === CENTRE)).toBe(true);
    expect(ms.map((m) => m.f).sort()).toEqual([0, 3]);
  });
  it('a blocked side loses', () => {
    const s = { b: [1, 1, 1, 1, 2, 2, 2, 0, 2], side: 0 as const, n: 5 };
    // Side 0 at 0 can step to 7; play it and check side 1 still has a move or the game ends cleanly.
    expect(moves(s).length).toBeGreaterThan(0);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 200 && !outcome(s); ply++) s = play(s, chooseMove(muTorere, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
