import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { dots } from './def';
import { BOX_EDGES, h, initial, outcome, play, v } from './rules';

describe('dots and boxes', () => {
  it('the fourth side claims the box and moves again', () => {
    let s = initial();
    s = play(s, h(0, 0)); s = play(s, h(1, 0)); s = play(s, v(0, 0));
    expect(s.turn).toBe(1);
    s = play(s, v(0, 1));
    expect(s.box[0]).toBe(2);
    expect(s.score[1]).toBe(1);
    expect(s.turn).toBe(1);
  });
  it('takes a free box', () => {
    let s = initial();
    for (const x of BOX_EDGES[12].slice(0, 3)) s = play(s, x);
    expect(BOX_EDGES[12]).toContain(chooseMove(dots, s, 1));
  });
  it('self-play claims all 25 boxes', () => {
    for (const level of [0, 1, 2]) {
      let s = initial();
      while (!outcome(s)) s = play(s, chooseMove(dots, s, level));
      expect(s.score[0] + s.score[1]).toBe(25);
    }
  }, 120000);
});
