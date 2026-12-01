/**
 * Five in a row on a 15×15 board. Black (side 0) moves first; five or more
 * in a line, across, down or diagonally, wins.
 */
import type { Outcome, Side } from '../kit';

export const N = 15;
export interface GomokuState {
  /** 0 empty, 1 black, 2 white. */
  b: number[];
  turn: Side;
  win: number[] | null;
  n: number;
}

const DIRS = [[0, 1], [1, 0], [1, 1], [1, -1]];

export function initial(): GomokuState {
  return { b: new Array(N * N).fill(0), turn: 0, win: null, n: 0 };
}

export function moves(s: GomokuState): number[] {
  if (outcome(s)) return [];
  const out: number[] = [];
  for (let i = 0; i < N * N; i++) if (!s.b[i]) out.push(i);
  return out;
}

/** The line of five or more through i, if any. */
function lineThrough(b: number[], i: number): number[] | null {
  const v = b[i], r = Math.floor(i / N), c = i % N;
  for (const [dr, dc] of DIRS) {
    const line = [i];
    for (const k of [1, -1]) {
      let rr = r + dr * k, cc = c + dc * k;
      while (rr >= 0 && cc >= 0 && rr < N && cc < N && b[rr * N + cc] === v) { line.push(rr * N + cc); rr += dr * k; cc += dc * k; }
    }
    if (line.length >= 5) return line;
  }
  return null;
}

export function play(s: GomokuState, i: number): GomokuState {
  const b = s.b.slice();
  b[i] = s.turn + 1;
  return { b, turn: (1 - s.turn) as Side, win: lineThrough(b, i), n: s.n + 1 };
}

export function outcome(s: GomokuState): Outcome | null {
  if (s.win) return { winner: (s.b[s.win[0]] - 1) as Side, reason: 'Five in a row.' };
  if (s.n === N * N) return { winner: -1, reason: 'The board is full.' };
  return null;
}

// Value of a window of five holding k stones of one colour and none of the other.
const W = [0, 2, 24, 300, 5000, 1e5];

/** Every window of five: [cells] (precomputed). */
const WINDOWS: number[][] = [];
for (let r = 0; r < N; r++) for (let c = 0; c < N; c++) for (const [dr, dc] of DIRS) {
  const er = r + dr * 4, ec = c + dc * 4;
  if (er < 0 || ec < 0 || er >= N || ec >= N) continue;
  WINDOWS.push([0, 1, 2, 3, 4].map((k) => (r + dr * k) * N + c + dc * k));
}
const WINDOWS_AT: number[][] = Array.from({ length: N * N }, () => []);
WINDOWS.forEach((w, k) => w.forEach((i) => WINDOWS_AT[i].push(k)));

export function evaluate(s: GomokuState): number {
  let v = 0;
  for (const w of WINDOWS) {
    let a = 0, b = 0;
    for (const i of w) { const x = s.b[i]; if (x === 1) a++; else if (x === 2) b++; }
    if (a && !b) v += W[a];
    else if (b && !a) v -= W[b];
  }
  // The side to move gets a small edge (it acts first on open threats).
  return v + (s.turn === 0 ? 1 : -1) * 40;
}

/** How much a stone at i would do for each side: building its own lines and breaking the other's. */
function heat(s: GomokuState, i: number): number {
  let mine = 0, theirs = 0;
  const me = s.turn + 1;
  for (const k of WINDOWS_AT[i]) {
    let a = 0, b = 0;
    for (const j of WINDOWS[k]) { const x = s.b[j]; if (x === me) a++; else if (x) b++; }
    if (!b) mine += W[a + 1] - W[a];
    if (!a) theirs += W[b + 1] - W[b];
  }
  return mine + theirs * 0.9;
}

export function candidates(s: GomokuState): number[] {
  if (s.n === 0) return [Math.floor(N * N / 2)];
  const near = new Set<number>();
  for (let i = 0; i < N * N; i++) {
    if (!s.b[i]) continue;
    const r = Math.floor(i / N), c = i % N;
    for (let dr = -2; dr <= 2; dr++) for (let dc = -2; dc <= 2; dc++) {
      const rr = r + dr, cc = c + dc;
      if (rr >= 0 && cc >= 0 && rr < N && cc < N && !s.b[rr * N + cc]) near.add(rr * N + cc);
    }
  }
  const scored = [...near].map((i) => ({ i, h: heat(s, i) })).sort((a, b) => b.h - a.h);
  return scored.slice(0, 10).map((x) => x.i);
}
