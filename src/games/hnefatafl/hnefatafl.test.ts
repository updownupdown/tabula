import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { hnefatafl } from './def';
import { A, D, initial, K, N, outcome, play, TaflState } from './rules';

const at = (r: number, c: number) => r * N + c;

describe('hnefatafl', () => {
  it('starts with 24 attackers, 12 defenders and the king', () => {
    const s = initial();
    expect(s.b.filter((x) => x === A)).toHaveLength(24);
    expect(s.b.filter((x) => x === D)).toHaveLength(12);
    expect(s.b[at(5, 5)]).toBe(K);
  });
  it('the king wins on a corner', () => {
    const b = new Array(N * N).fill(0);
    b[at(2, 2)] = K; b[at(7, 7)] = A;
    let s: TaflState = { b, turn: 1, n: 10, kingTaken: false };
    s = play(s, { f: at(2, 2), t: at(2, 10) });
    expect(outcome(s)).toBeNull();
    s = { ...s, turn: 1 };
    s = play(s, { f: at(2, 10), t: at(0, 10) });
    expect(outcome(s)?.winner).toBe(1);
  });
  it('self-play finishes (easiest level; stronger levels are covered by the balance runs)', () => {
    for (const level of [0]) {
      let s = initial();
      for (let ply = 0; ply < 320 && !outcome(s); ply++) s = play(s, chooseMove(hnefatafl, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
