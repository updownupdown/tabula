import data from '../../packs/tents.json';
import type { PackPuzzle, TentsPack } from '../../packs/types';
import { Board, emptyBoard, GRASS, TENT, TentsPuzzle } from '../../engine/tents/model';

export const PACK = data as TentsPack;
export const PER_CHAPTER = 25;

export function getPuzzle(n: number): PackPuzzle | undefined {
  return PACK.puzzles[n - 1];
}

export function toPuzzle(pp: PackPuzzle): TentsPuzzle {
  return { rows: pp.rows, cols: pp.cols, trees: pp.trees, rowClues: pp.rowClues, colClues: pp.colClues };
}

export function solutionBoard(pp: PackPuzzle): Board {
  const b = emptyBoard(toPuzzle(pp));
  for (let i = 0; i < b.length; i++) if (!b[i]) b[i] = GRASS;
  for (const t of pp.tents) b[t] = TENT;
  return b;
}

export interface Chapter {
  index: number; // 0-based
  first: number;
  last: number;
  size: string;
  grades: number[];
}

export function chapters(): Chapter[] {
  const out: Chapter[] = [];
  for (let k = 0; k * PER_CHAPTER < PACK.puzzles.length; k++) {
    const ps = PACK.puzzles.slice(k * PER_CHAPTER, (k + 1) * PER_CHAPTER);
    const grades = [...new Set(ps.map((p) => p.grade))].sort();
    out.push({ index: k, first: ps[0].n, last: ps[ps.length - 1].n, size: `${ps[0].rows}×${ps[0].cols}`, grades });
  }
  return out;
}
