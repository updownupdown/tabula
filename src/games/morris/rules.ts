/** Nine Men's Morris. Rules in ./core. */
import { makeMorris } from './core';

export type { MorrisMove, MorrisState } from './core';
export const NINE = makeMorris({ stones: 9, diagonals: false, fly: true });
export const { POINTS, MILLS, ADJ, initial, count, moves, play, outcome, evaluate, order } = NINE;
