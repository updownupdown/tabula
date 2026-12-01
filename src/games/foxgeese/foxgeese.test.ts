import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { foxGeese } from './def';
import { geeseMoves, initial, N, outcome, play, POINTS, foxMoves } from './rules';

const at = (r: number, c: number) => r * N + c;

describe('fox and geese', () => {
  it('has 33 points, 13 geese and a fox', () => {
    const s = initial();
    expect(POINTS).toHaveLength(33);
    expect(s.b.filter((x) => x === 1)).toHaveLength(13);
  });
  it('geese never step backwards', () => {
    for (const m of geeseMoves(initial().b)) expect(Math.floor(m.path[1] / N)).toBeGreaterThanOrEqual(Math.floor(m.path[0] / N));
  });
  it('the fox jumps and chains captures', () => {
    const b = new Array(N * N).fill(0);
    b[at(4, 3)] = 2; b[at(3, 3)] = 1; b[at(1, 3)] = 1; b[at(6, 2)] = 1;
    const ms = foxMoves(b);
    const best = ms.reduce((a, m) => (m.caps.length > a.caps.length ? m : a));
    expect(best.caps.sort()).toEqual([at(1, 3), at(3, 3)].sort());
    expect(best.path[best.path.length - 1]).toBe(at(0, 3));
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 260 && !outcome(s); ply++) s = play(s, chooseMove(foxGeese, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 90000);
});
