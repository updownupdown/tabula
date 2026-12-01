export interface PackPuzzle {
  /** Permanent puzzle number, starting at 1. */
  n: number;
  rows: number;
  cols: number;
  trees: number[];
  rowClues: number[];
  colClues: number[];
  /** Solution: indices of tent cells. */
  tents: number[];
  /** Hardest technique tier needed (1..5). */
  grade: number;
  seed: number;
}

export interface TentsPack {
  type: 'tents';
  version: number;
  puzzles: PackPuzzle[];
}

export const GRADE_NAMES = ['Easy', 'Easy', 'Easy', 'Medium', 'Hard', 'Expert', 'Master'];
