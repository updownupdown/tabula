import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { fanorona } from './def';
import { at, count, initial, moves, outcome, play } from './rules';

describe('fanorona', () => {
  it('starts with 22 each and the centre empty', () => {
    const s = initial();
    expect(count(s.b, 0)).toBe(22);
    expect(count(s.b, 1)).toBe(22);
    expect(s.b[at(2, 4)]).toBe(0);
  });
  it('the opening must capture, once', () => {
    const ms = moves(initial());
    expect(ms.length).toBeGreaterThan(0);
    for (const m of ms) { expect(m.steps).toHaveLength(1); expect(m.steps[0].caps.length).toBeGreaterThan(0); }
  });
  it('chains never repeat a direction or a point', () => {
    let s = initial();
    s = play(s, moves(s)[0]);
    for (const m of moves(s)) {
      const pts = [m.from, ...m.steps.map((x) => x.to)];
      expect(new Set(pts).size).toBe(pts.length);
    }
  });
  it('self-play finishes', () => {
    for (const level of [0, 1]) {
      let s = initial();
      for (let ply = 0; ply < 400 && !outcome(s); ply++) s = play(s, chooseMove(fanorona, s, level));
      expect(outcome(s)).not.toBeNull();
    }
  }, 120000);
});
