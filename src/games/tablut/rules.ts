/** Tablut: Sámi tafl on 9×9, as Linnaeus recorded it in 1732; the king escapes to any edge square. Rules in ../tafl/core. */
import { makeTafl } from '../tafl/core';

export { A, D, K, sideOf } from '../tafl/core';
export type { TaflMove, TaflState } from '../tafl/core';

export const TABLUT = makeTafl({
  N: 9,
  attackers: [[0, 3], [0, 4], [0, 5], [1, 4], [8, 3], [8, 4], [8, 5], [7, 4], [3, 0], [4, 0], [5, 0], [4, 1], [3, 8], [4, 8], [5, 8], [4, 7]],
  defenders: [[2, 4], [3, 4], [5, 4], [6, 4], [4, 2], [4, 3], [4, 5], [4, 6]],
  escape: 'edge',
  plyLimit: 240,
});
export const { N, THRONE, initial, moves, play, outcome, evaluate, order, captures, kingRoutes } = TABLUT;
