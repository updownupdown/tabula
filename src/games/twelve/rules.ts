/** Twelve Men's Morris: twelve stones each, diagonal lines, no flying. Rules in ../morris/core. */
import { makeMorris } from '../morris/core';

export type { MorrisMove, MorrisState } from '../morris/core';
export const TWELVE = makeMorris({ stones: 12, diagonals: true, fly: false });
export const { POINTS, MILLS, initial, count, moves, play, outcome, evaluate, order } = TWELVE;
