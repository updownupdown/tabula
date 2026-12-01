/** Brandubh: Irish tafl on 7×7, king escapes to a corner. Rules in ../tafl/core. */
import { makeTafl } from '../tafl/core';

export { A, D, K, sideOf } from '../tafl/core';
export type { TaflMove, TaflState } from '../tafl/core';

export const BRANDUBH = makeTafl({
  N: 7,
  attackers: [[0, 3], [1, 3], [5, 3], [6, 3], [3, 0], [3, 1], [3, 5], [3, 6]],
  defenders: [[2, 3], [4, 3], [3, 2], [3, 4]],
  escape: 'corner',
  plyLimit: 200,
});
export const { N, THRONE, CORNERS, initial, moves, play, outcome, evaluate, order, captures, kingRoutes } = BRANDUBH;
