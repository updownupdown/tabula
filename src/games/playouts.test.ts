import { describe, expect, it } from 'vitest';
import { makeRng } from '../engine/rng';
import { ENGINES } from './engines';
import * as bg from './backgammon/rules';
import * as ur from './ur/rules';
import * as senet from './senet/rules';

// Random games played to the end: every position has a move until the game is over,
// moves never throw, and games finish in a sensible number of turns.
describe('random playouts', () => {
  for (const [id, g] of Object.entries(ENGINES)) {
    it(id, () => {
      const rnd = makeRng(7);
      for (let game = 0; game < 6; game++) {
        let s = g.initial();
        let plies = 0;
        for (; plies < 3000 && !g.outcome(s); plies++) {
          const ms = g.moves(s);
          expect(ms.length, `${id} game ${game} ply ${plies}: no moves but not over`).toBeGreaterThan(0);
          s = g.play(s, ms[Math.floor(rnd() * ms.length)]);
          expect(g.turn(s) === 0 || g.turn(s) === 1).toBe(true);
          g.evaluate(s);
        }
        expect(plies, `${id} game ${game} never ended`).toBeLessThan(3000);
      }
    }, 60000);
  }
});

describe('dice games give the computer their dice', () => {
  it('passes chance through to the engines', () => {
    for (const [id, r] of [['backgammon', bg], ['ur', ur], ['senet', senet]] as const) {
      expect(ENGINES[id].chance, id).toBe((r as { chance: unknown }).chance);
    }
  });
});
