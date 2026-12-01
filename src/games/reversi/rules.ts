/**
 * Reversi on 8×8. Black (side 0) moves first. A move must outflank: place a
 * disc so that a straight line of the other colour is capped by one of
 * yours, and flip that line. With no such move you pass; when neither side
 * can move, the most discs wins.
 */
import type { Outcome, Side } from '../kit';

export interface ReversiState { b: number[]; turn: Side }
/** A square, or -1 to pass. */
export type ReversiMove = number;

const DIRS = [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];

export function initial(): ReversiState {
  const b = new Array(64).fill(-1);
  b[27] = 1; b[36] = 1; b[28] = 0; b[35] = 0;
  return { b, turn: 0 };
}

export function flips(b: number[], i: number, side: number): number[] {
  if (b[i] >= 0) return [];
  const out: number[] = [];
  const r = i >> 3, c = i & 7;
  for (const [dr, dc] of DIRS) {
    const line: number[] = [];
    let rr = r + dr, cc = c + dc;
    while (rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === 1 - side) { line.push(rr * 8 + cc); rr += dr; cc += dc; }
    if (line.length && rr >= 0 && rr < 8 && cc >= 0 && cc < 8 && b[rr * 8 + cc] === side) out.push(...line);
  }
  return out;
}

export function placements(b: number[], side: number): number[] {
  const out: number[] = [];
  for (let i = 0; i < 64; i++) if (b[i] < 0 && flips(b, i, side).length) out.push(i);
  return out;
}

export function moves(s: ReversiState): ReversiMove[] {
  const mine = placements(s.b, s.turn);
  if (mine.length) return mine;
  return placements(s.b, 1 - s.turn).length ? [-1] : [];
}

export function play(s: ReversiState, m: ReversiMove): ReversiState {
  if (m < 0) return { b: s.b, turn: (1 - s.turn) as Side };
  const b = s.b.slice();
  for (const f of flips(s.b, m, s.turn)) b[f] = s.turn;
  b[m] = s.turn;
  return { b, turn: (1 - s.turn) as Side };
}

export const count = (b: number[], side: number) => b.reduce((a, x) => a + (x === side ? 1 : 0), 0);

export function outcome(s: ReversiState): Outcome | null {
  if (placements(s.b, 0).length || placements(s.b, 1).length) return null;
  const a = count(s.b, 0), w = count(s.b, 1);
  if (a === w) return { winner: -1, reason: `${a} discs each.` };
  return { winner: a > w ? 0 : 1, reason: `${Math.max(a, w)} discs to ${Math.min(a, w)}.` };
}

/** Classic square weights: corners are gold, the squares next to them are traps. */
const W = [
  100, -20, 10, 5, 5, 10, -20, 100,
  -20, -40, -2, -2, -2, -2, -40, -20,
  10, -2, 1, 1, 1, 1, -2, 10,
  5, -2, 1, 0, 0, 1, -2, 5,
  5, -2, 1, 0, 0, 1, -2, 5,
  10, -2, 1, 1, 1, 1, -2, 10,
  -20, -40, -2, -2, -2, -2, -40, -20,
  100, -20, 10, 5, 5, 10, -20, 100,
];
const CORNERS = [[0, 1, 8, 9], [7, 6, 15, 14], [56, 57, 48, 49], [63, 62, 55, 54]];

export function evaluate(s: ReversiState): number {
  const empties = s.b.filter((x) => x < 0).length;
  if (empties < 10) return (count(s.b, 0) - count(s.b, 1)) * 20;
  let v = 0;
  for (let i = 0; i < 64; i++) {
    let w = W[i];
    // Next to a taken corner, the trap squares are safe.
    for (const [c, ...near] of CORNERS) if (near.includes(i) && s.b[c] >= 0) w = 2;
    if (s.b[i] === 0) v += w; else if (s.b[i] === 1) v -= w;
  }
  v += (placements(s.b, 0).length - placements(s.b, 1).length) * 6;
  return v;
}

export function order(_s: ReversiState, ms: ReversiMove[]): ReversiMove[] {
  return ms.slice().sort((a, b) => (a < 0 ? 0 : W[b] - W[a]));
}
