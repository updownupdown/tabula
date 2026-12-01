import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { seega } from './def';
import { CENTRE, initial, moves, N, onBoard, outcome, play, SState } from './rules';

const empty = (): number[] => new Array(N).fill(0);
const at = (r: number, c: number) => r * 5 + c;
const state = (b: number[], turn: 0 | 1 = 0): SState => ({ b, hand: [0, 0], turn, placed: 0, chain: -1, quiet: 0, ply: 30 });

describe('seega', () => {
  it('places two at a time, never on the centre, and the second player moves first', () => {
    let s = initial();
    const turns: number[] = [];
    for (let k = 0; k < 24; k++) {
      const ms = moves(s);
      expect(ms.every((m) => m.f === -1 && m.t !== CENTRE)).toBe(true);
      turns.push(s.turn);
      s = play(s, ms[0]);
    }
    expect(turns.slice(0, 6)).toEqual([0, 0, 1, 1, 0, 0]);
    expect(s.hand).toEqual([0, 0]);
    expect(s.b[CENTRE]).toBe(0);
    expect(moves(s).every((m) => m.f >= 0 && m.t === CENTRE)).toBe(true);
  });
  it('captures by trapping, in several directions, but not on the centre or by walking in', () => {
    const b = empty();
    b[at(0, 1)] = 1; b[at(1, 1)] = 2; b[at(2, 0)] = 1; b[at(2, 2)] = 2; b[at(2, 3)] = 1; b[at(4, 4)] = 2;
    // Light steps to (2,1): traps (1,1) against (0,1). (2,2) is the centre, so it survives.
    const s1 = play(state(b), { f: at(2, 0), t: at(2, 1) });
    expect(s1.b[at(1, 1)]).toBe(0);
    expect(s1.b[CENTRE]).toBe(2);
    // Walking in between two enemies is safe.
    const b2 = empty();
    b2[at(0, 0)] = 2; b2[at(0, 2)] = 2; b2[at(1, 1)] = 1; b2[at(4, 4)] = 1;
    const s2 = play(state(b2), { f: at(1, 1), t: at(0, 1) });
    expect(s2.b[at(0, 1)]).toBe(1);
    expect(onBoard(s2, 1)).toBe(2);
  });
  it('losing every piece loses', () => {
    const b = empty();
    b[at(0, 0)] = 1; b[at(3, 3)] = 1;
    expect(outcome(state(b, 1))!.winner).toBe(0);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 500 && !outcome(s); ply++) s = play(s, chooseMove(seega, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
