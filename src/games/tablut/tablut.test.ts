import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { tablut } from './def';
import { A, D, initial, K, N, outcome, play, TaflState } from './rules';

const at = (r: number, c: number) => r * N + c;

describe('tablut', () => {
  it('starts with 16 attackers, 8 defenders and the king', () => {
    const s = initial();
    expect(s.b.filter((x) => x === A)).toHaveLength(16);
    expect(s.b.filter((x) => x === D)).toHaveLength(8);
    expect(s.b[at(4, 4)]).toBe(K);
  });
  it('the king wins on any edge square', () => {
    const b = new Array(N * N).fill(0);
    b[at(2, 2)] = K; b[at(7, 7)] = A;
    let s: TaflState = { b, turn: 1, n: 10, kingTaken: false };
    s = play(s, { f: at(2, 2), t: at(2, 8) });
    expect(outcome(s)?.winner).toBe(1);
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 260 && !outcome(s); ply++) s = play(s, chooseMove(tablut, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
