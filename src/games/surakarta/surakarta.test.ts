import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { surakarta } from './def';
import { at, CIRCUITS, initial, moves, N, outcome, play, SKState } from './rules';

describe('surakarta', () => {
  it('circuits run 24 points with four loops', () => {
    for (const c of CIRCUITS) { expect(c.pts).toHaveLength(24); expect(c.loop.filter(Boolean)).toHaveLength(4); }
  });
  it('no captures at the start', () => {
    expect(moves(initial()).some((m) => m.cap)).toBe(false);
  });
  it('captures need a loop', () => {
    const b = new Array(N * N).fill(0);
    b[at(1, 0)] = 1; b[at(1, 3)] = 2; // same row, no loop between: no capture
    b[at(3, 4)] = 2; // reached from (1,0) by running right along row 1, round the top-right loop, down column 4
    const s: SKState = { b, turn: 0, quiet: 0, ply: 0 };
    const caps = moves(s).filter((m) => m.cap).map((m) => m.t);
    expect(caps).not.toContain(at(1, 3));
    b[at(1, 3)] = 0;
    const caps2 = moves({ ...s, b }).filter((m) => m.cap).map((m) => m.t);
    expect(caps2).toContain(at(3, 4));
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 300 && !outcome(s); ply++) s = play(s, chooseMove(surakarta, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
