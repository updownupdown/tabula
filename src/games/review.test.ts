import { describe, expect, it } from 'vitest';
import { assess, swings } from './kit';
import { ENGINES } from './engines';

describe('game review', () => {
  it('finds the move that swung a game', () => {
    // Side 0 then side 1 alternately; side 0's third move throws the game away.
    const hist = [0, 1, 2, 3, 4, 5, 6, 7];
    const def = { turn: (s: number) => (s % 2) as 0 | 1, chance: () => null };
    const vals = [10, 12, 11, 13, 12, -40, -42, -1e6];
    const { out, pts } = swings(def, hist, vals);
    expect(pts.length).toBe(hist.length);
    const worst = out.filter((x) => x.mover === 0).sort((a, b) => b.loss - a.loss)[0];
    expect(worst.i).toBe(4);
  });
  it('scores a finished game as a win for the winner', () => {
    const E = ENGINES['four-in-a-row'];
    let s = E.initial();
    // Side 0 stacks column 0 while side 1 plays column 1: four in a column.
    for (const m of [0, 1, 0, 1, 0, 1, 0]) s = E.play(s, E.moves(s).find((x: unknown) => JSON.stringify(x) === JSON.stringify(m)) ?? m);
    expect(E.outcome(s)?.winner).toBe(0);
    expect(assess(E, s)).toBeGreaterThan(1000);
  });
});
