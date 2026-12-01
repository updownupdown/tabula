/** Hnefatafl: the great Norse tafl on 11×11; the king escapes to a corner. Rules in ../tafl/core. */
import { makeTafl } from '../tafl/core';

export { A, D, K, sideOf } from '../tafl/core';
export type { TaflMove, TaflState } from '../tafl/core';

const side = (fix: number, from: number, to: number, vertical: boolean): [number, number][] =>
  Array.from({ length: to - from + 1 }, (_, k) => (vertical ? [from + k, fix] : [fix, from + k]) as [number, number]);

export const HNEFATAFL = makeTafl({
  N: 11,
  attackers: [
    ...side(0, 3, 7, false), [1, 5], ...side(10, 3, 7, false), [9, 5],
    ...side(0, 3, 7, true), [5, 1], ...side(10, 3, 7, true), [5, 9],
  ],
  defenders: [[3, 5], [4, 5], [6, 5], [7, 5], [5, 3], [5, 4], [5, 6], [5, 7], [4, 4], [4, 6], [6, 4], [6, 6]],
  escape: 'corner',
  plyLimit: 300,
});
export const { N, THRONE, initial, moves, play, outcome, evaluate, order, captures, kingRoutes } = HNEFATAFL;
