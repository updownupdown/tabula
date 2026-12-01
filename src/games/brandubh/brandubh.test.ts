import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { brandubh } from './def';
import { A, captures, D, initial, K, moves, N, outcome, play, TaflState, THRONE } from './rules';

const at = (r: number, c: number) => r * N + c;

describe('brandubh', () => {
  it('starts with 8 attackers, 4 defenders and the king on the throne', () => {
    const s = initial();
    expect(s.b.filter((x) => x === A)).toHaveLength(8);
    expect(s.b.filter((x) => x === D)).toHaveLength(4);
    expect(s.b[THRONE]).toBe(K);
  });
  it('ordinary pieces never stop on a corner or the throne', () => {
    for (const m of moves(initial())) expect([0, 6, 42, 48, THRONE]).not.toContain(m.t);
  });
  it('a piece between two enemies is taken', () => {
    const b = new Array(N * N).fill(0);
    b[at(1, 1)] = A; b[at(1, 2)] = D; b[at(1, 4)] = A; b[THRONE] = K;
    expect(captures(b, { f: at(1, 4), t: at(1, 3) })).toEqual([at(1, 2)]);
  });
  it('a corner is hostile', () => {
    const b = new Array(N * N).fill(0);
    b[at(0, 1)] = D; b[at(0, 4)] = A; b[THRONE] = K;
    expect(captures(b, { f: at(0, 4), t: at(0, 2) })).toEqual([at(0, 1)]);
  });
  it('the king escapes to a corner', () => {
    const b = new Array(N * N).fill(0);
    b[at(0, 2)] = K; b[at(5, 5)] = A;
    let s: TaflState = { b, turn: 1, n: 10, kingTaken: false };
    s = play(s, { f: at(0, 2), t: 0 });
    expect(outcome(s)?.winner).toBe(1);
  });
  it('the king away from the throne falls to two attackers', () => {
    const b = new Array(N * N).fill(0);
    b[at(1, 5)] = K; b[at(1, 4)] = A; b[at(4, 6)] = A;
    let s: TaflState = { b, turn: 0, n: 10, kingTaken: false };
    s = play(s, { f: at(4, 6), t: at(1, 6) });
    expect(outcome(s)?.winner).toBe(0);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 220 && !outcome(s); ply++) s = play(s, chooseMove(brandubh, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 90000);
});
