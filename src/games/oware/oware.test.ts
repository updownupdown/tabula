import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { oware } from './def';
import { initial, moves, outcome, play, sow, type OwareState } from './rules';

const st = (pits: number[], turn: 0 | 1 = 0, store: [number, number] = [0, 0]): OwareState => ({ pits, store, turn, quiet: 0 });

describe('oware rules', () => {
  it('sows anticlockwise and skips the starting pit', () => {
    const s = st([12, 0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1]);
    const r = sow(s, 0);
    expect(r.pits[0]).toBe(0);
    expect(r.pits[1]).toBe(2); // went round once, skipped pit 0, then landed in 1 again
  });
  it('captures 2s and 3s backwards on the other side', () => {
    const s = st([0, 0, 0, 0, 0, 2, 1, 2, 0, 0, 0, 5]);
    // Pit 5 sows into 6 and 7: 6 becomes 2, 7 becomes 3.
    const n = play(s, 5);
    expect(n.store[0]).toBe(5);
    expect(n.pits[6]).toBe(0);
    expect(n.pits[7]).toBe(0);
  });
  it('a grand slam captures nothing', () => {
    const s = st([0, 0, 0, 0, 0, 2, 1, 2, 0, 0, 0, 0]);
    const n = play(s, 5);
    expect(n.store[0]).toBe(0);
  });
  it('must feed an empty opponent', () => {
    const s = st([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0]);
    expect(moves(s)).toEqual([5]);
  });
  it('the computer finishes whole games at every level', () => {
    for (let level = 0; level < 2; level++) {
      let s = initial();
      for (let ply = 0; ply < 4000 && !outcome(s); ply++) {
        const m = chooseMove(oware, s, level);
        expect(moves(s)).toContain(m);
        s = play(s, m);
      }
      expect(outcome(s)).not.toBeNull();
    }
  }, 60000);
});
