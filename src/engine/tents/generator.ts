/**
 * Tents generator: lay out tents that never touch, give each its own tree,
 * derive the clues, then keep the puzzle only if the exhaustive checker proves
 * one solution and the human-style solver can finish it.
 */
import { makeRng, shuffle } from '../rng';
import { Board, emptyBoard, GRASS, orth, around, TENT, TentsPuzzle } from './model';
import { countSolutions, solve } from './solver';

export interface GeneratedTents {
  puzzle: TentsPuzzle;
  solution: Board;
  grade: number; // hardest tier needed, 1..5
  score: number; // ordering within a grade
  seed: number;
}

export function layout(rows: number, cols: number, density: number, rng: () => number): { puzzle: TentsPuzzle; tents: number[] } | null {
  const n = rows * cols;
  const target = Math.max(1, Math.round(n * density));
  const isTent = new Uint8Array(n);
  const isTree = new Uint8Array(n);
  const tents: number[] = [];
  const trees: number[] = [];
  const p0: TentsPuzzle = { rows, cols, trees: [], rowClues: [], colClues: [] };
  const order = shuffle(Array.from({ length: n }, (_, i) => i), rng);
  for (const i of order) {
    if (tents.length >= target) break;
    if (isTent[i] || isTree[i]) continue;
    if (around(p0, i).some((x) => isTent[x])) continue;
    const spots = orth(p0, i).filter((x) => !isTent[x] && !isTree[x]);
    if (!spots.length) continue;
    const t = spots[Math.floor(rng() * spots.length)];
    isTent[i] = 1;
    isTree[t] = 1;
    tents.push(i);
    trees.push(t);
  }
  if (tents.length < target * 0.8) return null;
  const rowClues = Array(rows).fill(0), colClues = Array(cols).fill(0);
  for (const i of tents) {
    rowClues[Math.floor(i / cols)]++;
    colClues[i % cols]++;
  }
  trees.sort((a, b) => a - b);
  return { puzzle: { rows, cols, trees, rowClues, colClues }, tents };
}

export function generate(rows: number, cols: number, seed: number, density = 0.2): GeneratedTents | null {
  const rng = makeRng(seed);
  const lay = layout(rows, cols, density, rng);
  if (!lay) return null;
  const { puzzle } = lay;
  if (countSolutions(puzzle, 2) !== 1) return null;
  const res = solve(puzzle);
  if (!res.solved) return null;
  const solution = emptyBoard(puzzle);
  for (let i = 0; i < solution.length; i++) {
    if (res.board[i] === TENT) solution[i] = TENT;
    else if (solution[i] === 0) solution[i] = GRASS;
  }
  // Score: hardest tier first, then how many demanding steps, then size.
  const hard = res.steps.filter((s) => s.tier >= 3).length;
  const mid = res.steps.filter((s) => s.tier === 2).length;
  const score = res.maxTier * 1000 + hard * 20 + mid * 2 + rows * cols / 10;
  return { puzzle, solution, grade: res.maxTier, score, seed };
}
