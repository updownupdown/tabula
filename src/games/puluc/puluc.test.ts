import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { puluc } from './def';
import { initial, moves, outcome, play, PulucState } from './rules';

const empty = (): PulucState => ({ ...initial(), st: Array.from({ length: 10 }, () => []) });

describe('puluc', () => {
  it('entering lands on the space of the throw', () => {
    const s = play(play(initial(), { roll: 3 }), { from: 0 });
    expect(s.st[3]).toEqual([0]);
    expect(s.home[0]).toBe(4);
  });
  it('landing on an enemy takes it prisoner and the stack moves together', () => {
    let s: PulucState = { ...empty(), home: [4, 4] };
    s.st[2] = [0]; s.st[4] = [1];
    s = play(play(s, { roll: 2 }), { from: 2 });
    expect(s.st[4]).toEqual([1, 0]);
    expect(s.side).toBe(1);
  });
  it('a stack reaching the far end sends warriors home and kills prisoners', () => {
    let s: PulucState = { ...empty(), home: [3, 3] };
    s.st[8] = [1, 0];
    s = play(play(s, { roll: 3 }), { from: 8 });
    expect(s.home[0]).toBe(4);
    expect(s.dead[1]).toBe(1);
  });
  it('a 4 or 5 earns another throw', () => {
    const s = play(play(initial(), { roll: 4 }), { from: 0 });
    expect(s.side).toBe(0);
  });
  it('no warriors at home and no stack loses', () => {
    const s: PulucState = { ...empty(), home: [0, 2] };
    s.st[5] = [0, 1];
    expect(outcome(s)?.winner).toBe(1);
  });
  it('the computer finishes a game', () => {
    let s = initial();
    for (let ply = 0; ply < 3000 && !outcome(s); ply++) {
      const m = chooseMove(puluc, s, 0);
      expect(moves(s)).toContainEqual(m);
      s = play(s, m);
    }
    expect(outcome(s)).not.toBeNull();
  }, 60000);
});
