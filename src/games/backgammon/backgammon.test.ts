import { describe, expect, it } from 'vitest';
import { chooseMove } from '../kit';
import { backgammon } from './def';
import { BGState, initial, moves, outcome, pips, play, sequences } from './rules';

const withDice = (s: BGState, dice: number[]): BGState => ({ ...s, dice });

describe('backgammon', () => {
  it('starts with fifteen checkers a side and 167 pips each', () => {
    const s = initial();
    expect(s.b.filter((x) => x > 0).reduce((a, x) => a + x, 0)).toBe(15);
    expect(pips(s, 0)).toBe(167);
    expect(pips(s, 1)).toBe(167);
  });
  it('an opening 3-1 can make the five point', () => {
    const s = withDice(initial(), [3, 1]);
    const ms = moves(s);
    expect(ms.some((m) => 'steps' in m && play(s, m).b[4] === 2)).toBe(true);
  });
  it('doubles move four times', () => {
    const s = withDice(initial(), [2, 2, 2, 2]);
    for (const q of sequences(s)) expect(q).toHaveLength(4);
  });
  it('a checker on the bar must come in first', () => {
    const s = withDice({ ...initial(), bar: [1, 0], b: initial().b.map((x, i) => (i === 23 ? 1 : x)) }, [6, 5]);
    for (const q of sequences(s)) expect(q[0].f).toBe(-1);
  });
  it('self-play reaches the end', () => {
    let s = initial();
    for (let ply = 0; ply < 1500 && !outcome(s); ply++) s = play(s, chooseMove(backgammon, s, 0));
    expect(outcome(s)).not.toBeNull();
  }, 200000);
});
