/**
 * Four in a row on an upright 7×6 grid. Discs drop to the lowest free
 * space of a column. Four of yours in a line (across, down or diagonal)
 * wins; a full grid with no line is a draw.
 */
import type { Outcome, Side } from '../kit';

export const COLS = 7, ROWS = 6;
export interface FourState {
  /** Row 0 is the top. -1 empty, else the side. */
  b: number[];
  turn: Side;
  n: number;
}
export type FourMove = number;

/** Every line of four cells. */
export const LINES: number[][] = [];
for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
  for (const [dr, dc] of [[0, 1], [1, 0], [1, 1], [1, -1]]) {
    const cells = [0, 1, 2, 3].map((k) => [r + dr * k, c + dc * k]);
    if (cells.every(([rr, cc]) => rr >= 0 && rr < ROWS && cc >= 0 && cc < COLS)) LINES.push(cells.map(([rr, cc]) => rr * COLS + cc));
  }
}

export const initial = (): FourState => ({ b: new Array(ROWS * COLS).fill(-1), turn: 0, n: 0 });

export const dropRow = (s: FourState, c: number) => {
  for (let r = ROWS - 1; r >= 0; r--) if (s.b[r * COLS + c] < 0) return r;
  return -1;
};

export function winLine(s: FourState): number[] | null {
  for (const l of LINES) {
    const x = s.b[l[0]];
    if (x >= 0 && s.b[l[1]] === x && s.b[l[2]] === x && s.b[l[3]] === x) return l;
  }
  return null;
}

export function outcome(s: FourState): Outcome | null {
  const l = winLine(s);
  if (l) return { winner: s.b[l[0]] as Side, reason: 'Four in a row.' };
  if (s.n >= ROWS * COLS) return { winner: -1, reason: 'The grid is full.' };
  return null;
}

export function moves(s: FourState): FourMove[] {
  if (outcome(s)) return [];
  const out: number[] = [];
  for (let c = 0; c < COLS; c++) if (s.b[c] < 0) out.push(c);
  return out;
}

export function play(s: FourState, c: FourMove): FourState {
  const b = s.b.slice();
  b[dropRow(s, c) * COLS + c] = s.turn;
  return { b, turn: (1 - s.turn) as Side, n: s.n + 1 };
}

const WEIGHT = [0, 1, 8, 60];
export function evaluate(s: FourState): number {
  let v = 0;
  for (const l of LINES) {
    let a = 0, b = 0;
    for (const i of l) { if (s.b[i] === 0) a++; else if (s.b[i] === 1) b++; }
    if (a && !b) v += WEIGHT[a];
    else if (b && !a) v -= WEIGHT[b];
  }
  // The middle column takes part in the most lines.
  for (let r = 0; r < ROWS; r++) { const x = s.b[r * COLS + 3]; if (x === 0) v += 3; else if (x === 1) v -= 3; }
  return v;
}

const CENTRE = [3, 2, 4, 1, 5, 0, 6];
export const order = (_s: FourState, ms: FourMove[]) => CENTRE.filter((c) => ms.includes(c));
